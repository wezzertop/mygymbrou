import { NextResponse } from "next/server";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import { getPlanCapabilities } from "@/lib/saas-plans";
import type {
  StudioAnalyticsSummary,
  StudioCoachAnalyticsRow,
  StudioMember,
  StudioMemberRole,
} from "@/types/database";

async function resolveStudioOwner(
  adminClient: NonNullable<ReturnType<typeof createAdminSupabaseClient>>,
  userId: string
): Promise<{
  ownerCoachId: string;
  isOwner: boolean;
  ownerTier: string;
  ownerProfile: Record<string, unknown> | null;
}> {
  const { data: selfProf } = await adminClient
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  const selfCaps = getPlanCapabilities(selfProf?.saas_plan_tier as string | null);
  if (selfCaps.canShareTeamLibrary) {
    return {
      ownerCoachId: userId,
      isOwner: true,
      ownerTier: String(selfProf?.saas_plan_tier || "studio"),
      ownerProfile: (selfProf as Record<string, unknown>) || null,
    };
  }

  // Verificar si pertenece como miembro activo de un Estudio / Team
  const { data: membership } = await adminClient
    .from("studio_members")
    .select("owner_coach_id, status")
    .eq("member_coach_id", userId)
    .eq("status", "active")
    .limit(1)
    .maybeSingle();

  if (membership?.owner_coach_id) {
    const { data: ownerProf } = await adminClient
      .from("profiles")
      .select("*")
      .eq("id", membership.owner_coach_id)
      .maybeSingle();
    const ownerCaps = getPlanCapabilities(ownerProf?.saas_plan_tier as string | null);
    if (ownerCaps.canShareTeamLibrary) {
      return {
        ownerCoachId: String(membership.owner_coach_id),
        isOwner: false,
        ownerTier: String(ownerProf?.saas_plan_tier || "studio"),
        ownerProfile: (ownerProf as Record<string, unknown>) || null,
      };
    }
  }

  return {
    ownerCoachId: userId,
    isOwner: true,
    ownerTier: String(selfProf?.saas_plan_tier || "free"),
    ownerProfile: (selfProf as Record<string, unknown>) || null,
  };
}

export async function GET() {
  try {
    const adminClient = createAdminSupabaseClient();
    if (!adminClient) {
      return NextResponse.json({ mode: "demo", members: [], analytics: null });
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const { ownerCoachId, isOwner, ownerTier, ownerProfile } =
      await resolveStudioOwner(adminClient, user.id);
    const caps = getPlanCapabilities(ownerTier);

    const branding = {
      studio_name: String(
        ownerProfile?.studio_name ||
          ownerProfile?.brand_name ||
          ownerProfile?.full_name ||
          "Mi Estudio"
      ),
      studio_logo_url: String(
        ownerProfile?.studio_logo_url || ownerProfile?.avatar_url || ""
      ),
      studio_primary_color: String(
        ownerProfile?.studio_primary_color || "#10b981"
      ),
    };

    if (!caps.canShareTeamLibrary) {
      return NextResponse.json({
        mode: "supabase",
        hasStudioAccess: false,
        isOwner,
        branding,
        members: [],
        sharedWorkouts: [],
        sharedDiets: [],
        analytics: null,
      });
    }

    // Cargar miembros del estudio (tolerante si la tabla aún no se migra)
    const { data: rawMembers, error: membersErr } = await adminClient
      .from("studio_members")
      .select("*")
      .eq("owner_coach_id", ownerCoachId)
      .neq("status", "revoked")
      .order("created_at", { ascending: true });

    const safeMembers = membersErr ? [] : rawMembers || [];

    const memberCoachIds = safeMembers
      .map((m) => (m.member_coach_id ? String(m.member_coach_id) : null))
      .filter((id): id is string => Boolean(id));

    const allStudioCoachIds = Array.from(
      new Set([ownerCoachId, ...memberCoachIds])
    );

    const { data: coachProfiles } = await adminClient
      .from("profiles")
      .select("id, full_name, email, avatar_url, specialty")
      .in("id", allStudioCoachIds);

    const profileMap = new Map<string, Record<string, unknown>>();
    for (const p of coachProfiles || []) {
      profileMap.set(String(p.id), p as Record<string, unknown>);
    }

    const members: StudioMember[] = safeMembers.map((m) => {
      const mp = m.member_coach_id
        ? profileMap.get(String(m.member_coach_id))
        : undefined;
      return {
        id: String(m.id),
        owner_coach_id: String(m.owner_coach_id),
        member_coach_id: m.member_coach_id ? String(m.member_coach_id) : null,
        invited_email: String(m.invited_email),
        invited_name: String(mp?.full_name || m.invited_name),
        role: (m.role as StudioMemberRole) || "coach",
        status: (m.status as StudioMember["status"]) || "invited",
        assigned_student_ids: Array.isArray(m.assigned_student_ids)
          ? (m.assigned_student_ids as string[])
          : [],
        avatar_url: mp?.avatar_url ? String(mp.avatar_url) : undefined,
        specialty: mp?.specialty ? String(mp.specialty) : undefined,
        created_at: String(m.created_at),
      };
    });

    // Biblioteca compartida + Analítica consolidada en paralelo
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const [
      studentsRes,
      appointmentsRes,
      assessmentsRes,
      sharedWorkoutsRes,
      sharedDietsRes,
    ] = await Promise.all([
      adminClient
        .from("coach_students")
        .select("id, coach_id, student_id, invite_status")
        .in("coach_id", allStudioCoachIds),
      adminClient
        .from("appointments")
        .select("id, coach_id, status")
        .in("coach_id", allStudioCoachIds),
      adminClient
        .from("body_assessments")
        .select("id, coach_id")
        .in("coach_id", allStudioCoachIds),
      adminClient
        .from("workouts")
        .select("id, coach_id, title, goal, level, created_at")
        .in("coach_id", allStudioCoachIds)
        .eq("is_template", true)
        .order("created_at", { ascending: false }),
      adminClient
        .from("nutrition_plans")
        .select("id, coach_id, title, daily_calories, protein_g, carbs_g, fats_g, image_url, created_at")
        .in("coach_id", allStudioCoachIds)
        .eq("is_template", true)
        .order("created_at", { ascending: false }),
    ]);

    const studioStudents = studentsRes.data || [];
    const studioAppointments = appointmentsRes.data || [];
    const studioAssessments = assessmentsRes.data || [];
    const sharedWorkouts = (sharedWorkoutsRes.data || []).map((w) => ({
      ...w,
      author_name: String(
        profileMap.get(String(w.coach_id))?.full_name || "Coach del Estudio"
      ),
    }));
    const sharedDiets = (sharedDietsRes.data || []).map((d) => ({
      ...d,
      author_name: String(
        profileMap.get(String(d.coach_id))?.full_name || "Coach del Estudio"
      ),
    }));

    const activeStudentIds = Array.from(
      new Set(
        studioStudents
          .filter((s) => s.student_id && s.invite_status === "active")
          .map((s) => String(s.student_id))
      )
    );

    let recentLogs: Array<{ student_id: string }> = [];
    if (activeStudentIds.length > 0) {
      const { data: logsData } = await adminClient
        .from("workout_logs")
        .select("student_id")
        .in("student_id", activeStudentIds)
        .gte("completed_date", thirtyDaysAgo);
      recentLogs = (logsData || []) as Array<{ student_id: string }>;
    }

    const coachesBreakdown: StudioCoachAnalyticsRow[] = allStudioCoachIds.map(
      (cId) => {
        const prof = profileMap.get(cId);
        const coachStudents = studioStudents.filter((s) => s.coach_id === cId);
        const coachActiveIds = new Set(
          coachStudents
            .filter((s) => s.student_id && s.invite_status === "active")
            .map((s) => String(s.student_id))
        );
        const memberRow = members.find((m) => m.member_coach_id === cId);
        return {
          coach_id: cId,
          coach_name: String(prof?.full_name || "Coach"),
          role: cId === ownerCoachId ? "owner" : memberRow?.role || "coach",
          active_students: coachActiveIds.size,
          total_students: coachStudents.length,
          scheduled_appointments: studioAppointments.filter(
            (a) => a.coach_id === cId && a.status === "scheduled"
          ).length,
          assessments_count: studioAssessments.filter((a) => a.coach_id === cId)
            .length,
          completed_sessions_30d: recentLogs.filter((l) =>
            coachActiveIds.has(String(l.student_id))
          ).length,
        };
      }
    );

    const analytics: StudioAnalyticsSummary = {
      total_coaches: 1 + members.length,
      max_coaches: caps.maxCoaches,
      total_students: studioStudents.length,
      active_students: activeStudentIds.length,
      scheduled_appointments: studioAppointments.filter(
        (a) => a.status === "scheduled"
      ).length,
      total_assessments: studioAssessments.length,
      completed_sessions_30d: recentLogs.length,
      shared_workout_templates: sharedWorkouts.length,
      shared_diet_templates: sharedDiets.length,
      coaches_breakdown: coachesBreakdown,
    };

    return NextResponse.json({
      mode: "supabase",
      hasStudioAccess: true,
      isOwner,
      branding,
      members,
      sharedWorkouts,
      sharedDiets,
      analytics,
    });
  } catch (err) {
    console.error("[api/studio GET] error:", err);
    return NextResponse.json(
      { error: "No se pudo cargar la información del Estudio." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const adminClient = createAdminSupabaseClient();
    if (!adminClient) {
      return NextResponse.json({ mode: "demo", saved: true });
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const { data: ownerProf } = await adminClient
      .from("profiles")
      .select("role, saas_plan_tier, full_name, brand_name")
      .eq("id", user.id)
      .maybeSingle();

    const caps = getPlanCapabilities(ownerProf?.saas_plan_tier);
    if (!caps.canShareTeamLibrary) {
      return NextResponse.json(
        {
          error:
            "La gestión multi-entrenador requiere el plan Estudio / Team ($1,199 MXN/mes).",
        },
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
      invited_name?: string;
      invited_email?: string;
      role?: StudioMemberRole;
      assigned_student_ids?: string[];
    };

    const invitedEmail = body.invited_email?.trim().toLowerCase();
    const invitedName = body.invited_name?.trim();
    if (!invitedEmail || !invitedName) {
      return NextResponse.json(
        { error: "Nombre y correo del entrenador son obligatorios." },
        { status: 400 }
      );
    }

    // Verificar límite máximo de 5 coaches (titular + 4 miembros)
    const { count: activeCount } = await adminClient
      .from("studio_members")
      .select("id", { count: "exact", head: true })
      .eq("owner_coach_id", user.id)
      .neq("status", "revoked");

    if ((activeCount ?? 0) + 1 >= caps.maxCoaches) {
      return NextResponse.json(
        {
          error: `Alcanzaste el límite de ${caps.maxCoaches} coaches en tu plan Estudio / Team (incluyéndote como titular).`,
        },
        { status: 403 }
      );
    }

    // Si ya existe un coach registrado con ese correo, vincularlo inmediatamente
    const { data: existingCoach } = await adminClient
      .from("profiles")
      .select("id, full_name, role")
      .ilike("email", invitedEmail)
      .eq("role", "coach")
      .maybeSingle();

    const memberCoachId = existingCoach?.id ? String(existingCoach.id) : null;
    if (memberCoachId === user.id) {
      return NextResponse.json(
        { error: "Ya eres el titular de este Estudio." },
        { status: 400 }
      );
    }

    const role: StudioMemberRole =
      body.role === "assistant" ? "assistant" : "coach";

    const { data: inserted, error: insErr } = await adminClient
      .from("studio_members")
      .insert({
        owner_coach_id: user.id,
        member_coach_id: memberCoachId,
        invited_email: invitedEmail,
        invited_name: existingCoach?.full_name || invitedName,
        role,
        status: memberCoachId ? "active" : "invited",
        assigned_student_ids: Array.isArray(body.assigned_student_ids)
          ? body.assigned_student_ids
          : [],
      })
      .select("*")
      .single();

    if (insErr) {
      return NextResponse.json({ error: insErr.message }, { status: 400 });
    }

    if (memberCoachId) {
      await adminClient.from("notifications").insert({
        user_id: memberCoachId,
        title: "Te uniste a un Estudio / Team",
        message: `${ownerProf?.brand_name || ownerProf?.full_name || "Un estudio"} te vinculó a su equipo multi-coach. Ya tienes acceso a su biblioteca compartida.`,
        type: "subscription",
      });
    }

    return NextResponse.json({ mode: "supabase", member: inserted });
  } catch (err) {
    console.error("[api/studio POST] error:", err);
    return NextResponse.json(
      { error: "No se pudo agregar al entrenador al estudio." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const adminClient = createAdminSupabaseClient();
    if (!adminClient) {
      return NextResponse.json({ mode: "demo", updated: true });
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const { data: ownerProf } = await adminClient
      .from("profiles")
      .select("saas_plan_tier")
      .eq("id", user.id)
      .maybeSingle();

    const caps = getPlanCapabilities(ownerProf?.saas_plan_tier);
    if (!caps.canWhiteLabelStudio) {
      return NextResponse.json(
        {
          error:
            "La configuración de marca blanca y equipo requiere el plan Estudio / Team.",
        },
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
      action?: "branding" | "member";
      studio_name?: string;
      studio_logo_url?: string;
      studio_primary_color?: string;
      member_id?: string;
      role?: StudioMemberRole;
      assigned_student_ids?: string[];
    };

    if (body.action === "branding") {
      const studioName = body.studio_name?.trim() || null;
      const studioLogo = body.studio_logo_url?.trim() || null;
      const studioColor = /^#[0-9a-fA-F]{6}$/.test(
        body.studio_primary_color?.trim() || ""
      )
        ? body.studio_primary_color!.trim()
        : "#10b981";

      const { error: updErr } = await adminClient
        .from("profiles")
        .update({
          studio_name: studioName,
          studio_logo_url: studioLogo,
          studio_primary_color: studioColor,
          brand_name: studioName || undefined,
        })
        .eq("id", user.id);

      if (updErr) {
        // Fallback si aún no existen las columnas studio_*
        await adminClient
          .from("profiles")
          .update({
            brand_name: studioName || undefined,
            avatar_url: studioLogo || undefined,
          })
          .eq("id", user.id);
      }

      return NextResponse.json({
        mode: "supabase",
        updated: true,
        branding: {
          studio_name: studioName || "",
          studio_logo_url: studioLogo || "",
          studio_primary_color: studioColor,
        },
      });
    }

    if (body.action === "member" && body.member_id) {
      const patch: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (body.role === "coach" || body.role === "assistant") {
        patch.role = body.role;
      }
      if (Array.isArray(body.assigned_student_ids)) {
        patch.assigned_student_ids = body.assigned_student_ids;
      }
      const { error: memErr } = await adminClient
        .from("studio_members")
        .update(patch)
        .eq("id", body.member_id)
        .eq("owner_coach_id", user.id);

      if (memErr) {
        return NextResponse.json({ error: memErr.message }, { status: 400 });
      }
      return NextResponse.json({ mode: "supabase", updated: true });
    }

    return NextResponse.json({ error: "Acción no válida." }, { status: 400 });
  } catch (err) {
    console.error("[api/studio PATCH] error:", err);
    return NextResponse.json(
      { error: "No se pudo actualizar la configuración del Estudio." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const adminClient = createAdminSupabaseClient();
    if (!adminClient) {
      return NextResponse.json({ mode: "demo", deleted: true });
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const memberId = searchParams.get("memberId");
    if (!memberId) {
      return NextResponse.json(
        { error: "Falta el ID del entrenador a remover." },
        { status: 400 }
      );
    }

    const { error } = await adminClient
      .from("studio_members")
      .update({ status: "revoked", updated_at: new Date().toISOString() })
      .eq("id", memberId)
      .eq("owner_coach_id", user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ mode: "supabase", deleted: true });
  } catch (err) {
    console.error("[api/studio DELETE] error:", err);
    return NextResponse.json(
      { error: "No se pudo remover al entrenador." },
      { status: 500 }
    );
  }
}
