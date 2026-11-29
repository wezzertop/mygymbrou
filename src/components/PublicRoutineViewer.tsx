"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  FileDown,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from "lucide-react";
import { ExerciseVisualDemo } from "@/components/ExerciseVisualDemo";
import { loadLiveExerciseCatalog } from "@/lib/live-exercise-catalog";
import { exportStudentPdf } from "@/lib/pdf-export";
import { DEMO_COACH, DEMO_WORKOUTS } from "@/lib/demo-data";
import type {
  ExerciseLibraryItem,
  Profile,
  WorkoutPlan,
} from "@/types/database";

const WEEKDAY_LABELS: Record<number, string> = {
  0: "Dom",
  1: "Lun",
  2: "Mar",
  3: "Mié",
  4: "Jue",
  5: "Vie",
  6: "Sáb",
};

interface PublicCoachInfo {
  id: string;
  full_name: string;
  brand_name?: string;
  studio_name?: string;
  studio_logo_url?: string;
  studio_primary_color?: string;
  specialty?: string;
  avatar_url?: string;
  saas_plan_tier?: Profile["saas_plan_tier"];
}

export function PublicRoutineViewer({ routineId }: { routineId: string }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [workout, setWorkout] = useState<WorkoutPlan | null>(null);
  const [coach, setCoach] = useState<PublicCoachInfo | null>(null);
  const [liveCatalog, setLiveCatalog] = useState<ExerciseLibraryItem[]>([]);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [openInstr, setOpenInstr] = useState<Record<string, boolean>>({});
  const [exportingPdf, setExportingPdf] = useState(false);

  // Built-in Rest Timer
  const [preset, setPreset] = useState(90);
  const [secondsLeft, setSecondsLeft] = useState(90);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    if (secondsLeft <= 0) {
      setRunning(false);
      return;
    }
    const id = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [running, secondsLeft]);

  useEffect(() => {
    let active = true;
    loadLiveExerciseCatalog().then((list) => {
      if (active && list.length > 0) setLiveCatalog(list);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    fetch(`/api/workouts/public/${encodeURIComponent(routineId)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;

        if (data.mode === "demo") {
          const demoMatch =
            DEMO_WORKOUTS.find((w) => w.id === routineId) || DEMO_WORKOUTS[0];
          if (demoMatch) {
            setWorkout(demoMatch);
            setCoach({
              id: DEMO_COACH.id,
              full_name: DEMO_COACH.full_name,
              brand_name: DEMO_COACH.brand_name,
              specialty: DEMO_COACH.specialty,
              saas_plan_tier: DEMO_COACH.saas_plan_tier,
            });
            return;
          }
        }

        if (!res.ok || !data.workout) {
          setError(data.error || "No encontramos esta rutina.");
          return;
        }

        setWorkout(data.workout);
        setCoach(data.coach);
      })
      .catch(() => {
        if (active) setError("No se pudo cargar la rutina. Revisa tu conexión.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [routineId]);

  const startRest = (sec: number) => {
    setPreset(sec);
    setSecondsLeft(sec);
    setRunning(true);
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const handleDownloadPdf = async () => {
    if (!workout) return;
    setExportingPdf(true);
    try {
      const fakeCoachProfile: Profile = {
        id: coach?.id || workout.coach_id,
        role: "coach",
        full_name: coach?.full_name || "Coach MiGymBrou",
        email: "",
        brand_name: coach?.brand_name || "MiGymBrou",
        studio_name: coach?.studio_name,
        studio_logo_url: coach?.studio_logo_url,
        studio_primary_color: coach?.studio_primary_color,
        specialty: coach?.specialty,
        saas_plan_tier: coach?.saas_plan_tier || "free",
        terms_accepted_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      };
      await exportStudentPdf({
        section: "workout",
        coach: fakeCoachProfile,
        student: {
          id: "public-viewer",
          coach_id: fakeCoachProfile.id,
          student_id: null,
          plan_id: null,
          invited_name: "Atleta",
          invited_email: "",
          invite_token: "",
          invite_status: "active",
          subscription_status: "active",
          subscription_plan_name: coach?.brand_name || "MiGymBrou",
          subscription_price: 0,
          subscription_started_at: new Date().toISOString().slice(0, 10),
          expires_at: new Date().toISOString().slice(0, 10),
          next_billing_date: new Date().toISOString().slice(0, 10),
          fitness_goal: workout.goal || "Entrenamiento",
          created_at: new Date().toISOString(),
        },
        workout,
        assessments: [],
        appointments: [],
        exerciseLibrary: liveCatalog,
      });
    } finally {
      setExportingPdf(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#060607] px-4 text-zinc-400">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-400" />
        <p className="text-sm font-medium">Cargando rutina visual...</p>
      </div>
    );
  }

  if (error || !workout || workout.days.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#060607] px-4 text-center">
        <div className="max-w-md space-y-4 rounded-2xl border border-white/[0.08] bg-[#0e0f12] p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white/[0.06] text-emerald-400">
            <Dumbbell className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-white">
            Rutina no disponible
          </h1>
          <p className="text-xs leading-relaxed text-zinc-400">
            {error || "El enlace de esta rutina expiró o no contiene ejercicios."}
          </p>
          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-center">
            <Link
              href="/auth?role=student"
              className="rounded-full bg-emerald-500 px-5 py-2.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
            >
              Entrar a mi App
            </Link>
            <Link
              href="/"
              className="rounded-full border border-white/15 px-5 py-2.5 text-xs font-semibold text-zinc-300 hover:text-white"
            >
              Ir a MiGymBrou
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const currentDay = workout.days[selectedDayIdx] || workout.days[0];
  const completedCount = currentDay.exercises.filter(
    (e) => checkedIds[e.id]
  ).length;
  const progressPct = Math.round(
    (completedCount / Math.max(currentDay.exercises.length, 1)) * 100
  );
  const brandTitle =
    coach?.studio_name || coach?.brand_name || "MiGymBrou";

  return (
    <div className="min-h-screen bg-[#060607] text-white">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#060607]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-bold text-white"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-zinc-950">
              <Dumbbell className="h-3.5 w-3.5 stroke-[2.25]" />
            </span>
            <span className="truncate">{brandTitle}</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleDownloadPdf}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-bold text-zinc-950 transition hover:bg-zinc-200 disabled:opacity-60"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {exportingPdf ? "Generando..." : "PDF con Fotos"}
              </span>
              <span className="sm:hidden">PDF</span>
            </button>
            <Link
              href="/auth?role=student"
              className="inline-flex h-9 items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25"
            >
              Abrir App
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 py-6 pb-16">
        {/* Routine Header Card */}
        <section className="rounded-2xl border border-white/[0.08] bg-[#0e0f12] p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-bold uppercase tracking-wider text-emerald-400">
              Rutina Visual Pública
            </span>
            <span className="rounded-full border border-white/10 bg-[#060607] px-2.5 py-0.5 font-semibold text-zinc-300">
              Nivel: {workout.level}
            </span>
            {workout.goal && (
              <span className="rounded-full border border-white/10 bg-[#060607] px-2.5 py-0.5 font-semibold text-zinc-300">
                {workout.goal}
              </span>
            )}
          </div>

          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {workout.title}
          </h1>

          <p className="mt-1 text-xs text-zinc-400">
            Preparada por{" "}
            <strong className="text-zinc-200">
              {coach?.full_name || "Tu Coach"}
            </strong>
            {coach?.brand_name ? ` · ${coach.brand_name}` : ""}
          </p>

          {workout.description && (
            <p className="mt-3 rounded-xl border border-white/[0.06] bg-[#060607] p-3 text-xs leading-relaxed text-zinc-300">
              {workout.description}
            </p>
          )}

          {(workout.start_date || workout.end_date) && (
            <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-300">
              <CalendarDays className="h-3.5 w-3.5" />
              Vigencia: {workout.start_date || "Activa"}
              {workout.end_date ? ` al ${workout.end_date}` : ""}
            </p>
          )}
        </section>

        {/* Day Selector */}
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {workout.days.map((day, idx) => (
            <button
              key={day.id}
              type="button"
              onClick={() => setSelectedDayIdx(idx)}
              className={`shrink-0 rounded-xl px-4 py-2 text-xs font-bold transition ${
                idx === selectedDayIdx
                  ? "bg-emerald-500 text-zinc-950"
                  : "border border-white/[0.08] bg-[#0e0f12] text-zinc-300 hover:border-white/25"
              }`}
            >
              Día {day.day_number} · {day.focus_area || day.title}
            </button>
          ))}
        </div>

        {/* Sticky Rest Timer */}
        <div className="sticky top-[57px] z-20 rounded-xl border border-white/[0.08] bg-[#060607]/95 p-3.5 shadow-xl backdrop-blur-md">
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
                  className={`font-mono text-2xl font-black ${
                    secondsLeft === 0 ? "text-emerald-400" : "text-white"
                  }`}
                >
                  {formatTime(secondsLeft)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {[60, 90, 120].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => startRest(sec)}
                  className={`min-h-[36px] rounded-lg border px-2.5 text-[11px] font-bold transition ${
                    preset === sec
                      ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                      : "border-white/15 bg-[#0e0f12] text-zinc-300"
                  }`}
                >
                  {sec}s
                </button>
              ))}
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                aria-label={running ? "Pausar" : "Iniciar"}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500 text-zinc-950"
              >
                {running ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(preset);
                }}
                aria-label="Reiniciar"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#0e0f12] text-zinc-300"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Day Progress Header */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white">
                {currentDay.title}
              </h2>
              <p className="text-xs text-zinc-400">
                {(currentDay.assigned_weekdays || [])
                  .map((w) => WEEKDAY_LABELS[w])
                  .filter(Boolean)
                  .join(", ") || "Entrenamiento programado"}{" "}
                · ~{currentDay.estimated_minutes || 55} min
              </p>
            </div>
            <span className="text-sm font-black text-emerald-400">
              {completedCount}/{currentDay.exercises.length} ({progressPct}%)
            </span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Exercises Visual Cards */}
        <div className="space-y-4">
          {currentDay.exercises.map((ex, index) => {
            const done = Boolean(checkedIds[ex.id]);
            const showInstr = Boolean(openInstr[ex.id]);
            const libMatch = liveCatalog.find(
              (item) =>
                (ex.exercise_library_id && item.id === ex.exercise_library_id) ||
                item.name.toLowerCase() === ex.name.toLowerCase()
            );
            const resolvedFrames = ex.frames || libMatch?.frames;
            const resolvedMediaUrl = ex.media_url || libMatch?.media_url;
            const resolvedInstructions =
              ex.instructions || libMatch?.instructions;
            const resolvedEquipment = libMatch?.equipment;

            return (
              <div
                key={ex.id}
                className={`overflow-hidden rounded-xl border p-4 transition ${
                  done
                    ? "border-emerald-500/40 bg-emerald-950/20"
                    : "border-white/[0.08] bg-[#0e0f12]"
                }`}
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                  <div className="min-w-0 sm:col-span-5">
                    <ExerciseVisualDemo
                      name={ex.name}
                      frames={resolvedFrames}
                      frameIntervalMs={
                        ex.frame_interval_ms || libMatch?.frame_interval_ms
                      }
                      mediaUrl={resolvedMediaUrl}
                      mediaType={resolvedFrames ? "sequence" : ex.media_type}
                      primaryMuscles={
                        ex.primary_muscles?.length
                          ? ex.primary_muscles
                          : libMatch?.primary_muscles
                      }
                      secondaryMuscles={
                        ex.secondary_muscles?.length
                          ? ex.secondary_muscles
                          : libMatch?.secondary_muscles
                      }
                      instructions={resolvedInstructions}
                    />
                  </div>

                  <div className="flex min-w-0 flex-col justify-between space-y-3 sm:col-span-7">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                            Ejercicio {index + 1} · {ex.muscle_group}
                          </span>
                          {resolvedEquipment && (
                            <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-zinc-300">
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
                        onClick={() =>
                          setCheckedIds((prev) => ({
                            ...prev,
                            [ex.id]: !prev[ex.id],
                          }))
                        }
                        aria-label={`Marcar ${ex.name} completado`}
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 transition active:scale-95 ${
                          done
                            ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                            : "border-zinc-600 bg-[#060607] text-transparent hover:border-emerald-400"
                        }`}
                      >
                        <Check className="h-5 w-5 stroke-[3]" />
                      </button>
                    </div>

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

                    {ex.coach_notes && (
                      <p className="rounded-xl bg-[#060607] p-2.5 text-xs text-zinc-300">
                        <span className="font-semibold text-emerald-400">
                          Nota técnica:{" "}
                        </span>
                        {ex.coach_notes}
                      </p>
                    )}

                    {resolvedInstructions && (
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenInstr((prev) => ({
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

        {/* Optional Free Registration CTA */}
        <section className="rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/10 via-[#0e0f12] to-[#0e0f12] p-5 text-center sm:p-6">
          <h3 className="text-base font-bold text-white">
            ¿Quieres guardar tus pesos, series y progreso en tu calendario?
          </h3>
          <p className="mx-auto mt-1 max-w-lg text-xs text-zinc-400">
            Puedes usar esta rutina sin registrarte las veces que quieras, o crear
            tu cuenta gratis en MiGymBrou para llevar tu historial completo.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2.5">
            <Link
              href="/auth/register-student"
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-emerald-500 px-5 text-xs font-extrabold text-zinc-950 transition hover:bg-emerald-400"
            >
              Crear cuenta gratis
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/auth?role=student"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-5 text-xs font-semibold text-white transition hover:border-white/30"
            >
              Ya tengo cuenta · Entrar
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
