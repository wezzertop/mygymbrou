"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  CalendarCheck,
  Check,
  CheckCircle2,
  Droplets,
  Dumbbell,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scale,
  Sparkles,
  Timer,
  Trophy,
  UserCheck,
  Utensils,
} from "lucide-react";
import { getDaysRemaining, useApp } from "@/context/AppContext";
import { getTimeZoneIsoDate } from "@/lib/date-utils";
import { DynamicBannerHeader } from "@/components/DynamicBannerHeader";
import { PendingCoachInvitesBanner } from "@/components/PendingCoachInvitesBanner";

export default function StudentDailyHomePage() {
  const {
    studentProfile,
    coachProfile,
    students,
    workouts,
    workoutLogs,
    nutritionPlans,
    appointments,
    assessments,
    completedExercises,
    completedSetsByExercise,
    completedMeals,
    exerciseLoads,
    toggleExerciseComplete,
    toggleMealComplete,
    setExerciseLoad,
    logWorkoutCompleted,
    addAssessment,
  } = useApp();

  const [toast, setToast] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savingWorkout, setSavingWorkout] = useState(false);
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  // Accessible Rest Timer
  const [timerPreset, setTimerPreset] = useState(90);
  const [secondsLeft, setSecondsLeft] = useState(90);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    if (secondsLeft <= 0) {
      setTimerRunning(false);
      return;
    }
    const id = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, secondsLeft]);

  const startTimer = (sec: number) => {
    setTimerPreset(sec);
    setSecondsLeft(sec);
    setTimerRunning(true);
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const todayIso = getTimeZoneIsoDate(new Date(), "America/Mexico_City");
  const waterStorageKey = `migymbrou_water_${studentProfile.id}_${todayIso}`;
  const [waterGlasses, setWaterGlasses] = useState(0);
  const [quickWeight, setQuickWeight] = useState("");
  const [showWeightForm, setShowWeightForm] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(waterStorageKey);
      if (raw !== null) {
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed >= 0) setWaterGlasses(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, [waterStorageKey]);

  const incrementWater = () => {
    setWaterGlasses((w) => {
      const next = w + 1;
      try {
        window.localStorage.setItem(waterStorageKey, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const relation = students.find(
    (s) => s.student_id === studentProfile.id && s.invite_status === "active"
  );
  const daysLeft = getDaysRemaining(
    relation?.expires_at || relation?.next_billing_date
  );

  // Today's Workout — prioritize Coach active routine if assigned for today, then Personal active routine
  const todayWeekday = new Date().getDay();
  const activeWorkouts = useMemo(
    () =>
      workouts
        .filter(
          (w) =>
            w.student_id === studentProfile.id &&
            !w.is_template &&
            w.is_active &&
            w.days &&
            w.days.length > 0
        )
        .sort((a, b) => {
          const aCoach = a.coach_id !== studentProfile.id ? 0 : 1;
          const bCoach = b.coach_id !== studentProfile.id ? 0 : 1;
          if (aCoach !== bCoach) return aCoach - bCoach;
          return (b.created_at || "").localeCompare(a.created_at || "");
        }),
    [workouts, studentProfile.id]
  );

  const isWorkoutInRangeToday = (w: (typeof activeWorkouts)[number]) => {
    if (w.start_date && todayIso < w.start_date) return false;
    if (w.end_date && todayIso > w.end_date) return false;
    return true;
  };

  const { activeWorkout, todayDay, todayDayIdx, isScheduledForToday } =
    useMemo(() => {
      // 1. Find a routine that specifically has a day scheduled for today's weekday
      for (const w of activeWorkouts) {
        if (!isWorkoutInRangeToday(w)) continue;
        const idx = w.days.findIndex((d) =>
          d.assigned_weekdays?.includes(todayWeekday)
        );
        if (idx >= 0) {
          return {
            activeWorkout: w,
            todayDay: w.days[idx],
            todayDayIdx: idx,
            isScheduledForToday: true,
          };
        }
      }
      // 2. Otherwise show primary active routine's Day 1 clearly marked as optional / rest day
      const fallback = activeWorkouts[0] || null;
      return {
        activeWorkout: fallback,
        todayDay: fallback?.days[0] || null,
        todayDayIdx: 0,
        isScheduledForToday: false,
      };
    }, [activeWorkouts, todayWeekday, todayIso]);

  const isPersonalToday =
    Boolean(activeWorkout) && activeWorkout?.coach_id === studentProfile.id;

  const workoutCompletedCount = todayDay
    ? todayDay.exercises.filter((e) => completedExercises[e.id]).length
    : 0;
  const workoutTotal = todayDay?.exercises.length || 0;
  const workoutPct =
    workoutTotal > 0
      ? Math.round((workoutCompletedCount / workoutTotal) * 100)
      : 0;
  const sessionLoggedToday = Boolean(
    todayDay &&
      workoutLogs.some(
        (l) =>
          l.student_id === studentProfile.id &&
          l.workout_day_id === todayDay.id &&
          l.completed_date === todayIso
      )
  );

  // Today's Nutrition
  const activeDiet = nutritionPlans.find(
    (n) => n.student_id === studentProfile.id && n.is_active
  );
  const completedMealsList = activeDiet
    ? activeDiet.meals.filter((m) => completedMeals[m.id])
    : [];
  const consumedCalories = completedMealsList.reduce(
    (sum, m) => sum + (m.calories || 0),
    0
  );
  const consumedProtein = completedMealsList.reduce(
    (sum, m) => sum + (m.protein_g || 0),
    0
  );
  const targetWaterGlasses = Math.max(
    1,
    Math.round((activeDiet?.water_liters || 2.5) * 4)
  );

  const nextAppointment = useMemo(
    () =>
      appointments
        .filter(
          (a) => a.student_id === studentProfile.id && a.status === "scheduled"
        )
        .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))[0],
    [appointments, studentProfile.id]
  );

  const latestAssessment = useMemo(
    () =>
      assessments
        .filter((a) => a.student_id === studentProfile.id)
        .sort((a, b) => b.assessment_date.localeCompare(a.assessment_date))[0],
    [assessments, studentProfile.id]
  );

  const handleCompleteWorkout = async () => {
    if (!todayDay || !activeWorkout || savingWorkout) return;
    setSavingWorkout(true);
    setSaveError(null);
    try {
      const totalSets = todayDay.exercises.reduce(
        (sum, ex) => sum + (completedSetsByExercise[ex.id]?.length || 0),
        0
      );
      const res = await logWorkoutCompleted({
        student_id: studentProfile.id,
        workout_id: activeWorkout.id,
        workout_title: activeWorkout.title,
        workout_day_id: todayDay.id,
        workout_day_title: todayDay.title,
        completed_date: todayIso,
        exercises_completed:
          workoutCompletedCount > 0 ? workoutCompletedCount : workoutTotal,
        total_exercises: workoutTotal,
        completed_sets_total: totalSets,
      });
      if (!res.ok) {
        setSaveError(res.error || "No se pudo guardar la sesión.");
        return;
      }
      showToast(
        res.coachNotified
          ? "¡Sesión concluida! Guardada en tu calendario y notificada a tu Coach."
          : "¡Sesión concluida y guardada en tu calendario!"
      );
    } finally {
      setSavingWorkout(false);
    }
  };

  const handleQuickWeightSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(quickWeight);
    if (!val || val < 25 || val > 300) return;
    addAssessment(
      {
        student_id: studentProfile.id,
        coach_id: coachProfile.id,
        assessment_date: todayIso,
        weight_kg: val,
        height_cm: latestAssessment?.height_cm,
        body_fat_percentage: latestAssessment?.body_fat_percentage,
        muscle_mass_kg: latestAssessment?.muscle_mass_kg,
        waist_cm: latestAssessment?.waist_cm,
        abdomen_cm: latestAssessment?.abdomen_cm,
        goal_tag: "Registro Rápido",
        coach_analysis_notes: "Peso registrado rápidamente desde Inicio.",
        progress_photos: [],
      },
      false
    );
    setQuickWeight("");
    setShowWeightForm(false);
    showToast(`Peso actualizado a ${val} kg.`);
  };

  const firstName = studentProfile.full_name?.split(" ")[0] || "Atleta";

  return (
    <div className="space-y-6">
      <PendingCoachInvitesBanner />

      {/* Dynamic Cover + Motivational Quote Header */}
      <DynamicBannerHeader
        role="student"
        eyebrow="Resumen de hoy"
        title={`Hola, ${firstName}`}
        actions={
          <>
            <button
              type="button"
              onClick={() => setShowWeightForm((v) => !v)}
              className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/10 bg-[#060607] px-4 text-xs font-medium text-zinc-200 transition hover:border-white/25 hover:text-white"
            >
              <Scale className="h-3.5 w-3.5 text-emerald-400" />
              <span className="tabular-nums">
                {latestAssessment ? `${latestAssessment.weight_kg} kg` : "Registrar peso"}
              </span>
            </button>
            {relation && (
              <Link
                href="/student/subscription"
                className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 text-xs font-medium text-emerald-300"
              >
                <span>{relation.subscription_plan_name}</span>
                {daysLeft > 0 && (
                  <span className="tabular-nums text-zinc-400">· {daysLeft}d</span>
                )}
              </Link>
            )}
          </>
        }
      />

      {/* Toast / Error */}
      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {toast}
        </div>
      )}
      {saveError && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          {saveError}
        </div>
      )}

      {/* Quick Inline Weight Log */}
      {showWeightForm && (
        <form
          onSubmit={handleQuickWeightSubmit}
          className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#0e0f12] p-4 sm:flex-row sm:items-end"
        >
          <div className="flex-1">
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Registrar peso de hoy (kg)
            </label>
            <input
              type="number"
              step="0.1"
              min="25"
              max="300"
              required
              value={quickWeight}
              onChange={(e) => setQuickWeight(e.target.value)}
              placeholder={
                latestAssessment ? String(latestAssessment.weight_kg) : "65.0"
              }
              className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#060607] px-3.5 text-white outline-none focus:border-emerald-500/60"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="h-11 flex-1 rounded-lg bg-emerald-500 px-5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 sm:flex-none"
            >
              Guardar
            </button>
            <button
              type="button"
              onClick={() => setShowWeightForm(false)}
              className="h-11 rounded-lg border border-white/10 px-4 text-xs font-medium text-zinc-400 hover:text-white"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* Next Appointment Strip */}
      {nextAppointment && (
        <Link
          href="/student/appointments"
          className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-4 transition hover:border-white/20"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-emerald-400">
              <CalendarCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                Próxima cita
              </p>
              <p className="truncate text-sm font-medium text-white">
                {nextAppointment.title}
              </p>
              <p className="truncate text-xs text-zinc-400">
                {new Date(nextAppointment.scheduled_at).toLocaleString("es-MX", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}{" "}
                · {nextAppointment.location_or_link}
              </p>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-400" />
        </Link>
      )}

      {/* SECTION 1: MI ENTRENAMIENTO DE HOY */}
      <section className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#0e0f12] p-5 sm:p-6">
        <Link
          href={
            activeWorkout
              ? `/student/workouts?source=${isPersonalToday ? "personal" : "coach"}&workoutId=${activeWorkout.id}&day=${todayDayIdx}`
              : "/student/workouts"
          }
          className="group -m-2 flex items-center justify-between gap-3 rounded-xl p-2 transition hover:bg-white/[0.03] active:bg-white/[0.05]"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-emerald-400">
              <Dumbbell className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="text-base font-semibold tracking-tight text-white transition group-hover:text-emerald-300">
                  Mi Entrenamiento de Hoy
                </h2>
                {activeWorkout && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      isPersonalToday
                        ? "border border-cyan-500/30 bg-cyan-500/10 text-cyan-300"
                        : "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    }`}
                  >
                    {isPersonalToday ? (
                      <>
                        <Sparkles className="h-2.5 w-2.5" />
                        Mi Rutina
                      </>
                    ) : (
                      <>
                        <UserCheck className="h-2.5 w-2.5" />
                        Del Coach
                      </>
                    )}
                  </span>
                )}
                {activeWorkout && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      isScheduledForToday
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-white/[0.06] text-zinc-400"
                    }`}
                  >
                    {isScheduledForToday ? "Toca hoy" : "Descanso programado"}
                  </span>
                )}
              </div>
              <p className="truncate text-xs text-zinc-400">
                {todayDay && activeWorkout
                  ? `${activeWorkout.title} · ${todayDay.title}`
                  : "Sin rutina asignada"}
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-zinc-400 transition group-hover:text-white">
            Ver rutina
            <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
        </Link>

        {/* Minimalist Sport Rest Timer */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#060607] px-4 py-3">
          <div className="flex items-center gap-3">
            <Timer className="h-4 w-4 text-zinc-500" />
            <span className="font-mono text-xl font-semibold tabular-nums text-white">
              {formatTime(secondsLeft)}
            </span>
            <div className="flex gap-1">
              {[60, 90, 120].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => startTimer(sec)}
                  className={`h-8 rounded-lg px-2.5 text-[11px] font-medium transition ${
                    timerPreset === sec && timerRunning
                      ? "bg-emerald-500 text-zinc-950 font-semibold"
                      : "border border-white/10 text-zinc-400 hover:border-emerald-500/40 hover:text-white"
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              aria-label={timerRunning ? "Pausar temporizador" : "Iniciar temporizador"}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500 text-zinc-950 transition hover:bg-emerald-400"
            >
              {timerRunning ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setSecondsLeft(timerPreset);
              }}
              aria-label="Reiniciar temporizador"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-zinc-400 transition hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {todayDay ? (
          <>
            <div>
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="text-zinc-400">
                  Progreso · {workoutCompletedCount}/{workoutTotal} ejercicios
                </span>
                <span className="font-semibold tabular-nums text-emerald-400">
                  {workoutPct}%
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                  style={{ width: `${workoutPct}%` }}
                />
              </div>
            </div>

            <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
              {todayDay.exercises.map((ex) => {
                const done = Boolean(completedExercises[ex.id]);
                const loadValue = exerciseLoads[ex.id] || "";
                return (
                  <div
                    key={ex.id}
                    className="flex flex-col gap-2.5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        toggleExerciseComplete(ex.id, {
                          workoutDayId: todayDay.id,
                          exerciseName: ex.name,
                          dateIso: todayIso,
                        })
                      }
                      className="flex min-h-[44px] flex-1 items-center gap-3 text-left"
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition ${
                          done
                            ? "border-emerald-400 bg-emerald-400 text-zinc-950"
                            : "border-white/20 bg-transparent text-transparent"
                        }`}
                      >
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium ${
                            done ? "text-zinc-500 line-through" : "text-white"
                          }`}
                        >
                          {ex.name}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {ex.sets} × {ex.reps} · {ex.rest_seconds}s descanso
                          {ex.target_weight_or_rpe
                            ? ` · ${ex.target_weight_or_rpe}`
                            : ""}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 pl-9 sm:pl-0">
                      <input
                        type="text"
                        value={loadValue}
                        onChange={(e) =>
                          setExerciseLoad(ex.id, e.target.value, {
                            workoutDayId: todayDay.id,
                            exerciseName: ex.name,
                            dateIso: todayIso,
                          })
                        }
                        placeholder="Carga (kg)"
                        aria-label={`Carga usada en ${ex.name}`}
                        className="min-h-[38px] w-28 rounded-xl border border-white/10 bg-[#060607] px-3 text-xs text-white outline-none focus:border-emerald-500/60"
                      />
                      <button
                        type="button"
                        onClick={() => startTimer(ex.rest_seconds || 90)}
                        className="h-[38px] shrink-0 rounded-xl border border-white/10 px-3 text-[11px] font-medium text-zinc-300 transition hover:border-white/25 hover:text-white"
                      >
                        {ex.rest_seconds || 90}s
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              disabled={savingWorkout}
              onClick={handleCompleteWorkout}
              className={`inline-flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold transition disabled:opacity-60 ${
                sessionLoggedToday
                  ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "bg-white text-zinc-950 hover:bg-zinc-200"
              }`}
            >
              {savingWorkout ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trophy className="h-4 w-4" />
              )}
              {savingWorkout
                ? "Guardando y sincronizando..."
                : sessionLoggedToday
                ? "Entrenamiento de hoy concluido (Actualizar)"
                : relation && !isPersonalToday
                ? "Concluir sesión y notificar al Coach"
                : "Concluir y guardar sesión de hoy"}
            </button>
          </>
        ) : (
          <div className="space-y-3 py-8 text-center text-xs text-zinc-400">
            <p>
              {relation
                ? "Tu Coach aún no asigna tu rutina activa."
                : "Estás entrenando en modo independiente sin rutina activa."}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Link
                href="/student/workouts"
                className="inline-flex h-9 items-center rounded-xl bg-[#00FF90] px-3.5 text-xs font-extrabold text-zinc-950 transition hover:bg-[#48b73d]"
              >
                Armar mi plan visual
              </Link>
              <Link
                href="/student/coaches"
                className="inline-flex h-9 items-center rounded-xl border border-white/15 bg-white/[0.04] px-3.5 text-xs font-semibold text-white transition hover:border-white/30"
              >
                Buscar Coach
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* SECTION 2: MIS COMIDAS DE HOY */}
      <section className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#0e0f12] p-5 sm:p-6">
        <Link
          href="/student/diet"
          className="group -m-2 flex items-center justify-between gap-3 rounded-xl p-2 transition hover:bg-white/[0.03] active:bg-white/[0.05]"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-emerald-400">
              <Utensils className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold tracking-tight text-white transition group-hover:text-emerald-300">
                Mis Comidas de Hoy
              </h2>
              <p className="truncate text-xs text-zinc-400">
                {activeDiet ? activeDiet.title : "Sin plan nutricional activo"}
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-zinc-400 transition group-hover:text-white">
            Ver dieta
            <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
        </Link>

        {activeDiet ? (
          <>
            {/* Clean Macros & Hydration Strip */}
            <div className="grid grid-cols-3 divide-x divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.08] bg-[#060607]">
              <div className="p-3.5">
                <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                  Calorías
                </p>
                <p className="mt-1 text-base font-semibold tabular-nums text-white">
                  {consumedCalories}
                  <span className="text-xs font-normal text-zinc-500">
                    /{activeDiet.daily_calories}
                  </span>
                </p>
              </div>
              <div className="p-3.5">
                <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                  Proteína
                </p>
                <p className="mt-1 text-base font-semibold tabular-nums text-emerald-400">
                  {consumedProtein}g
                  <span className="text-xs font-normal text-zinc-500">
                    /{activeDiet.protein_g}g
                  </span>
                </p>
              </div>
              <div className="flex items-center justify-between p-3.5">
                <div>
                  <p className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                    <Droplets className="h-3 w-3 text-emerald-400" />
                    Agua
                  </p>
                  <p className="mt-1 text-base font-semibold tabular-nums text-white">
                    {waterGlasses}/{targetWaterGlasses}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={incrementWater}
                  aria-label="Sumar un vaso de agua"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-white transition hover:bg-white hover:text-zinc-950"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
              {activeDiet.meals.map((meal) => {
                const done = Boolean(completedMeals[meal.id]);
                return (
                  <button
                    key={meal.id}
                    type="button"
                    onClick={() => toggleMealComplete(meal.id)}
                    className="flex min-h-[56px] w-full items-center justify-between gap-3 py-3.5 text-left transition"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition ${
                          done
                            ? "border-emerald-400 bg-emerald-400 text-zinc-950"
                            : "border-white/20 bg-transparent text-transparent"
                        }`}
                      >
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium ${
                            done ? "text-zinc-500 line-through" : "text-white"
                          }`}
                        >
                          {meal.meal_time}
                          {meal.suggested_hour && (
                            <span className="ml-1.5 text-xs font-normal text-zinc-500">
                              {meal.suggested_hour}
                            </span>
                          )}
                        </p>
                        <p className="truncate text-xs text-zinc-500">
                          {meal.foods_description}
                        </p>
                      </div>
                    </div>
                    {meal.calories && (
                      <span className="shrink-0 text-xs font-medium tabular-nums text-zinc-400">
                        {meal.calories} kcal
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div className="py-8 text-center text-xs text-zinc-500">
            Tu Coach publicará tu plan nutricional personalizado muy pronto.
          </div>
        )}
      </section>
    </div>
  );
}
