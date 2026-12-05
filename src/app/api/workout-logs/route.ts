import { NextResponse } from "next/server";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import { getTimeZoneIsoDate } from "@/lib/date-utils";
import type {
  ExerciseProgressLog,
  WorkoutSessionLog,
} from "@/types/database";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isUuid(val?: string | null): val is string {
  return Boolean(val && UUID_REGEX.test(val.trim()));
}

function resolveDateIso(val?: string | null): string {
  if (val && ISO_DATE_REGEX.test(val.trim())) return val.trim();
  return getTimeZoneIsoDate(new Date(), "America/Mexico_City");
}

function formatEsDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("es-MX", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

interface ParsedSessionNotes {
  workout_day_title?: string;
  workout_title?: string;
  workout_id?: string;
  exercises_completed?: number;
  total_exercises?: number;
  completed_sets_total?: number;
  is_personal?: boolean;
}

interface ParsedExerciseNotes {
  sets?: number[];
  done?: boolean;
  exercise_name?: string;
  note?: string;
}

function parseJsonSafe<T>(raw?: string | null): T | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("{")) return null;
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  try {
    const adminClient = createAdminSupabaseClient();
    if (!adminClient) {
      return NextResponse.json({
        mode: "demo",
        sessionLogs: [],
        exerciseLogs: [],
        todayCompletedExercises: {},
        todayCompletedSets: {},
        exerciseLoads: {},
        todayCompletedMeals: {},
      });
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const todayIso = resolveDateIso(searchParams.get("date"));

    // Determine role & accessible student IDs
    const { data: prof } = await adminClient
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    const role = (prof?.role as string) || "student";
    let targetStudentIds: string[] = [user.id];

    if (role === "coach") {
      const { data: rels } = await adminClient
        .from("coach_students")
        .select("student_id")
        .eq("coach_id", user.id)
        .in("invite_status", ["active", "pending", "pending_acceptance"]);
      const linked = (rels || [])
        .map((r) => r.student_id as string | null)
        .filter((id): id is string => Boolean(id));
      targetStudentIds = Array.from(new Set(linked));
    }

    let rawLogs: Record<string, unknown>[] = [];
    if (targetStudentIds.length > 0) {
      const { data: logsData, error: logsErr } = await adminClient
        .from("workout_logs")
        .select("*")
        .in("student_id", targetStudentIds)
        .order("completed_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(800);

      if (logsErr) {
        return NextResponse.json({ error: logsErr.message }, { status: 400 });
      }
      rawLogs = (logsData || []) as Record<string, unknown>[];
    }

    // Load workout_days & workout_exercises metadata for readable titles
    const dayIds = Array.from(
      new Set(
        rawLogs
          .map((r) => (r.workout_day_id ? String(r.workout_day_id) : null))
          .filter((id): id is string => Boolean(id))
      )
    );
    const exerciseIds = Array.from(
      new Set(
        rawLogs
          .map((r) =>
            r.workout_exercise_id ? String(r.workout_exercise_id) : null
          )
          .filter((id): id is string => Boolean(id))
      )
    );

    const dayMetaMap = new Map<
      string,
      { title: string; workoutId: string; workoutTitle?: string; exerciseCount: number }
    >();
    if (dayIds.length > 0) {
      const { data: daysData } = await adminClient
        .from("workout_days")
        .select("id, title, workout_id")
        .in("id", dayIds);

      const workoutIds = Array.from(
        new Set(
          (daysData || [])
            .map((d) => (d.workout_id ? String(d.workout_id) : null))
            .filter((id): id is string => Boolean(id))
        )
      );
      const workoutTitleMap = new Map<string, string>();
      if (workoutIds.length > 0) {
        const { data: wData } = await adminClient
          .from("workouts")
          .select("id, title")
          .in("id", workoutIds);
        for (const w of wData || []) {
          workoutTitleMap.set(String(w.id), String(w.title || "Rutina"));
        }
      }

      const { data: dayExRows } = await adminClient
        .from("workout_exercises")
        .select("id, workout_day_id")
        .in("workout_day_id", dayIds);
      const countByDay = new Map<string, number>();
      for (const row of dayExRows || []) {
        const dId = String(row.workout_day_id);
        countByDay.set(dId, (countByDay.get(dId) || 0) + 1);
      }

      for (const d of daysData || []) {
        const wId = String(d.workout_id);
        dayMetaMap.set(String(d.id), {
          title: String(d.title || "Sesión"),
          workoutId: wId,
          workoutTitle: workoutTitleMap.get(wId),
          exerciseCount: countByDay.get(String(d.id)) || 0,
        });
      }
    }

    const exNameMap = new Map<string, string>();
    if (exerciseIds.length > 0) {
      const { data: exData } = await adminClient
        .from("workout_exercises")
        .select("id, name")
        .in("id", exerciseIds);
      for (const e of exData || []) {
        exNameMap.set(String(e.id), String(e.name || "Ejercicio"));
      }
    }

    const sessionLogs: WorkoutSessionLog[] = [];
    const exerciseLogs: ExerciseProgressLog[] = [];
    const todayCompletedExercises: Record<string, boolean> = {};
    const todayCompletedSets: Record<string, number[]> = {};
    const exerciseLoads: Record<string, string> = {};

    // Deduplicate session logs per (student_id, workout_day_id, completed_date)
    const seenSessions = new Set<string>();

    for (const row of rawLogs) {
      const studentId = String(row.student_id);
      const dayId = String(row.workout_day_id);
      const exId = row.workout_exercise_id
        ? String(row.workout_exercise_id)
        : null;
      const completedDate = String(row.completed_date || todayIso).slice(0, 10);
      const createdAt = String(row.created_at || new Date().toISOString());

      if (!exId) {
        // Session-level completion log
        const key = `${studentId}|${dayId}|${completedDate}`;
        if (seenSessions.has(key)) continue;
        seenSessions.add(key);

        const parsed = parseJsonSafe<ParsedSessionNotes>(
          row.notes ? String(row.notes) : null
        );
        const dayMeta = dayMetaMap.get(dayId);
        const plainTitle =
          !parsed && row.notes ? String(row.notes).trim() : undefined;

        const totalEx =
          Number(row.total_exercises) ||
          parsed?.total_exercises ||
          dayMeta?.exerciseCount ||
          Number(row.completed_sets) ||
          1;
        const doneEx =
          parsed?.exercises_completed ??
          (Number(row.completed_sets) || totalEx);

        sessionLogs.push({
          id: String(row.id),
          student_id: studentId,
          workout_id:
            (row.workout_id ? String(row.workout_id) : undefined) ||
            parsed?.workout_id ||
            dayMeta?.workoutId,
          workout_title:
            (row.workout_title ? String(row.workout_title) : undefined) ||
            parsed?.workout_title ||
            dayMeta?.workoutTitle,
          workout_day_id: dayId,
          workout_day_title:
            (row.workout_day_title
              ? String(row.workout_day_title)
              : undefined) ||
            parsed?.workout_day_title ||
            plainTitle ||
            dayMeta?.title ||
            "Sesión completada",
          completed_date: completedDate,
          status: row.status === "partial" ? "partial" : "completed",
          exercises_completed: doneEx,
          total_exercises: Math.max(totalEx, doneEx, 1),
          completed_sets_total: parsed?.completed_sets_total,
          created_at: createdAt,
        });
      } else {
        // Per-exercise daily progress log
        const parsed = parseJsonSafe<ParsedExerciseNotes>(
          row.notes ? String(row.notes) : null
        );
        const setsFromCol = Array.isArray(row.completed_sets_list)
          ? (row.completed_sets_list as number[])
              .map((n) => Number(n))
              .filter((n) => Number.isFinite(n) && n > 0)
          : [];
        const setsFromNotes = Array.isArray(parsed?.sets)
          ? parsed.sets
              .map((n) => Number(n))
              .filter((n) => Number.isFinite(n) && n > 0)
          : [];
        const setsList =
          setsFromCol.length > 0
            ? setsFromCol
            : setsFromNotes.length > 0
            ? setsFromNotes
            : Number(row.completed_sets) > 0
            ? Array.from(
                { length: Math.min(12, Number(row.completed_sets)) },
                (_, i) => i + 1
              )
            : [];
        const isDone =
          typeof row.is_completed === "boolean"
            ? row.is_completed
            : typeof parsed?.done === "boolean"
            ? parsed.done
            : row.status === "completed";
        const weightUsed = row.weight_used ? String(row.weight_used) : "";
        const exerciseName =
          parsed?.exercise_name || exNameMap.get(exId) || "Ejercicio";

        exerciseLogs.push({
          id: String(row.id),
          student_id: studentId,
          workout_day_id: dayId,
          workout_exercise_id: exId,
          exercise_name: exerciseName,
          completed_date: completedDate,
          completed_sets: setsList.length || Number(row.completed_sets) || 0,
          completed_sets_list: setsList,
          weight_used: weightUsed || undefined,
          is_completed: isDone,
          note: parsed?.note,
          created_at: createdAt,
        });

        // For the authenticated student, hydrate today's interactive state & latest weights
        if (studentId === user.id) {
          if (weightUsed && exerciseLoads[exId] === undefined) {
            exerciseLoads[exId] = weightUsed;
          }
          if (completedDate === todayIso) {
            if (todayCompletedExercises[exId] === undefined) {
              todayCompletedExercises[exId] = isDone;
            }
            if (todayCompletedSets[exId] === undefined) {
              todayCompletedSets[exId] = setsList;
            }
          }
        }
      }
    }

    // Load today's meal_logs for student
    const todayCompletedMeals: Record<string, boolean> = {};
    if (role !== "coach") {
      const { data: mealRows } = await adminClient
        .from("meal_logs")
        .select("meal_item_id, completed")
        .eq("student_id", user.id)
        .eq("log_date", todayIso);
      for (const m of mealRows || []) {
        if (m.meal_item_id && m.completed) {
          todayCompletedMeals[String(m.meal_item_id)] = true;
        }
      }
    }

    return NextResponse.json({
      mode: "supabase",
      todayIso,
      sessionLogs,
      exerciseLogs,
      todayCompletedExercises,
      todayCompletedSets,
      exerciseLoads,
      todayCompletedMeals,
    });
  } catch (err) {
    console.error("[api/workout-logs GET] error:", err);
    return NextResponse.json(
      { error: "No se pudieron cargar los registros de entrenamiento." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const adminClient = createAdminSupabaseClient();
    if (!adminClient) {
      return NextResponse.json({ mode: "demo", ok: true });
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const body = (await request.json()) as {
      action?: "upsert_exercise_progress" | "complete_session" | "toggle_meal";
      completed_date?: string;
      workout_id?: string;
      workout_title?: string;
      workout_day_id?: string;
      workout_day_title?: string;
      workout_exercise_id?: string;
      exercise_name?: string;
      completed_sets_list?: number[];
      weight_used?: string;
      is_completed?: boolean;
      note?: string;
      exercises_completed?: number;
      total_exercises?: number;
      completed_sets_total?: number;
      meal_item_id?: string;
      meal_completed?: boolean;
    };

    const action = body.action || "complete_session";
    const dateIso = resolveDateIso(body.completed_date);

    // ------------------------------------------------------------------------
    // ACTION 1: Toggle Meal Completion (meal_logs)
    // ------------------------------------------------------------------------
    if (action === "toggle_meal") {
      const mealItemId = body.meal_item_id;
      if (!isUuid(mealItemId)) {
        return NextResponse.json(
          { error: "ID de comida inválido." },
          { status: 400 }
        );
      }
      const completed = Boolean(body.meal_completed);
      if (completed) {
        const { error } = await adminClient.from("meal_logs").upsert(
          {
            student_id: user.id,
            meal_item_id: mealItemId,
            log_date: dateIso,
            completed: true,
          },
          { onConflict: "student_id,meal_item_id,log_date" }
        );
        if (error) {
          return NextResponse.json({ error: error.message }, { status: 400 });
        }
      } else {
        const { error } = await adminClient
          .from("meal_logs")
          .delete()
          .eq("student_id", user.id)
          .eq("meal_item_id", mealItemId)
          .eq("log_date", dateIso);
        if (error) {
          return NextResponse.json({ error: error.message }, { status: 400 });
        }
      }
      return NextResponse.json({ ok: true, mode: "supabase" });
    }

    // ------------------------------------------------------------------------
    // ACTION 2: Upsert Per-Exercise Progress (sets S1..Sn, weight, done, note)
    // ------------------------------------------------------------------------
    if (action === "upsert_exercise_progress") {
      const dayId = body.workout_day_id;
      const exId = body.workout_exercise_id;
      if (!isUuid(dayId) || !isUuid(exId)) {
        return NextResponse.json(
          { error: "ID de día o ejercicio inválido." },
          { status: 400 }
        );
      }

      const setsList = Array.isArray(body.completed_sets_list)
        ? Array.from(
            new Set(
              body.completed_sets_list
                .map((n) => Number(n))
                .filter((n) => Number.isFinite(n) && n > 0 && n <= 20)
            )
          ).sort((a, b) => a - b)
        : [];
      const isCompleted = Boolean(body.is_completed);
      const weightUsed =
        typeof body.weight_used === "string"
          ? body.weight_used.trim().slice(0, 60)
          : "";
      const notesPayload = JSON.stringify({
        sets: setsList,
        done: isCompleted,
        exercise_name: body.exercise_name?.trim() || undefined,
        note: body.note?.trim() || undefined,
      });

      const { data: existingRows, error: findErr } = await adminClient
        .from("workout_logs")
        .select("id")
        .eq("student_id", user.id)
        .eq("workout_day_id", dayId)
        .eq("workout_exercise_id", exId)
        .eq("completed_date", dateIso)
        .order("created_at", { ascending: false })
        .limit(1);

      if (findErr) {
        return NextResponse.json({ error: findErr.message }, { status: 400 });
      }

      const existingId = existingRows?.[0]?.id
        ? String(existingRows[0].id)
        : null;

      const extendedFields = {
        status: isCompleted ? "completed" : "partial",
        completed_sets: setsList.length,
        weight_used: weightUsed || null,
        notes: notesPayload,
        completed_sets_list: setsList,
        is_completed: isCompleted,
        updated_at: new Date().toISOString(),
      };
      const baseFields = {
        status: isCompleted ? "completed" : "partial",
        completed_sets: setsList.length,
        weight_used: weightUsed || null,
        notes: notesPayload,
      };

      if (existingId) {
        const { error: updErr } = await adminClient
          .from("workout_logs")
          .update(extendedFields)
          .eq("id", existingId);

        if (updErr) {
          const { error: fbErr } = await adminClient
            .from("workout_logs")
            .update(baseFields)
            .eq("id", existingId);
          if (fbErr) {
            return NextResponse.json({ error: fbErr.message }, { status: 400 });
          }
        }
        return NextResponse.json({
          ok: true,
          mode: "supabase",
          id: existingId,
        });
      } else {
        const { data: insData, error: insErr } = await adminClient
          .from("workout_logs")
          .insert({
            student_id: user.id,
            workout_day_id: dayId,
            workout_exercise_id: exId,
            completed_date: dateIso,
            ...extendedFields,
          })
          .select("id")
          .single();

        if (insErr) {
          const { data: fbData, error: fbErr } = await adminClient
            .from("workout_logs")
            .insert({
              student_id: user.id,
              workout_day_id: dayId,
              workout_exercise_id: exId,
              completed_date: dateIso,
              ...baseFields,
            })
            .select("id")
            .single();
          if (fbErr) {
            return NextResponse.json({ error: fbErr.message }, { status: 400 });
          }
          return NextResponse.json({
            ok: true,
            mode: "supabase",
            id: fbData?.id,
          });
        }
        return NextResponse.json({
          ok: true,
          mode: "supabase",
          id: insData?.id,
        });
      }
    }

    // ------------------------------------------------------------------------
    // ACTION 3: Complete / Finish Routine Session + Notify Linked Coach
    // ------------------------------------------------------------------------
    const dayId = body.workout_day_id;
    if (!isUuid(dayId)) {
      return NextResponse.json(
        { error: "ID de día de rutina inválido." },
        { status: 400 }
      );
    }

    // Fetch authoritative workout_day + workout info from DB
    const { data: dayRow } = await adminClient
      .from("workout_days")
      .select("id, title, workout_id")
      .eq("id", dayId)
      .maybeSingle();

    const resolvedWorkoutId =
      (dayRow?.workout_id ? String(dayRow.workout_id) : null) ||
      (isUuid(body.workout_id) ? body.workout_id : null);

    let workoutOwnerCoachId: string | null = null;
    let resolvedWorkoutTitle = body.workout_title?.trim() || "Rutina";
    if (resolvedWorkoutId) {
      const { data: wRow } = await adminClient
        .from("workouts")
        .select("id, title, coach_id, student_id")
        .eq("id", resolvedWorkoutId)
        .maybeSingle();
      if (wRow) {
        resolvedWorkoutTitle = String(wRow.title || resolvedWorkoutTitle);
        workoutOwnerCoachId = wRow.coach_id ? String(wRow.coach_id) : null;
      }
    }

    const resolvedDayTitle =
      body.workout_day_title?.trim() ||
      (dayRow?.title ? String(dayRow.title) : "Sesión de entrenamiento");

    const totalExercises = Math.max(1, Number(body.total_exercises) || 1);
    const exercisesCompleted = Math.max(
      1,
      Math.min(
        totalExercises,
        Number(body.exercises_completed) || totalExercises
      )
    );
    const logStatus =
      exercisesCompleted >= totalExercises ? "completed" : "partial";
    const isPersonal = workoutOwnerCoachId === user.id;

    const sessionNotesJson = JSON.stringify({
      workout_id: resolvedWorkoutId || undefined,
      workout_title: resolvedWorkoutTitle,
      workout_day_title: resolvedDayTitle,
      exercises_completed: exercisesCompleted,
      total_exercises: totalExercises,
      completed_sets_total: body.completed_sets_total ?? undefined,
      is_personal: isPersonal,
    });

    // Check existing session-level row (workout_exercise_id IS NULL)
    const { data: existingSessionRows, error: findSessionErr } =
      await adminClient
        .from("workout_logs")
        .select("id")
        .eq("student_id", user.id)
        .eq("workout_day_id", dayId)
        .is("workout_exercise_id", null)
        .eq("completed_date", dateIso)
        .order("created_at", { ascending: false })
        .limit(1);

    if (findSessionErr) {
      return NextResponse.json(
        { error: findSessionErr.message },
        { status: 400 }
      );
    }

    const existingSessionId = existingSessionRows?.[0]?.id
      ? String(existingSessionRows[0].id)
      : null;

    const extendedSessionFields = {
      status: logStatus,
      completed_sets: exercisesCompleted,
      notes: sessionNotesJson,
      workout_id: resolvedWorkoutId,
      workout_title: resolvedWorkoutTitle,
      workout_day_title: resolvedDayTitle,
      total_exercises: totalExercises,
      is_completed: true,
      updated_at: new Date().toISOString(),
    };
    const baseSessionFields = {
      status: logStatus,
      completed_sets: exercisesCompleted,
      notes: sessionNotesJson,
    };

    let savedId = existingSessionId;
    let savedCreatedAt = new Date().toISOString();

    if (existingSessionId) {
      const { data: updData, error: updErr } = await adminClient
        .from("workout_logs")
        .update(extendedSessionFields)
        .eq("id", existingSessionId)
        .select("id, created_at")
        .single();

      if (updErr) {
        const { data: fbData, error: fbErr } = await adminClient
          .from("workout_logs")
          .update(baseSessionFields)
          .eq("id", existingSessionId)
          .select("id, created_at")
          .single();
        if (fbErr) {
          return NextResponse.json({ error: fbErr.message }, { status: 400 });
        }
        savedId = String(fbData?.id || existingSessionId);
        savedCreatedAt = String(fbData?.created_at || savedCreatedAt);
      } else {
        savedId = String(updData?.id || existingSessionId);
        savedCreatedAt = String(updData?.created_at || savedCreatedAt);
      }
    } else {
      const { data: insData, error: insErr } = await adminClient
        .from("workout_logs")
        .insert({
          student_id: user.id,
          workout_day_id: dayId,
          workout_exercise_id: null,
          completed_date: dateIso,
          ...extendedSessionFields,
        })
        .select("id, created_at")
        .single();

      if (insErr) {
        const { data: fbData, error: fbErr } = await adminClient
          .from("workout_logs")
          .insert({
            student_id: user.id,
            workout_day_id: dayId,
            workout_exercise_id: null,
            completed_date: dateIso,
            ...baseSessionFields,
          })
          .select("id, created_at")
          .single();
        if (fbErr || !fbData) {
          return NextResponse.json(
            { error: fbErr?.message || "No se pudo guardar la sesión." },
            { status: 400 }
          );
        }
        savedId = String(fbData.id);
        savedCreatedAt = String(fbData.created_at || savedCreatedAt);
      } else if (insData) {
        savedId = String(insData.id);
        savedCreatedAt = String(insData.created_at || savedCreatedAt);
      }
    }

    // ------------------------------------------------------------------------
    // Automatically notify linked Coach in public.notifications
    // ------------------------------------------------------------------------
    let coachNotified = false;
    try {
      const { data: studentProf } = await adminClient
        .from("profiles")
        .select("full_name")
        .eq("id", user.id)
        .maybeSingle();
      const studentName = String(studentProf?.full_name || "Tu alumno");

      const coachIdsToNotify = new Set<string>();
      if (workoutOwnerCoachId && workoutOwnerCoachId !== user.id) {
        coachIdsToNotify.add(workoutOwnerCoachId);
      } else {
        // Also notify active linked coach(es) so they see activity in their center
        const { data: activeRels } = await adminClient
          .from("coach_students")
          .select("coach_id")
          .eq("student_id", user.id)
          .eq("invite_status", "active");
        for (const r of activeRels || []) {
          if (r.coach_id && String(r.coach_id) !== user.id) {
            coachIdsToNotify.add(String(r.coach_id));
          }
        }
      }

      if (coachIdsToNotify.size > 0 && !existingSessionId) {
        const formattedDate = formatEsDate(dateIso);
        const notifTitle = `${studentName} concluyó su rutina`;
        const notifMessage = `${studentName} completó "${resolvedWorkoutTitle} · ${resolvedDayTitle}" el ${formattedDate} (${exercisesCompleted}/${totalExercises} ejercicios).`;

        for (const targetCoachId of coachIdsToNotify) {
          const { error: notifErr } = await adminClient
            .from("notifications")
            .insert({
              user_id: targetCoachId,
              title: notifTitle,
              message: notifMessage,
              type: "workout",
              action_url: `/coach/students/${user.id}?tab=workout`,
              metadata: {
                student_id: user.id,
                student_name: studentName,
                workout_id: resolvedWorkoutId,
                workout_title: resolvedWorkoutTitle,
                workout_day_id: dayId,
                workout_day_title: resolvedDayTitle,
                completed_date: dateIso,
                exercises_completed: exercisesCompleted,
                total_exercises: totalExercises,
              },
            });

          if (notifErr) {
            // Fallback if action_url/metadata columns aren't present
            const { error: fbNotifErr } = await adminClient
              .from("notifications")
              .insert({
                user_id: targetCoachId,
                title: notifTitle,
                message: notifMessage,
                type: "workout",
              });
            if (!fbNotifErr) coachNotified = true;
          } else {
            coachNotified = true;
          }
        }
      } else if (coachIdsToNotify.size > 0 && existingSessionId) {
        // Already notified on first completion today
        coachNotified = true;
      }
    } catch (notifCatchErr) {
      console.error("[api/workout-logs] coach notification error:", notifCatchErr);
    }

    const log: WorkoutSessionLog = {
      id: savedId || `wlog-${Date.now()}`,
      student_id: user.id,
      workout_id: resolvedWorkoutId || undefined,
      workout_title: resolvedWorkoutTitle,
      workout_day_id: dayId,
      workout_day_title: resolvedDayTitle,
      completed_date: dateIso,
      status: logStatus,
      exercises_completed: exercisesCompleted,
      total_exercises: totalExercises,
      completed_sets_total: body.completed_sets_total,
      created_at: savedCreatedAt,
    };

    return NextResponse.json({
      ok: true,
      mode: "supabase",
      log,
      coachNotified,
    });
  } catch (err) {
    console.error("[api/workout-logs POST] error:", err);
    return NextResponse.json(
      { error: "Error al guardar el registro de entrenamiento." },
      { status: 500 }
    );
  }
}
