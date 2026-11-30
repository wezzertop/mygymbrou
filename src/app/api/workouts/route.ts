import { NextResponse } from "next/server";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import type { WorkoutDay, WorkoutExercise, WorkoutPlan } from "@/types/database";
import { reconstructFramesFromMediaUrls } from "@/lib/live-exercise-catalog";
import { getPlanCapabilities } from "@/lib/saas-plans";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_DB_MEDIA_TYPES = new Set(["gif", "video", "lottie", "svg_anim"]);
const RANGE_MARKER_REGEX = /\n?\[VIGENCIA:(\d{4}-\d{2}-\d{2})?\.\.(\d{4}-\d{2}-\d{2})?\]$/;

function asIsoDateOrNull(val?: string | null): string | null {
  if (!val || typeof val !== "string") return null;
  const trimmed = val.trim();
  return ISO_DATE_REGEX.test(trimmed) ? trimmed : null;
}

function extractEmbeddedRange(description?: string | null): {
  cleanDescription?: string;
  startDate: string | null;
  endDate: string | null;
} {
  if (!description) {
    return { cleanDescription: undefined, startDate: null, endDate: null };
  }
  const match = description.match(RANGE_MARKER_REGEX);
  if (!match) {
    return { cleanDescription: description, startDate: null, endDate: null };
  }
  const clean = description.replace(RANGE_MARKER_REGEX, "").trim();
  return {
    cleanDescription: clean || undefined,
    startDate: match[1] || null,
    endDate: match[2] || null,
  };
}

function embedRangeInDescription(
  description: string | null,
  startDate: string | null,
  endDate: string | null
): string | null {
  if (!startDate && !endDate) return description;
  const marker = `[VIGENCIA:${startDate || ""}..${endDate || ""}]`;
  return description ? `${description}\n${marker}` : marker;
}

function asUuidOrNull(val?: string | null): string | null {
  if (!val || typeof val !== "string") return null;
  return UUID_REGEX.test(val.trim()) ? val.trim() : null;
}

function sanitizeDbMediaType(
  val?: string | null
): "gif" | "video" | "lottie" | "svg_anim" {
  if (val && VALID_DB_MEDIA_TYPES.has(val)) {
    return val as "gif" | "video" | "lottie" | "svg_anim";
  }
  return "svg_anim";
}

export async function GET() {
  try {
    const adminClient = createAdminSupabaseClient();
    if (!adminClient) {
      return NextResponse.json({ mode: "demo", workouts: [] });
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    // Resolver IDs de coaches del mismo Estudio / Team para biblioteca compartida de plantillas
    const studioCoachIds = new Set<string>();
    const { data: ownedMembers } = await adminClient
      .from("studio_members")
      .select("member_coach_id")
      .eq("owner_coach_id", user.id)
      .eq("status", "active");
    for (const m of ownedMembers || []) {
      if (m.member_coach_id) studioCoachIds.add(String(m.member_coach_id));
    }
    const { data: myMembership } = await adminClient
      .from("studio_members")
      .select("owner_coach_id")
      .eq("member_coach_id", user.id)
      .eq("status", "active")
      .limit(1)
      .maybeSingle();
    if (myMembership?.owner_coach_id) {
      const ownerId = String(myMembership.owner_coach_id);
      studioCoachIds.add(ownerId);
      const { data: peerMembers } = await adminClient
        .from("studio_members")
        .select("member_coach_id")
        .eq("owner_coach_id", ownerId)
        .eq("status", "active");
      for (const m of peerMembers || []) {
        if (m.member_coach_id) studioCoachIds.add(String(m.member_coach_id));
      }
    }
    studioCoachIds.delete(user.id);

    const { data: ownWorkoutRows, error: workoutsErr } = await adminClient
      .from("workouts")
      .select("*")
      .or(`coach_id.eq.${user.id},student_id.eq.${user.id}`)
      .order("created_at", { ascending: false });

    if (workoutsErr) {
      return NextResponse.json({ error: workoutsErr.message }, { status: 400 });
    }

    let workoutRows = ownWorkoutRows || [];
    if (studioCoachIds.size > 0) {
      const { data: sharedTemplates } = await adminClient
        .from("workouts")
        .select("*")
        .in("coach_id", Array.from(studioCoachIds))
        .eq("is_template", true)
        .order("created_at", { ascending: false });
      if (sharedTemplates && sharedTemplates.length > 0) {
        const seen = new Set(workoutRows.map((w) => String(w.id)));
        for (const tpl of sharedTemplates) {
          if (!seen.has(String(tpl.id))) {
            workoutRows = [...workoutRows, tpl];
          }
        }
      }
    }

    if (!workoutRows || workoutRows.length === 0) {
      return NextResponse.json({ mode: "supabase", workouts: [] });
    }

    const workoutIds = workoutRows.map((w) => w.id);

    const { data: dayRows, error: daysErr } = await adminClient
      .from("workout_days")
      .select("*")
      .in("workout_id", workoutIds)
      .order("day_number", { ascending: true });

    if (daysErr) {
      return NextResponse.json({ error: daysErr.message }, { status: 400 });
    }

    const dayIds = (dayRows || []).map((d) => d.id);
    let exerciseRows: Record<string, unknown>[] = [];

    if (dayIds.length > 0) {
      const { data: exData, error: exErr } = await adminClient
        .from("workout_exercises")
        .select("*")
        .in("workout_day_id", dayIds)
        .order("sort_order", { ascending: true });

      if (exErr) {
        return NextResponse.json({ error: exErr.message }, { status: 400 });
      }
      exerciseRows = (exData || []) as Record<string, unknown>[];
    }

    const exercisesByDay = new Map<string, WorkoutExercise[]>();
    for (const row of exerciseRows) {
      const dayId = String(row.workout_day_id);
      const list = exercisesByDay.get(dayId) || [];
      const mediaUrl = row.media_url ? String(row.media_url) : undefined;
      const demoUrl = row.demo_url ? String(row.demo_url) : undefined;
      const reconstructedFrames = reconstructFramesFromMediaUrls(
        mediaUrl,
        demoUrl
      );
      list.push({
        id: String(row.id),
        workout_day_id: dayId,
        exercise_library_id: row.exercise_library_id
          ? String(row.exercise_library_id)
          : undefined,
        sort_order: Number(row.sort_order ?? list.length + 1),
        name: String(row.name || ""),
        muscle_group: String(row.muscle_group || "General"),
        sets: Number(row.sets ?? 3),
        reps: String(row.reps || "10-12"),
        rest_seconds: Number(row.rest_seconds ?? 90),
        target_weight_or_rpe: row.target_weight_or_rpe
          ? String(row.target_weight_or_rpe)
          : undefined,
        coach_notes: row.coach_notes ? String(row.coach_notes) : undefined,
        instructions: row.instructions ? String(row.instructions) : undefined,
        primary_muscles: Array.isArray(row.primary_muscles)
          ? (row.primary_muscles as string[])
          : undefined,
        secondary_muscles: Array.isArray(row.secondary_muscles)
          ? (row.secondary_muscles as string[])
          : undefined,
        demo_url: demoUrl,
        media_url: mediaUrl,
        media_type: reconstructedFrames
          ? "sequence"
          : sanitizeDbMediaType(
              row.media_type ? String(row.media_type) : undefined
            ),
        frames: reconstructedFrames,
        frame_interval_ms: reconstructedFrames ? 850 : undefined,
      });
      exercisesByDay.set(dayId, list);
    }

    const daysByWorkout = new Map<string, WorkoutDay[]>();
    for (const d of dayRows || []) {
      const wId = String(d.workout_id);
      const list = daysByWorkout.get(wId) || [];
      list.push({
        id: String(d.id),
        workout_id: wId,
        day_number: Number(d.day_number ?? list.length + 1),
        title: String(d.title || `Día ${list.length + 1}`),
        focus_area: d.focus_area ? String(d.focus_area) : undefined,
        assigned_weekdays: Array.isArray(d.assigned_weekdays)
          ? (d.assigned_weekdays as number[])
          : [1, 3, 5],
        estimated_minutes: d.estimated_minutes
          ? Number(d.estimated_minutes)
          : 60,
        exercises: exercisesByDay.get(String(d.id)) || [],
      });
      daysByWorkout.set(wId, list);
    }

    const workouts: WorkoutPlan[] = workoutRows.map((w) => {
      const embedded = extractEmbeddedRange(
        w.description ? String(w.description) : null
      );
      return {
        id: String(w.id),
        coach_id: String(w.coach_id),
        student_id: w.student_id ? String(w.student_id) : null,
        is_template: Boolean(w.is_template),
        title: String(w.title || "Rutina"),
        description: embedded.cleanDescription,
        goal: w.goal ? String(w.goal) : undefined,
        level:
          w.level === "principiante" || w.level === "avanzado"
            ? w.level
            : "intermedio",
        start_date:
          asIsoDateOrNull(w.start_date ? String(w.start_date) : null) ||
          embedded.startDate,
        end_date:
          asIsoDateOrNull(w.end_date ? String(w.end_date) : null) ||
          embedded.endDate,
        is_active: Boolean(w.is_active),
        days: daysByWorkout.get(String(w.id)) || [],
        created_at: String(w.created_at || new Date().toISOString()),
      };
    });

    return NextResponse.json({ mode: "supabase", workouts });
  } catch (err) {
    console.error("[api/workouts GET] error:", err);
    return NextResponse.json(
      { error: "No se pudieron cargar las rutinas." },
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

    const body = (await request.json()) as {
      title?: string;
      description?: string;
      goal?: string;
      level?: "principiante" | "intermedio" | "avanzado";
      start_date?: string | null;
      end_date?: string | null;
      student_id?: string | null;
      is_template?: boolean;
      is_active?: boolean;
      days?: Array<{
        day_number?: number;
        title?: string;
        focus_area?: string;
        assigned_weekdays?: number[];
        estimated_minutes?: number;
        exercises?: Array<{
          exercise_library_id?: string;
          sort_order?: number;
          name?: string;
          muscle_group?: string;
          sets?: number;
          reps?: string;
          rest_seconds?: number;
          target_weight_or_rpe?: string;
          coach_notes?: string;
          instructions?: string;
          primary_muscles?: string[];
          secondary_muscles?: string[];
          demo_url?: string;
          media_url?: string;
          media_type?: string;
          frames?: {
            female?: Array<{ image_url?: string }>;
            male?: Array<{ image_url?: string }>;
          };
        }>;
      }>;
    };

    const title = body.title?.trim();
    if (!title) {
      return NextResponse.json(
        { error: "El título de la rutina es obligatorio." },
        { status: 400 }
      );
    }

    const targetStudentId = asUuidOrNull(body.student_id);
    const isSelfStudentWorkout =
      Boolean(targetStudentId) &&
      targetStudentId === user.id &&
      !Boolean(body.is_template);
    const isTemplate = Boolean(body.is_template) || !targetStudentId;
    const isActive = body.is_active !== false;
    const startDate = asIsoDateOrNull(body.start_date);
    const endDate = asIsoDateOrNull(body.end_date);
    const cleanDesc = body.description?.trim() || null;

    // Validar permisos: Coaches/Admin pueden crear para sus alumnos o plantillas;
    // Alumnos (independientes o con coach) pueden crear su propio plan personal (student_id === user.id).
    const { data: coachProf } = await adminClient
      .from("profiles")
      .select("role, saas_plan_tier")
      .eq("id", user.id)
      .maybeSingle();

    const isCoachOrAdmin =
      !coachProf || coachProf.role === "coach" || coachProf.role === "admin";

    if (!isCoachOrAdmin && !isSelfStudentWorkout) {
      return NextResponse.json(
        { error: "Solo puedes crear rutinas personales para tu propia cuenta." },
        { status: 403 }
      );
    }

    if (isTemplate) {
      const caps = getPlanCapabilities(coachProf?.saas_plan_tier);
      if (!caps.canUseReusableTemplates) {
        return NextResponse.json(
          {
            error:
              "Las plantillas reutilizables de rutinas están disponibles en Coach Pro ($599 MXN/mes) y Estudio / Team. Desbloquea plantillas ilimitadas, cero anuncios y reportes PDF con tu marca.",
          },
          { status: 403 }
        );
      }
    }

    if (targetStudentId && !isTemplate && !isSelfStudentWorkout) {
      const { data: rel } = await adminClient
        .from("coach_students")
        .select("id")
        .eq("coach_id", user.id)
        .eq("student_id", targetStudentId)
        .in("invite_status", ["active", "pending", "pending_signup", "pending_acceptance"])
        .maybeSingle();

      if (!rel) {
        return NextResponse.json(
          { error: "No tienes una relación activa con este alumno." },
          { status: 403 }
        );
      }
    }

    // Si se asigna a un alumno, desactivar rutinas activas previas de este coach para ese alumno
    if (targetStudentId && !isTemplate && isActive) {
      await adminClient
        .from("workouts")
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq("coach_id", user.id)
        .eq("student_id", targetStudentId)
        .eq("is_active", true);
    }

    const baseWorkoutPayload = {
      coach_id: user.id,
      student_id: isTemplate ? null : targetStudentId,
      is_template: isTemplate,
      title,
      description: cleanDesc,
      goal: body.goal?.trim() || null,
      level:
        body.level === "principiante" || body.level === "avanzado"
          ? body.level
          : "intermedio",
      is_active: isActive,
    };

    let insertedWorkout: Record<string, unknown> | null = null;
    const { data: workoutWithDates, error: insertWithDatesErr } =
      await adminClient
        .from("workouts")
        .insert({
          ...baseWorkoutPayload,
          start_date: startDate,
          end_date: endDate,
        })
        .select("*")
        .single();

    if (insertWithDatesErr) {
      // Fallback si las columnas start_date/end_date aún no existen en BD
      const { data: workoutFallback, error: fbErr } = await adminClient
        .from("workouts")
        .insert({
          ...baseWorkoutPayload,
          description: embedRangeInDescription(cleanDesc, startDate, endDate),
        })
        .select("*")
        .single();
      if (fbErr || !workoutFallback) {
        return NextResponse.json(
          { error: fbErr?.message || "No se pudo guardar la rutina." },
          { status: 400 }
        );
      }
      insertedWorkout = workoutFallback as Record<string, unknown>;
    } else {
      insertedWorkout = workoutWithDates as Record<string, unknown>;
    }

    const createdDays: WorkoutDay[] = [];
    const inputDays = Array.isArray(body.days) ? body.days : [];

    for (let idx = 0; idx < inputDays.length; idx++) {
      const d = inputDays[idx];
      const { data: insertedDay, error: dayErr } = await adminClient
        .from("workout_days")
        .insert({
          workout_id: insertedWorkout.id,
          day_number: Number(d.day_number ?? idx + 1),
          title: d.title?.trim() || `Día ${idx + 1}`,
          focus_area: d.focus_area?.trim() || null,
          assigned_weekdays:
            Array.isArray(d.assigned_weekdays) && d.assigned_weekdays.length > 0
              ? d.assigned_weekdays
              : [1, 3, 5],
          estimated_minutes: Number(d.estimated_minutes ?? 60) || 60,
        })
        .select("*")
        .single();

      if (dayErr || !insertedDay) {
        console.error("[api/workouts POST] day insert error:", dayErr);
        continue;
      }

      const inputExercises = Array.isArray(d.exercises) ? d.exercises : [];
      let savedExercises: WorkoutExercise[] = [];

      if (inputExercises.length > 0) {
        const exPayloads = inputExercises.map((ex, exIdx) => {
          const frameList = ex.frames?.female?.length
            ? ex.frames.female
            : ex.frames?.male || [];
          const resolvedMediaUrl =
            ex.media_url?.trim() || frameList[0]?.image_url?.trim() || null;
          const resolvedDemoUrl =
            ex.demo_url?.trim() || frameList[1]?.image_url?.trim() || null;

          return {
            workout_day_id: insertedDay.id,
            exercise_library_id: asUuidOrNull(ex.exercise_library_id),
            sort_order: Number(ex.sort_order ?? exIdx + 1),
            name: ex.name?.trim() || "Ejercicio",
            muscle_group: ex.muscle_group?.trim() || "General",
            sets: Number.isFinite(Number(ex.sets))
              ? Math.max(1, Number(ex.sets))
              : 3,
            reps: String(ex.reps || "10-12"),
            rest_seconds: Number.isFinite(Number(ex.rest_seconds))
              ? Math.max(0, Number(ex.rest_seconds))
              : 90,
            target_weight_or_rpe: ex.target_weight_or_rpe?.trim() || null,
            coach_notes: ex.coach_notes?.trim() || null,
            instructions: ex.instructions?.trim() || null,
            primary_muscles: Array.isArray(ex.primary_muscles)
              ? ex.primary_muscles
              : [],
            secondary_muscles: Array.isArray(ex.secondary_muscles)
              ? ex.secondary_muscles
              : [],
            demo_url: resolvedDemoUrl,
            media_url: resolvedMediaUrl,
            media_type: sanitizeDbMediaType(ex.media_type),
          };
        });

        let insertedExs: Record<string, unknown>[] | null = null;
        const { data: exWithMeta, error: exErr } = await adminClient
          .from("workout_exercises")
          .insert(exPayloads)
          .select("*");

        if (exErr) {
          // Fallback si las columnas instructions/primary_muscles/secondary_muscles aún no existen en BD
          const legacyPayloads = exPayloads.map(
            ({
              instructions: _i,
              primary_muscles: _p,
              secondary_muscles: _s,
              ...rest
            }) => rest
          );
          const { data: legacyExs, error: legacyErr } = await adminClient
            .from("workout_exercises")
            .insert(legacyPayloads)
            .select("*");
          if (legacyErr) {
            console.error("[api/workouts POST] exercises insert error:", legacyErr);
          } else {
            insertedExs = (legacyExs || []) as Record<string, unknown>[];
          }
        } else {
          insertedExs = (exWithMeta || []) as Record<string, unknown>[];
        }

        if (insertedExs) {
          savedExercises = insertedExs.map((row) => {
            const mediaUrl = row.media_url ? String(row.media_url) : undefined;
            const demoUrl = row.demo_url ? String(row.demo_url) : undefined;
            const reconstructedFrames = reconstructFramesFromMediaUrls(
              mediaUrl,
              demoUrl
            );
            return {
              id: String(row.id),
              workout_day_id: String(row.workout_day_id),
              exercise_library_id: row.exercise_library_id
                ? String(row.exercise_library_id)
                : undefined,
              sort_order: Number(row.sort_order ?? 1),
              name: String(row.name),
              muscle_group: String(row.muscle_group),
              sets: Number(row.sets ?? 3),
              reps: String(row.reps || "10-12"),
              rest_seconds: Number(row.rest_seconds ?? 90),
              target_weight_or_rpe: row.target_weight_or_rpe
                ? String(row.target_weight_or_rpe)
                : undefined,
              coach_notes: row.coach_notes ? String(row.coach_notes) : undefined,
              instructions: row.instructions
                ? String(row.instructions)
                : undefined,
              primary_muscles: Array.isArray(row.primary_muscles)
                ? (row.primary_muscles as string[])
                : undefined,
              secondary_muscles: Array.isArray(row.secondary_muscles)
                ? (row.secondary_muscles as string[])
                : undefined,
              demo_url: demoUrl,
              media_url: mediaUrl,
              media_type: reconstructedFrames
                ? "sequence"
                : sanitizeDbMediaType(
                    row.media_type ? String(row.media_type) : undefined
                  ),
              frames: reconstructedFrames,
              frame_interval_ms: reconstructedFrames ? 850 : undefined,
            };
          });
        }
      }

      createdDays.push({
        id: String(insertedDay.id),
        workout_id: String(insertedWorkout.id),
        day_number: Number(insertedDay.day_number),
        title: String(insertedDay.title),
        focus_area: insertedDay.focus_area
          ? String(insertedDay.focus_area)
          : undefined,
        assigned_weekdays: Array.isArray(insertedDay.assigned_weekdays)
          ? (insertedDay.assigned_weekdays as number[])
          : [1, 3, 5],
        estimated_minutes: insertedDay.estimated_minutes
          ? Number(insertedDay.estimated_minutes)
          : 60,
        exercises: savedExercises,
      });
    }

    // Notificar al alumno en base de datos (solo si la asignó su Coach, no si es plan personal propio)
    if (targetStudentId && !isTemplate && !isSelfStudentWorkout) {
      await adminClient.from("notifications").insert({
        user_id: targetStudentId,
        title: "Nueva rutina asignada por tu Coach",
        message: `Ya tienes disponible "${title}" en tu app. ¡A entrenar!`,
        type: "workout",
      });
    }

    const workout: WorkoutPlan = {
      id: String(insertedWorkout.id),
      coach_id: String(insertedWorkout.coach_id),
      student_id: insertedWorkout.student_id
        ? String(insertedWorkout.student_id)
        : null,
      is_template: Boolean(insertedWorkout.is_template),
      title: String(insertedWorkout.title),
      description: cleanDesc || undefined,
      goal: insertedWorkout.goal ? String(insertedWorkout.goal) : undefined,
      level:
        insertedWorkout.level === "principiante" ||
        insertedWorkout.level === "avanzado"
          ? insertedWorkout.level
          : "intermedio",
      start_date: startDate,
      end_date: endDate,
      is_active: Boolean(insertedWorkout.is_active),
      days: createdDays,
      created_at: String(
        insertedWorkout.created_at || new Date().toISOString()
      ),
    };

    return NextResponse.json({ mode: "supabase", workout });
  } catch (err) {
    console.error("[api/workouts POST] error:", err);
    return NextResponse.json(
      { error: "Error al guardar la rutina." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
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

    const body = (await request.json()) as {
      id?: string;
      title?: string;
      description?: string;
      goal?: string;
      level?: "principiante" | "intermedio" | "avanzado";
      start_date?: string | null;
      end_date?: string | null;
      is_active?: boolean;
      days?: Array<{
        day_number?: number;
        title?: string;
        focus_area?: string;
        assigned_weekdays?: number[];
        estimated_minutes?: number;
        exercises?: Array<{
          exercise_library_id?: string;
          sort_order?: number;
          name?: string;
          muscle_group?: string;
          sets?: number;
          reps?: string;
          rest_seconds?: number;
          target_weight_or_rpe?: string;
          coach_notes?: string;
          instructions?: string;
          primary_muscles?: string[];
          secondary_muscles?: string[];
          demo_url?: string;
          media_url?: string;
          media_type?: string;
          frames?: {
            female?: Array<{ image_url?: string }>;
            male?: Array<{ image_url?: string }>;
          };
        }>;
      }>;
    };

    const workoutId = asUuidOrNull(body.id);
    if (!workoutId) {
      return NextResponse.json(
        { error: "ID de rutina inválido." },
        { status: 400 }
      );
    }

    // Solo el creador de la rutina (coach_id === user.id) puede editarla.
    // Esto garantiza que un alumno solo pueda editar sus propias rutinas personales
    // y nunca modificar rutinas asignadas por su coach.
    const { data: existing, error: fetchErr } = await adminClient
      .from("workouts")
      .select("*")
      .eq("id", workoutId)
      .eq("coach_id", user.id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return NextResponse.json(
        { error: "Rutina no encontrada o sin permisos para editarla." },
        { status: 404 }
      );
    }

    const title = body.title?.trim() || String(existing.title || "Mi Rutina");
    const cleanDesc = body.description?.trim() || null;
    const startDate = asIsoDateOrNull(body.start_date);
    const endDate = asIsoDateOrNull(body.end_date);
    const isActive = body.is_active !== false;

    const baseUpdatePayload = {
      title,
      description: cleanDesc,
      goal: body.goal?.trim() || null,
      level:
        body.level === "principiante" || body.level === "avanzado"
          ? body.level
          : "intermedio",
      is_active: isActive,
      updated_at: new Date().toISOString(),
    };

    let updatedWorkout: Record<string, unknown> | null = null;
    const { data: withDates, error: updErr } = await adminClient
      .from("workouts")
      .update({
        ...baseUpdatePayload,
        start_date: startDate,
        end_date: endDate,
      })
      .eq("id", workoutId)
      .select("*")
      .single();

    if (updErr) {
      const { data: fbUpd, error: fbErr } = await adminClient
        .from("workouts")
        .update({
          ...baseUpdatePayload,
          description: embedRangeInDescription(cleanDesc, startDate, endDate),
        })
        .eq("id", workoutId)
        .select("*")
        .single();
      if (fbErr || !fbUpd) {
        return NextResponse.json(
          { error: fbErr?.message || "No se pudo actualizar la rutina." },
          { status: 400 }
        );
      }
      updatedWorkout = fbUpd as Record<string, unknown>;
    } else {
      updatedWorkout = withDates as Record<string, unknown>;
    }

    // Reemplazar días y ejercicios de la rutina actualizada
    const { data: oldDays } = await adminClient
      .from("workout_days")
      .select("id")
      .eq("workout_id", workoutId);
    const oldDayIds = (oldDays || []).map((d) => String(d.id));
    if (oldDayIds.length > 0) {
      await adminClient
        .from("workout_exercises")
        .delete()
        .in("workout_day_id", oldDayIds);
      await adminClient
        .from("workout_days")
        .delete()
        .eq("workout_id", workoutId);
    }

    const createdDays: WorkoutDay[] = [];
    const inputDays = Array.isArray(body.days) ? body.days : [];

    for (let idx = 0; idx < inputDays.length; idx++) {
      const d = inputDays[idx];
      const { data: insertedDay, error: dayErr } = await adminClient
        .from("workout_days")
        .insert({
          workout_id: workoutId,
          day_number: Number(d.day_number ?? idx + 1),
          title: d.title?.trim() || `Día ${idx + 1}`,
          focus_area: d.focus_area?.trim() || null,
          assigned_weekdays:
            Array.isArray(d.assigned_weekdays) && d.assigned_weekdays.length > 0
              ? d.assigned_weekdays
              : [1, 3, 5],
          estimated_minutes: Number(d.estimated_minutes ?? 60) || 60,
        })
        .select("*")
        .single();

      if (dayErr || !insertedDay) {
        console.error("[api/workouts PUT] day insert error:", dayErr);
        continue;
      }

      const inputExercises = Array.isArray(d.exercises) ? d.exercises : [];
      let savedExercises: WorkoutExercise[] = [];

      if (inputExercises.length > 0) {
        const exPayloads = inputExercises.map((ex, exIdx) => {
          const frameList = ex.frames?.female?.length
            ? ex.frames.female
            : ex.frames?.male || [];
          const resolvedMediaUrl =
            ex.media_url?.trim() || frameList[0]?.image_url?.trim() || null;
          const resolvedDemoUrl =
            ex.demo_url?.trim() || frameList[1]?.image_url?.trim() || null;

          return {
            workout_day_id: insertedDay.id,
            exercise_library_id: asUuidOrNull(ex.exercise_library_id),
            sort_order: Number(ex.sort_order ?? exIdx + 1),
            name: ex.name?.trim() || "Ejercicio",
            muscle_group: ex.muscle_group?.trim() || "General",
            sets: Number.isFinite(Number(ex.sets))
              ? Math.max(1, Number(ex.sets))
              : 3,
            reps: String(ex.reps || "10-12"),
            rest_seconds: Number.isFinite(Number(ex.rest_seconds))
              ? Math.max(0, Number(ex.rest_seconds))
              : 90,
            target_weight_or_rpe: ex.target_weight_or_rpe?.trim() || null,
            coach_notes: ex.coach_notes?.trim() || null,
            instructions: ex.instructions?.trim() || null,
            primary_muscles: Array.isArray(ex.primary_muscles)
              ? ex.primary_muscles
              : [],
            secondary_muscles: Array.isArray(ex.secondary_muscles)
              ? ex.secondary_muscles
              : [],
            demo_url: resolvedDemoUrl,
            media_url: resolvedMediaUrl,
            media_type: sanitizeDbMediaType(ex.media_type),
          };
        });

        let insertedExs: Record<string, unknown>[] | null = null;
        const { data: exWithMeta, error: exErr } = await adminClient
          .from("workout_exercises")
          .insert(exPayloads)
          .select("*");

        if (exErr) {
          const legacyPayloads = exPayloads.map(
            ({
              instructions: _i,
              primary_muscles: _p,
              secondary_muscles: _s,
              ...rest
            }) => rest
          );
          const { data: legacyExs, error: legacyErr } = await adminClient
            .from("workout_exercises")
            .insert(legacyPayloads)
            .select("*");
          if (!legacyErr) {
            insertedExs = (legacyExs || []) as Record<string, unknown>[];
          }
        } else {
          insertedExs = (exWithMeta || []) as Record<string, unknown>[];
        }

        if (insertedExs) {
          savedExercises = insertedExs.map((row) => {
            const mediaUrl = row.media_url ? String(row.media_url) : undefined;
            const demoUrl = row.demo_url ? String(row.demo_url) : undefined;
            const reconstructedFrames = reconstructFramesFromMediaUrls(
              mediaUrl,
              demoUrl
            );
            return {
              id: String(row.id),
              workout_day_id: String(row.workout_day_id),
              exercise_library_id: row.exercise_library_id
                ? String(row.exercise_library_id)
                : undefined,
              sort_order: Number(row.sort_order ?? 1),
              name: String(row.name),
              muscle_group: String(row.muscle_group),
              sets: Number(row.sets ?? 3),
              reps: String(row.reps || "10-12"),
              rest_seconds: Number(row.rest_seconds ?? 90),
              target_weight_or_rpe: row.target_weight_or_rpe
                ? String(row.target_weight_or_rpe)
                : undefined,
              coach_notes: row.coach_notes ? String(row.coach_notes) : undefined,
              instructions: row.instructions
                ? String(row.instructions)
                : undefined,
              primary_muscles: Array.isArray(row.primary_muscles)
                ? (row.primary_muscles as string[])
                : undefined,
              secondary_muscles: Array.isArray(row.secondary_muscles)
                ? (row.secondary_muscles as string[])
                : undefined,
              demo_url: demoUrl,
              media_url: mediaUrl,
              media_type: reconstructedFrames
                ? "sequence"
                : sanitizeDbMediaType(
                    row.media_type ? String(row.media_type) : undefined
                  ),
              frames: reconstructedFrames,
              frame_interval_ms: reconstructedFrames ? 850 : undefined,
            };
          });
        }
      }

      createdDays.push({
        id: String(insertedDay.id),
        workout_id: workoutId,
        day_number: Number(insertedDay.day_number),
        title: String(insertedDay.title),
        focus_area: insertedDay.focus_area
          ? String(insertedDay.focus_area)
          : undefined,
        assigned_weekdays: Array.isArray(insertedDay.assigned_weekdays)
          ? (insertedDay.assigned_weekdays as number[])
          : [1, 3, 5],
        estimated_minutes: insertedDay.estimated_minutes
          ? Number(insertedDay.estimated_minutes)
          : 60,
        exercises: savedExercises,
      });
    }

    const workout: WorkoutPlan = {
      id: String(updatedWorkout.id),
      coach_id: String(updatedWorkout.coach_id),
      student_id: updatedWorkout.student_id
        ? String(updatedWorkout.student_id)
        : null,
      is_template: Boolean(updatedWorkout.is_template),
      title: String(updatedWorkout.title),
      description: cleanDesc || undefined,
      goal: updatedWorkout.goal ? String(updatedWorkout.goal) : undefined,
      level:
        updatedWorkout.level === "principiante" ||
        updatedWorkout.level === "avanzado"
          ? updatedWorkout.level
          : "intermedio",
      start_date: startDate,
      end_date: endDate,
      is_active: Boolean(updatedWorkout.is_active),
      days: createdDays,
      created_at: String(
        updatedWorkout.created_at || new Date().toISOString()
      ),
    };

    return NextResponse.json({ mode: "supabase", workout });
  } catch (err) {
    console.error("[api/workouts PUT] error:", err);
    return NextResponse.json(
      { error: "Error al actualizar la rutina." },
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
    const workoutId = asUuidOrNull(searchParams.get("id"));
    if (!workoutId) {
      return NextResponse.json(
        { error: "ID de rutina inválido." },
        { status: 400 }
      );
    }

    const { data: existing } = await adminClient
      .from("workouts")
      .select("id")
      .eq("id", workoutId)
      .eq("coach_id", user.id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json(
        { error: "Rutina no encontrada o sin permisos para eliminarla." },
        { status: 404 }
      );
    }

    const { data: oldDays } = await adminClient
      .from("workout_days")
      .select("id")
      .eq("workout_id", workoutId);
    const oldDayIds = (oldDays || []).map((d) => String(d.id));
    if (oldDayIds.length > 0) {
      await adminClient
        .from("workout_exercises")
        .delete()
        .in("workout_day_id", oldDayIds);
      await adminClient
        .from("workout_days")
        .delete()
        .eq("workout_id", workoutId);
    }

    const { error: delErr } = await adminClient
      .from("workouts")
      .delete()
      .eq("id", workoutId)
      .eq("coach_id", user.id);

    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 400 });
    }

    return NextResponse.json({ mode: "supabase", deleted: true, id: workoutId });
  } catch (err) {
    console.error("[api/workouts DELETE] error:", err);
    return NextResponse.json(
      { error: "Error al eliminar la rutina." },
      { status: 500 }
    );
  }
}
