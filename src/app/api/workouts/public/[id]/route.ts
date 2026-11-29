import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { reconstructFramesFromMediaUrls } from "@/lib/live-exercise-catalog";
import type { WorkoutDay, WorkoutExercise, WorkoutPlan } from "@/types/database";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const RANGE_MARKER_REGEX =
  /\n?\[VIGENCIA:(\d{4}-\d{2}-\d{2})?\.\.(\d{4}-\d{2}-\d{2})?\]$/;

function extractEmbeddedRange(description?: string | null) {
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

function asIsoDateOrNull(val?: string | null): string | null {
  if (!val || typeof val !== "string") return null;
  const trimmed = val.trim();
  return ISO_DATE_REGEX.test(trimmed) ? trimmed : null;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const cleanId = (id || "").trim();

    if (!cleanId) {
      return NextResponse.json(
        { error: "Identificador de rutina inválido." },
        { status: 400 }
      );
    }

    const adminClient = createAdminSupabaseClient();
    if (!adminClient) {
      return NextResponse.json({ mode: "demo", workout: null, coach: null });
    }

    if (!UUID_REGEX.test(cleanId)) {
      return NextResponse.json(
        { error: "Rutina no encontrada." },
        { status: 404 }
      );
    }

    const { data: w, error: wErr } = await adminClient
      .from("workouts")
      .select("*")
      .eq("id", cleanId)
      .maybeSingle();

    if (wErr || !w) {
      return NextResponse.json(
        { error: "Esta rutina no existe o ya no está disponible." },
        { status: 404 }
      );
    }

    const [{ data: dayRows }, { data: coachRow }] = await Promise.all([
      adminClient
        .from("workout_days")
        .select("*")
        .eq("workout_id", w.id)
        .order("day_number", { ascending: true }),
      adminClient
        .from("profiles")
        .select(
          "id, full_name, brand_name, studio_name, studio_logo_url, studio_primary_color, specialty, avatar_url, saas_plan_tier"
        )
        .eq("id", w.coach_id)
        .maybeSingle(),
    ]);

    const dayIds = (dayRows || []).map((d) => d.id);
    let exerciseRows: Record<string, unknown>[] = [];
    if (dayIds.length > 0) {
      const { data: exData } = await adminClient
        .from("workout_exercises")
        .select("*")
        .in("workout_day_id", dayIds)
        .order("sort_order", { ascending: true });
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
        media_type: reconstructedFrames ? "sequence" : "svg_anim",
        frames: reconstructedFrames,
        frame_interval_ms: reconstructedFrames ? 850 : undefined,
      });
      exercisesByDay.set(dayId, list);
    }

    const days: WorkoutDay[] = (dayRows || []).map((d, idx) => ({
      id: String(d.id),
      workout_id: String(w.id),
      day_number: Number(d.day_number ?? idx + 1),
      title: String(d.title || `Día ${idx + 1}`),
      focus_area: d.focus_area ? String(d.focus_area) : undefined,
      assigned_weekdays: Array.isArray(d.assigned_weekdays)
        ? (d.assigned_weekdays as number[])
        : [1, 3, 5],
      estimated_minutes: d.estimated_minutes ? Number(d.estimated_minutes) : 55,
      exercises: exercisesByDay.get(String(d.id)) || [],
    }));

    const embedded = extractEmbeddedRange(
      w.description ? String(w.description) : null
    );

    const workout: WorkoutPlan = {
      id: String(w.id),
      coach_id: String(w.coach_id),
      student_id: null, // No exponemos student_id en la vista pública
      is_template: Boolean(w.is_template),
      title: String(w.title || "Rutina de Entrenamiento"),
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
      days,
      created_at: String(w.created_at || new Date().toISOString()),
    };

    const publicCoach = {
      id: coachRow?.id || String(w.coach_id),
      full_name: coachRow?.full_name || "Coach MiGymBrou",
      brand_name: coachRow?.brand_name || "MiGymBrou",
      studio_name: coachRow?.studio_name || undefined,
      studio_logo_url: coachRow?.studio_logo_url || undefined,
      studio_primary_color: coachRow?.studio_primary_color || undefined,
      specialty: coachRow?.specialty || undefined,
      avatar_url: coachRow?.avatar_url || undefined,
      saas_plan_tier: coachRow?.saas_plan_tier || "free",
    };

    return NextResponse.json({
      mode: "supabase",
      workout,
      coach: publicCoach,
    });
  } catch (err) {
    console.error("[api/workouts/public/[id] GET] error:", err);
    return NextResponse.json(
      { error: "No se pudo cargar la rutina pública." },
      { status: 500 }
    );
  }
}
