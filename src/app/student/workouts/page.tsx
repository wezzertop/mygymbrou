"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  FileDown,
  Link2,
  Lock,
  MessageCircle,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Trophy,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { NonIntrusiveAdBanner } from "@/components/NonIntrusiveAdBanner";
import { ExerciseVisualDemo } from "@/components/ExerciseVisualDemo";
import { StudentPersonalPlanBuilderModal } from "@/components/StudentPersonalPlanBuilderModal";
import { loadLiveExerciseCatalog } from "@/lib/live-exercise-catalog";
import { ExerciseLibraryItem } from "@/types/database";
import {
  buildFriendlyShareSummary,
  buildPublicRoutineUrl,
  buildWhatsAppShareUrl,
  exportStudentPdf,
} from "@/lib/pdf-export";

function StudentWorkoutsContent() {
  const searchParams = useSearchParams();
  const initialDay = Number(searchParams.get("day") || "0");

  const {
    coachProfile,
    studentProfile,
    students,
    subscriptionPlans,
    workouts,
    nutritionPlans,
    assessments,
    appointments,
    exerciseLibrary,
    workoutLogs,
    completedExercises,
    exerciseLoads,
    toggleExerciseComplete,
    setExerciseLoad,
    logWorkoutCompleted,
    addWorkoutPlan,
  } = useApp();

  const [exportingPdf, setExportingPdf] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [planBuilderOpen, setPlanBuilderOpen] = useState(false);
  const [liveCatalog, setLiveCatalog] = useState<ExerciseLibraryItem[]>([]);
  const [planSource, setPlanSource] = useState<"coach" | "personal">("coach");

  useEffect(() => {
    let active = true;
    loadLiveExerciseCatalog().then((list) => {
      if (active && list.length > 0) setLiveCatalog(list);
    });
    return () => {
      active = false;
    };
  }, []);

  const mergedLibrary =
    liveCatalog.length > 0 ? [...exerciseLibrary, ...liveCatalog] : exerciseLibrary;

  const relation = students.find(
    (s) => s.student_id === studentProfile.id && s.invite_status === "active"
  ) || students.find((s) => s.student_id === studentProfile.id);
  const activePlan = subscriptionPlans.find((p) => p.id === relation?.plan_id);

  const coachAssignedWorkout = workouts.find(
    (w) =>
      w.student_id === studentProfile.id &&
      w.is_active &&
      w.coach_id !== studentProfile.id
  );
  const personalWorkout = workouts.find(
    (w) =>
      w.student_id === studentProfile.id &&
      w.is_active &&
      w.coach_id === studentProfile.id
  );

  const activeWorkout =
    planSource === "personal" && personalWorkout
      ? personalWorkout
      : coachAssignedWorkout || personalWorkout;

  const [selectedDayIdx, setSelectedDayIdx] = useState(
    isNaN(initialDay) ? 0 : initialDay
  );
  const [openInstructions, setOpenInstructions] = useState<
    Record<string, boolean>
  >({});
  const [completedToast, setCompletedToast] = useState(false);

  // Per-set daily tracker (persisted in localStorage by date)
  const nowLocalInit = new Date();
  const todayIsoInit = `${nowLocalInit.getFullYear()}-${String(
    nowLocalInit.getMonth() + 1
  ).padStart(2, "0")}-${String(nowLocalInit.getDate()).padStart(2, "0")}`;
  const setsStorageKey = `migymbrou_sets_${studentProfile.id}_${todayIsoInit}`;
  const [completedSetsMap, setCompletedSetsMap] = useState<
    Record<string, number[]>
  >({});

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(setsStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          setCompletedSetsMap(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [setsStorageKey]);

  const toggleSetPill = (exId: string, setNum: number, totalSets: number) => {
    setCompletedSetsMap((prev) => {
      const current = prev[exId] || [];
      const next = current.includes(setNum)
        ? current.filter((n) => n !== setNum)
        : [...current, setNum].sort((a, b) => a - b);
      const updated = { ...prev, [exId]: next };
      try {
        window.localStorage.setItem(setsStorageKey, JSON.stringify(updated));
      } catch {
        // ignore
      }
      // Si completó todas las series y no estaba marcado el ejercicio, marcarlo automáticamente
      if (next.length >= totalSets && !completedExercises[exId]) {
        toggleExerciseComplete(exId);
      }
      return updated;
    });
  };

  // Integrated Rest Timer
  const [selectedPreset, setSelectedPreset] = useState(90);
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

  // Smart Access Control: if coach assigned a plan without workouts (e.g. Plan Básico)
  if (activePlan && !activePlan.includes_workouts) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-7 text-center shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <Lock className="h-7 w-7" />
          </div>
          <span className="mt-4 inline-block rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-bold text-amber-300">
            Tu plan actual: {activePlan.name} (Solo Nutrición)
          </span>
          <h1 className="mt-3 text-2xl font-extrabold text-white">
            Desbloquea Rutinas Guiadas con Videos y Animaciones
          </h1>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-zinc-300">
            El módulo de Rutinas Visuales, temporizador de descanso y registro de
            cargas pertenece al <strong>Plan Medio, Plan Oro y Plan Premium</strong>{" "}
            de tu coach.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/student/subscription"
              className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-6 py-3 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400"
            >
              Ver Planes y Solicitar Actualización
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const startRest = (sec: number) => {
    setSelectedPreset(sec);
    setSecondsLeft(sec);
    setTimerRunning(true);
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  if (!activeWorkout || !activeWorkout.days || activeWorkout.days.length === 0) {
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <Dumbbell className="h-6 w-6" />
          </div>
          <p className="mt-3 text-base font-bold text-white">
            Aún no tienes una rutina activa
          </p>
          <p className="mx-auto mt-1 max-w-md text-xs text-zinc-400">
            Puedes armar tu propio plan de entrenamiento visual con imágenes reales o esperar a que tu coach publique tu rutina.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setPlanBuilderOpen(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-500 px-5 text-xs font-extrabold text-zinc-950 transition hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4" />
              Armar mi plan visual ahora
            </button>
            {!relation && (
              <Link
                href="/student/coaches"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-4 text-xs font-semibold text-white transition hover:border-white/30"
              >
                Explorar Coaches
              </Link>
            )}
          </div>
        </div>

        <StudentPersonalPlanBuilderModal
          open={planBuilderOpen}
          onClose={() => setPlanBuilderOpen(false)}
          studentId={studentProfile.id}
          gender={studentProfile.gender || "female"}
          fallbackLibrary={mergedLibrary}
          onSavePlan={(plan) => {
            addWorkoutPlan(plan);
            setPlanSource("personal");
            setSelectedDayIdx(0);
          }}
        />
      </div>
    );
  }

  const currentDay =
    activeWorkout.days[selectedDayIdx] || activeWorkout.days[0];
  const completedCount = currentDay.exercises.filter(
    (e) => completedExercises[e.id]
  ).length;
  const progressPct = Math.round(
    (completedCount / Math.max(currentDay.exercises.length, 1)) * 100
  );

  const nowLocal = new Date();
  const todayIso = `${nowLocal.getFullYear()}-${String(
    nowLocal.getMonth() + 1
  ).padStart(2, "0")}-${String(nowLocal.getDate()).padStart(2, "0")}`;
  const alreadyLoggedToday = workoutLogs.some(
    (l) =>
      l.student_id === studentProfile.id &&
      l.workout_day_id === currentDay.id &&
      l.completed_date === todayIso
  );

  const handleFinishSession = () => {
    logWorkoutCompleted({
      student_id: studentProfile.id,
      workout_day_id: currentDay.id,
      workout_day_title: currentDay.title,
      completed_date: todayIso,
      exercises_completed: Math.max(completedCount, currentDay.exercises.length),
      total_exercises: currentDay.exercises.length,
    });
    setCompletedToast(true);
    setTimeout(() => setCompletedToast(false), 3500);
  };

  const buildStudentPdfPayload = () => {
    const fallbackRelation = relation || {
      id: studentProfile.id,
      coach_id: coachProfile.id,
      student_id: studentProfile.id,
      plan_id: null,
      gender: studentProfile.gender,
      invited_name: studentProfile.full_name,
      invited_email: studentProfile.email,
      invited_phone: studentProfile.phone,
      invite_token: "",
      invite_status: "active" as const,
      subscription_status: "active" as const,
      subscription_plan_name: activePlan?.name || "Plan Activo",
      subscription_price: activePlan?.price || 0,
      subscription_started_at: new Date().toISOString().slice(0, 10),
      expires_at: new Date().toISOString().slice(0, 10),
      next_billing_date: new Date().toISOString().slice(0, 10),
      fitness_goal: studentProfile.fitness_goal,
      created_at: studentProfile.created_at,
    };
    const activeDiet = nutritionPlans.find(
      (n) => n.student_id === studentProfile.id && n.is_active
    );
    const myAssessments = assessments.filter(
      (a) => a.student_id === studentProfile.id
    );
    const myAppointments = appointments.filter(
      (a) => a.student_id === studentProfile.id
    );
    return {
      section: "workout" as const,
      coach: coachProfile,
      student: fallbackRelation,
      workout: activeWorkout,
      diet: activeDiet,
      assessments: myAssessments,
      appointments: myAppointments,
      exerciseLibrary: mergedLibrary,
    };
  };

  const handleDownloadWorkoutPdf = async () => {
    setExportingPdf(true);
    try {
      await exportStudentPdf(buildStudentPdfPayload());
    } finally {
      setExportingPdf(false);
    }
  };

  const handleShareWorkoutWhatsApp = () => {
    const payload = buildStudentPdfPayload();
    const summary = buildFriendlyShareSummary(payload);
    window.open(
      buildWhatsAppShareUrl(summary),
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
            {activeWorkout.coach_id === studentProfile.id
              ? "Mi Plan Personal Visual"
              : "Rutina Guiada con Animación Visual"}
          </span>
          <h1 className="text-2xl font-extrabold text-white">
            {activeWorkout.title}
          </h1>
          {activeWorkout.description && (
            <p className="mt-1 text-xs text-zinc-400">
              {activeWorkout.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPlanBuilderOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0e0f12] px-3.5 py-2 text-xs font-bold text-white transition hover:border-emerald-500/40 hover:text-emerald-300"
          >
            <Plus className="h-3.5 w-3.5 text-emerald-400" />
            Armar mi plan
          </button>
          <button
            type="button"
            disabled={exportingPdf}
            onClick={handleDownloadWorkoutPdf}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-zinc-950 transition hover:bg-zinc-200 disabled:opacity-60"
          >
            <FileDown className="h-3.5 w-3.5" />
            {exportingPdf
              ? "Generando PDF..."
              : "PDF con Imágenes"}
          </button>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(
                buildPublicRoutineUrl(activeWorkout.id)
              );
              setCopiedLink(true);
              setTimeout(() => setCopiedLink(false), 2500);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0e0f12] px-3.5 py-2 text-xs font-bold text-zinc-200 transition hover:border-emerald-500/40 hover:text-emerald-300"
          >
            <Link2 className="h-3.5 w-3.5 text-emerald-400" />
            {copiedLink ? "¡Link copiado!" : "Link público"}
          </button>
          <button
            type="button"
            onClick={handleShareWorkoutWhatsApp}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp
          </button>
        </div>
      </div>

      {/* Selector entre Rutina del Coach y Plan Personal si ambos existen */}
      {coachAssignedWorkout && personalWorkout && (
        <div className="inline-flex rounded-xl border border-white/10 bg-[#0e0f12] p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setPlanSource("coach");
              setSelectedDayIdx(0);
            }}
            className={`rounded-lg px-3 py-1.5 transition ${
              activeWorkout.id === coachAssignedWorkout.id
                ? "bg-emerald-500 text-zinc-950"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Rutina de mi Coach
          </button>
          <button
            type="button"
            onClick={() => {
              setPlanSource("personal");
              setSelectedDayIdx(0);
            }}
            className={`rounded-lg px-3 py-1.5 transition ${
              activeWorkout.id === personalWorkout.id
                ? "bg-emerald-500 text-zinc-950"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Mi Plan Personal
          </button>
        </div>
      )}

      {/* Day Selector */}
      <div className="no-scrollbar flex max-w-full gap-2 overflow-x-auto pb-1">
        {activeWorkout.days.map((day, idx) => (
          <button
            key={day.id}
            type="button"
            onClick={() => setSelectedDayIdx(idx)}
            className={`shrink-0 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              idx === selectedDayIdx
                ? "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                : "border border-white/[0.08] bg-[#0e0f12] text-zinc-300 hover:border-white/20"
            }`}
          >
            Día {day.day_number} · {day.focus_area || "Entreno"}
          </button>
        ))}
      </div>

      {/* Integrated Rest Timer Bar */}
      <div className="sticky top-14 z-20 rounded-xl border border-white/[0.08] bg-[#060607]/95 p-3.5 shadow-xl backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
              <Timer className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Temporizador de Descanso
              </p>
              <p
                className={`flex items-center gap-2 font-mono text-2xl font-black ${
                  secondsLeft === 0 ? "text-emerald-400" : "text-white"
                }`}
              >
                {formatTime(secondsLeft)}
                {secondsLeft === 0 && (
                  <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 font-sans text-[10px] font-bold text-emerald-300">
                    ¡Siguiente serie!
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {[60, 90, 120].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => startRest(preset)}
                className={`min-h-[36px] rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition active:scale-95 ${
                  selectedPreset === preset
                    ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                    : "border-white/15 bg-[#0e0f12] text-zinc-200 hover:border-emerald-500/50"
                }`}
              >
                {preset}s
              </button>
            ))}
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              aria-label={timerRunning ? "Pausar temporizador" : "Iniciar temporizador"}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500 text-zinc-950 transition hover:bg-emerald-400 active:scale-95"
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
                setSecondsLeft(selectedPreset);
              }}
              aria-label="Reiniciar temporizador"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#0e0f12] text-zinc-300 transition hover:border-slate-500 hover:text-white active:scale-95"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Day Header & Progress */}
      <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">
              {currentDay.title}
            </h2>
            <p className="text-xs text-zinc-400">
              Duración estimada: {currentDay.estimated_minutes || 55} min
            </p>
          </div>
          <span className="text-sm font-black text-emerald-400">
            {completedCount}/{currentDay.exercises.length} ({progressPct}%)
          </span>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className="h-full rounded-full bg-white hover:bg-zinc-200 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {completedToast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-4 text-xs font-bold text-emerald-300">
          <Trophy className="h-5 w-5 shrink-0" />
          ¡Rutina guardada en tu calendario y sincronizada con tu Coach!
        </div>
      )}

      {/* Exercises List with Direct Visual Animation & Expandable Instructions */}
      <div className="space-y-4">
        {currentDay.exercises.map((ex, index) => {
          const done = Boolean(completedExercises[ex.id]);
          const showInstr = Boolean(openInstructions[ex.id]);
          const completedSets = completedSetsMap[ex.id] || [];
          const totalSetsCount = Math.max(1, Math.min(12, Number(ex.sets) || 3));
          const libMatch = mergedLibrary.find(
            (item) =>
              (ex.exercise_library_id && item.id === ex.exercise_library_id) ||
              item.name.toLowerCase() === ex.name.toLowerCase()
          );
          const resolvedFrames = ex.frames || libMatch?.frames;
          const resolvedMediaUrl = ex.media_url || libMatch?.media_url;
          const resolvedMediaType =
            resolvedFrames
              ? "sequence"
              : ex.media_type || libMatch?.media_type || "sequence";
          const resolvedPrimaryMuscles =
            ex.primary_muscles && ex.primary_muscles.length > 0
              ? ex.primary_muscles
              : libMatch?.primary_muscles;
          const resolvedSecondaryMuscles =
            ex.secondary_muscles && ex.secondary_muscles.length > 0
              ? ex.secondary_muscles
              : libMatch?.secondary_muscles;
          const resolvedInstructions =
            ex.instructions || libMatch?.instructions;
          const resolvedEquipment = libMatch?.equipment;

          return (
            <div
              key={ex.id}
              className={`overflow-hidden rounded-xl border p-4 transition ${
                done
                  ? "border-emerald-500/40 bg-emerald-950/20"
                  : "border-white/[0.08] bg-[#0e0f12]/75"
              }`}
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                {/* Visual Looping Anatomical Sequence */}
                <div className="min-w-0 sm:col-span-5">
                  <ExerciseVisualDemo
                    name={ex.name}
                    gender={studentProfile.gender || "female"}
                    frames={resolvedFrames}
                    frameIntervalMs={ex.frame_interval_ms || libMatch?.frame_interval_ms}
                    mediaUrl={resolvedMediaUrl}
                    mediaType={resolvedMediaType}
                    primaryMuscles={resolvedPrimaryMuscles}
                    secondaryMuscles={resolvedSecondaryMuscles}
                    instructions={resolvedInstructions}
                  />
                </div>

                {/* Details + Large Tactile Checkbox */}
                <div className="flex min-w-0 flex-col justify-between space-y-3 sm:col-span-7">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                          Ejercicio {index + 1} · {ex.muscle_group}
                        </span>
                        {resolvedEquipment && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-zinc-300">
                            <Dumbbell className="h-2.5 w-2.5 text-zinc-400" />
                            {resolvedEquipment}
                          </span>
                        )}
                      </div>
                      <h3
                        className={`mt-1 text-base font-bold ${
                          done ? "text-zinc-400 line-through" : "text-white"
                        }`}
                      >
                        {ex.name}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleExerciseComplete(ex.id)}
                      aria-label={`Marcar ${ex.name} completado`}
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 transition active:scale-95 ${
                        done
                          ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                          : "border-slate-600 bg-[#060607] text-transparent hover:border-cyan-400"
                      }`}
                    >
                      <Check className="h-6 w-6 stroke-[3]" />
                    </button>
                  </div>

                  {/* Sets / Reps / Rest */}
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="rounded-lg bg-white/[0.06] px-2.5 py-1 font-bold text-white">
                      {ex.sets} series × {ex.reps}
                    </span>
                    {ex.target_weight_or_rpe && (
                      <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-300">
                        {ex.target_weight_or_rpe}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => startRest(ex.rest_seconds)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#060607] px-2.5 py-1 font-semibold text-emerald-300 hover:border-emerald-500"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      Descanso {ex.rest_seconds}s
                    </button>
                  </div>

                  {/* Seguimiento interactivo del día: Series completadas + Peso usado */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#060607] p-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        Series:
                      </span>
                      {Array.from({ length: totalSetsCount }, (_, sIdx) => {
                        const setNum = sIdx + 1;
                        const setDone = completedSets.includes(setNum);
                        return (
                          <button
                            key={setNum}
                            type="button"
                            onClick={() =>
                              toggleSetPill(ex.id, setNum, totalSetsCount)
                            }
                            className={`flex h-7 min-w-7 items-center justify-center rounded-md px-1.5 text-[11px] font-bold transition active:scale-95 ${
                              setDone
                                ? "bg-emerald-500 text-zinc-950"
                                : "border border-white/10 bg-[#0e0f12] text-zinc-400 hover:border-emerald-500/40 hover:text-white"
                            }`}
                          >
                            S{setNum}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <label
                        htmlFor={`load-${ex.id}`}
                        className="text-[10px] font-semibold text-zinc-400"
                      >
                        Peso:
                      </label>
                      <input
                        id={`load-${ex.id}`}
                        type="text"
                        value={exerciseLoads[ex.id] || ""}
                        onChange={(e) => setExerciseLoad(ex.id, e.target.value)}
                        placeholder="Ej. 40 kg"
                        className="w-24 rounded-lg border border-white/10 bg-[#0e0f12] px-2 py-1 text-xs font-semibold text-white placeholder:text-zinc-500 outline-none focus:border-emerald-500/60"
                      />
                    </div>
                  </div>

                  {ex.coach_notes && (
                    <p className="rounded-xl bg-[#060607] p-2.5 text-xs text-zinc-300">
                      <span className="font-semibold text-emerald-400">
                        Nota del Coach:{" "}
                      </span>
                      {ex.coach_notes}
                    </p>
                  )}

                  {/* Expandable Technical Instructions */}
                  {resolvedInstructions && (
                    <div>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenInstructions((prev) => ({
                            ...prev,
                            [ex.id]: !prev[ex.id],
                          }))
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
                      >
                        {showInstr
                          ? "Ocultar técnica paso a paso"
                          : "Ver técnica paso a paso"}
                        {showInstr ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                      {showInstr && (
                        <p className="mt-2 rounded-xl border border-white/[0.08] bg-[#060607] p-3 text-xs leading-relaxed text-zinc-300">
                          {resolvedInstructions}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Complete Workout Button -> Saves to workout_logs & Calendar */}
      <button
        type="button"
        onClick={handleFinishSession}
        className={`flex w-full items-center justify-center gap-2 rounded-xl py-4 text-sm font-extrabold shadow-xl transition active:scale-[0.99] ${
          alreadyLoggedToday
            ? "border border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
            : "bg-white hover:bg-zinc-200 text-zinc-950 shadow-emerald-500/25 "
        }`}
      >
        <CheckCircle2 className="h-5 w-5" />
        {alreadyLoggedToday
          ? "Rutina Completada Hoy (Sincronizada en Calendario)"
          : "Marcar Rutina Completada Hoy"}
      </button>

      {/* Discreet Post-Workout Ad Banner */}
      <NonIntrusiveAdBanner slot="post_workout" />

      <StudentPersonalPlanBuilderModal
        open={planBuilderOpen}
        onClose={() => setPlanBuilderOpen(false)}
        studentId={studentProfile.id}
        gender={studentProfile.gender || "female"}
        fallbackLibrary={mergedLibrary}
        onSavePlan={(plan) => {
          addWorkoutPlan(plan);
          setPlanSource("personal");
          setSelectedDayIdx(0);
        }}
      />
    </div>
  );
}

export default function StudentWorkoutsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-10 text-center text-sm text-zinc-400">
          Cargando rutina visual...
        </div>
      }
    >
      <StudentWorkoutsContent />
    </Suspense>
  );
}
