import { NextResponse } from "next/server";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import { isValidUsername, normalizeUsername } from "@/lib/username-utils";

const ACTIVE_OR_PENDING_STATUSES = [
  "active",
  "pending",
  "pending_signup",
  "pending_acceptance",
];

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const checkUsername = searchParams.get("checkUsername");
    const q = searchParams.get("q")?.trim() || "";

    const adminClient = createAdminSupabaseClient();

    // 1. Verificación pública de disponibilidad de @username (registro o edición de perfil)
    if (checkUsername !== null) {
      const normalized = normalizeUsername(checkUsername);
      if (!isValidUsername(normalized)) {
        return NextResponse.json({
          available: false,
          normalized,
          reason:
            "Usa entre 3 y 24 caracteres (letras, números o guion bajo).",
        });
      }

      if (!adminClient) {
        return NextResponse.json({ available: true, normalized, mode: "demo" });
      }

      const supabase = await createServerSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { data: existing, error } = await adminClient
        .from("profiles")
        .select("id")
        .ilike("username", normalized)
        .limit(1)
        .maybeSingle();

      // Si la columna username aún no existe en BD, no bloqueamos el registro
      if (error && error.message.toLowerCase().includes("username")) {
        return NextResponse.json({ available: true, normalized });
      }

      const takenByOther = Boolean(existing && existing.id !== user?.id);
      return NextResponse.json({
        available: !takenByOther,
        normalized,
        reason: takenByOther ? "Este @usuario ya está en uso." : undefined,
      });
    }

    // 2. Búsqueda de alumnos registrados por correo o @usuario (solo Coach/Admin autenticado)
    if (q.length < 2) {
      return NextResponse.json({ students: [] });
    }

    if (!adminClient) {
      return NextResponse.json({ mode: "demo", students: [] });
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user?.id) {
      return NextResponse.json(
        { error: "Debes iniciar sesión como Coach para buscar alumnos." },
        { status: 401 }
      );
    }

    const { data: callerProfile } = await adminClient
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (
      callerProfile &&
      callerProfile.role !== "coach" &&
      callerProfile.role !== "admin"
    ) {
      return NextResponse.json(
        { error: "Solo los Coaches pueden buscar alumnos." },
        { status: 403 }
      );
    }

function maskEmailForPrivacy(email: string): string {
  const clean = email.trim().toLowerCase();
  const atIdx = clean.indexOf("@");
  if (atIdx <= 0) return "";
  const local = clean.slice(0, atIdx);
  const domain = clean.slice(atIdx + 1);
  if (local.length <= 2) {
    return `${local[0]}***@${domain}`;
  }
  return `${local[0]}${"*".repeat(Math.min(4, local.length - 2))}${local[local.length - 1]}@${domain}`;
}

    const stripped = q.replace(/^@+/, "").trim();
    const safePattern = stripped.replace(/[%,()]/g, "");
    if (!safePattern) {
      return NextResponse.json({ students: [] });
    }

    const pattern = `%${safePattern}%`;

    // Intentar buscar por username, email y nombre; fallback sin username si la migración aún no corre
    let rows: Array<{
      id: string;
      full_name: string | null;
      email: string | null;
      username?: string | null;
      avatar_url?: string | null;
      fitness_goal?: string | null;
      is_verified_identity?: boolean | null;
      student_mode?: string | null;
    }> = [];

    const { data: withUsername, error: searchErr } = await adminClient
      .from("profiles")
      .select(
        "id, full_name, email, username, avatar_url, fitness_goal, is_verified_identity, student_mode"
      )
      .eq("role", "student")
      .or(
        `username.ilike.${pattern},email.ilike.${pattern},full_name.ilike.${pattern}`
      )
      .limit(12);

    if (searchErr) {
      const { data: fallbackRows } = await adminClient
        .from("profiles")
        .select(
          "id, full_name, email, avatar_url, fitness_goal, is_verified_identity"
        )
        .eq("role", "student")
        .or(`email.ilike.${pattern},full_name.ilike.${pattern}`)
        .limit(12);
      rows = (fallbackRows || []) as typeof rows;
    } else {
      rows = (withUsername || []) as typeof rows;
    }

    // Revisar cuáles ya están en la cartera del coach
    const { data: myRelations } = await adminClient
      .from("coach_students")
      .select("student_id, invited_email, invite_status")
      .eq("coach_id", user.id)
      .in("invite_status", ACTIVE_OR_PENDING_STATUSES);

    const existingIds = new Set(
      (myRelations || []).map((r) => r.student_id).filter(Boolean)
    );
    const existingEmails = new Set(
      (myRelations || [])
        .map((r) => String(r.invited_email || "").toLowerCase())
        .filter(Boolean)
    );

    const strippedLower = stripped.toLowerCase();
    const results = rows
      .filter((r) => r.id !== user.id)
      .map((r) => {
        const emailLower = (r.email || "").toLowerCase();
        const alreadyLinked =
          existingIds.has(r.id) || existingEmails.has(emailLower);
        const exactEmailMatch =
          Boolean(emailLower) && strippedLower === emailLower;
        return {
          id: r.id,
          full_name: r.full_name || "Alumno MiGymBrou",
          email:
            alreadyLinked || exactEmailMatch
              ? emailLower
              : maskEmailForPrivacy(emailLower),
          username: r.username || null,
          avatar_url: r.avatar_url || null,
          fitness_goal: r.fitness_goal || null,
          is_verified_identity: Boolean(r.is_verified_identity),
          student_mode: r.student_mode || "with_coach",
          already_linked: alreadyLinked,
        };
      });

    return NextResponse.json({ mode: "supabase", students: results });
  } catch (err) {
    console.error("[api/students/search GET] error:", err);
    return NextResponse.json(
      { error: "No se pudo completar la búsqueda de alumnos." },
      { status: 500 }
    );
  }
}
