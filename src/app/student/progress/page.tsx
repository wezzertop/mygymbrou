"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Camera,
  CheckCircle2,
  Dumbbell,
  Flame,
  Plus,
  Scale,
  Target,
  Trophy,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { getTimeZoneIsoDate } from "@/lib/date-utils";
import { ProgressCharts } from "@/components/ProgressCharts";
import { NonIntrusiveAdBanner } from "@/components/NonIntrusiveAdBanner";
import { Button, ResponsiveModal, UI_INPUT } from "@/components/ui";

function cleanNumber(val?: number | string | null): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function formatDateEs(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function StudentProgressPage() {
  const {
    studentProfile,
    coachProfile,
    students,
    studentGoals,
    assessments,
    workoutLogs,
    exerciseProgressLogs,
    addAssessment,
  } = useApp();

  const todayIso = useMemo(
    () => getTimeZoneIsoDate(new Date(), "America/Mexico_City"),
    []
  );

  const relation = students.find(
    (s) => s.student_id === studentProfile.id && s.invite_status === "active"
  );
  const myGoal = studentGoals.find((g) => g.student_id === studentProfile.id);

  const [activeTab, setActiveTab] = useState<"workouts" | "body">("workouts");
  const [compareMode, setCompareMode] = useState<"previous" | "initial">(
    "previous"
  );
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [weightInput, setWeightInput] = useState("");
  const [waistInput, setWaistInput] = useState("");
  const [abdomenInput, setAbdomenInput] = useState("");
  const [notesInput, setNotesInput] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!checkInOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCheckInOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [checkInOpen]);

  // 1. Workout History & Adherence
  const myWorkoutLogs = useMemo(
    () =>
      workoutLogs
        .filter((l) => l.student_id === studentProfile.id)
        .sort((a, b) => {
          const dCmp = b.completed_date.localeCompare(a.completed_date);
          return dCmp !== 0 ? dCmp : b.created_at.localeCompare(a.created_at);
        }),
    [workoutLogs, studentProfile.id]
  );

  const adherenceStats = useMemo(() => {
    const monthPrefix = todayIso.slice(0, 7);
    const todayDate = new Date(`${todayIso}T12:00:00`);
    const sevenDaysAgo = new Date(todayDate);
    sevenDaysAgo.setDate(todayDate.getDate() - 6);
    const weekStartIso = `${sevenDaysAgo.getFullYear()}-${String(
      sevenDaysAgo.getMonth() + 1
    ).padStart(2, "0")}-${String(sevenDaysAgo.getDate()).padStart(2, "0")}`;

    const monthLogs = myWorkoutLogs.filter((l) =>
      l.completed_date.startsWith(monthPrefix)
    );
    const weekLogs = myWorkoutLogs.filter(
      (l) => l.completed_date >= weekStartIso && l.completed_date <= todayIso
    );
    const uniqueWeekDays = new Set(weekLogs.map((l) => l.completed_date)).size;
    const targetWeekly = myGoal?.days_per_week || 4;
    const weeklyPct = Math.min(
      100,
      Math.round((uniqueWeekDays / Math.max(targetWeekly, 1)) * 100)
    );

    return {
      totalSessions: myWorkoutLogs.length,
      monthSessions: monthLogs.length,
      uniqueWeekDays,
      targetWeekly,
      weeklyPct,
      lastSessionDate: myWorkoutLogs[0]?.completed_date || null,
    };
  }, [myWorkoutLogs, todayIso, myGoal?.days_per_week]);

  const recentExerciseWeights = useMemo(() => {
    const mine = exerciseProgressLogs
      .filter(
        (l) =>
          l.student_id === studentProfile.id &&
          (Boolean(l.weight_used?.trim()) || l.completed_sets > 0)
      )
      .sort((a, b) => {
        const dCmp = b.completed_date.localeCompare(a.completed_date);
        return dCmp !== 0 ? dCmp : b.created_at.localeCompare(a.created_at);
      });

    const seen = new Set<string>();
    const uniqueLatest = [];
    for (const row of mine) {
      const key = row.workout_exercise_id || row.exercise_name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      uniqueLatest.push(row);
      if (uniqueLatest.length >= 12) break;
    }
    return uniqueLatest;
  }, [exerciseProgressLogs, studentProfile.id]);

  // 2. Anthropometric Assessments
  const myAssessments = useMemo(
    () =>
      assessments
        .filter((a) => a.student_id === studentProfile.id)
        .sort((a, b) => b.assessment_date.localeCompare(a.assessment_date)),
    [assessments, studentProfile.id]
  );

  const latest = myAssessments[0];
  const baseline =
    compareMode === "previous"
      ? myAssessments[1]
      : myAssessments[myAssessments.length - 1];

  const handleQuickCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedWeight = cleanNumber(weightInput);
    if (parsedWeight === null || parsedWeight < 20 || parsedWeight > 350) return;
    const parsedWaist = cleanNumber(waistInput);
    const parsedAbdomen = cleanNumber(abdomenInput);

    addAssessment(
      {
        student_id: studentProfile.id,
        coach_id: relation?.coach_id || coachProfile.id || studentProfile.id,
        assessment_date: todayIso,
        weight_kg: parsedWeight,
        height_cm: latest?.height_cm,
        body_fat_percentage: latest?.body_fat_percentage,
        muscle_mass_kg: latest?.muscle_mass_kg,
        chest_cm: latest?.chest_cm,
        back_width_cm: latest?.back_width_cm,
        waist_cm: parsedWaist ?? latest?.waist_cm,
        abdomen_cm: parsedAbdomen ?? latest?.abdomen_cm,
        bicep_left_cm: latest?.bicep_left_cm,
        bicep_right_cm: latest?.bicep_right_cm,
        thigh_left_cm: latest?.thigh_left_cm,
        thigh_right_cm: latest?.thigh_right_cm,
        goal_tag: "Check-in del Alumno",
        coach_analysis_notes:
          notesInput.trim() || "Registro guardado por el alumno.",
        progress_photos: photoUrl.trim()
          ? [{ label: "Progreso Semanal", url: photoUrl.trim() }]
          : [],
      },
      false
    );
    setCheckInOpen(false);
    setWeightInput("");
    setWaistInput("");
    setAbdomenInput("");
    setNotesInput("");
    setPhotoUrl("");
    setActiveTab("body");
    setToast("Check-in guardado.");
    setTimeout(() => setToast(null), 3000);
  };

  const metrics = latest
    ? [
        {
          label: "Peso",
          val: cleanNumber(latest.weight_kg),
          base: cleanNumber(baseline?.weight_kg),
          unit: "kg",
          lowerIsBetter: true,
        },
        {
          label: "% Grasa",
          val: cleanNumber(latest.body_fat_percentage),
          base: cleanNumber(baseline?.body_fat_percentage),
          unit: "%",
          lowerIsBetter: true,
        },
        {
          label: "Músculo",
          val: cleanNumber(latest.muscle_mass_kg),
          base: cleanNumber(baseline?.muscle_mass_kg),
          unit: "kg",
          lowerIsBetter: false,
        },
        {
          label: "Cintura",
          val: cleanNumber(latest.waist_cm),
          base: cleanNumber(baseline?.waist_cm),
          unit: "cm",
          lowerIsBetter: true,
        },
        {
          label: "Abdomen",
          val: cleanNumber(latest.abdomen_cm),
          base: cleanNumber(baseline?.abdomen_cm),
          unit: "cm",
          lowerIsBetter: true,
        },
        {
          label: "Pecho",
          val: cleanNumber(latest.chest_cm),
          base: cleanNumber(baseline?.chest_cm),
          unit: "cm",
          lowerIsBetter: false,
        },
        {
          label: "Bíceps",
          val: cleanNumber(latest.bicep_right_cm ?? latest.bicep_left_cm),
          base: cleanNumber(baseline?.bicep_right_cm ?? baseline?.bicep_left_cm),
          unit: "cm",
          lowerIsBetter: false,
        },
        {
          label: "Pierna",
          val: cleanNumber(latest.thigh_right_cm ?? latest.thigh_left_cm),
          base: cleanNumber(baseline?.thigh_right_cm ?? baseline?.thigh_left_cm),
          unit: "cm",
          lowerIsBetter: false,
        },
      ]
    : [];

  const allPhotos = myAssessments.flatMap((a) =>
    (a.progress_photos || [])
      .filter((p) => Boolean(p?.url))
      .map((p) => ({ ...p, date: a.assessment_date }))
  );

  return (
    <div className="space-y-5">
      {/* Clean Header */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
          Avances
        </h1>
        <button
          type="button"
          onClick={() => setCheckInOpen(true)}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-bold text-zinc-950 transition hover:bg-zinc-200 active:scale-[0.98]"
        >
          <Plus className="h-3.5 w-3.5" />
          Medidas
        </button>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-semibold text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {toast}
        </div>
      )}

      {/* Glance Strip: 3 key numbers */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Mes
          </p>
          <p className="mt-0.5 text-lg font-black tabular-nums text-emerald-400 sm:text-xl">
            {adherenceStats.monthSessions}
            <span className="ml-1 text-[11px] font-medium text-zinc-500">
              ses.
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Peso
          </p>
          <p className="mt-0.5 text-lg font-black tabular-nums text-white sm:text-xl">
            {latest && cleanNumber(latest.weight_kg) !== null
              ? `${cleanNumber(latest.weight_kg)}`
              : "—"}
            {latest && cleanNumber(latest.weight_kg) !== null && (
              <span className="ml-0.5 text-[11px] font-medium text-zinc-500">
                kg
              </span>
            )}
          </p>
        </div>

        <Link
          href="/student/profile"
          className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-3 transition hover:border-white/20"
        >
          <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            <Target className="h-3 w-3 text-emerald-400" />
            Meta
          </p>
          <p className="mt-0.5 truncate text-xs font-bold text-white sm:text-sm">
            {cleanNumber(myGoal?.target_weight_kg) !== null
              ? `${cleanNumber(myGoal?.target_weight_kg)} kg`
              : myGoal?.primary_goal || studentProfile.fitness_goal || "Definir"}
          </p>
        </Link>
      </div>

      {/* Segmented Tabs: Entrenos vs Medidas (keeps screen airy & focused) */}
      <div
        role="tablist"
        aria-label="Secciones de avances"
        className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-[#0e0f12] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "workouts"}
          onClick={() => setActiveTab("workouts")}
          className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition ${
            activeTab === "workouts"
              ? "bg-emerald-500 text-zinc-950"
              : "text-zinc-400 hover:bg-white/[0.04] hover:text-white"
          }`}
        >
          <Flame className="h-3.5 w-3.5" />
          Entrenos
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "body"}
          onClick={() => setActiveTab("body")}
          className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition ${
            activeTab === "body"
              ? "bg-emerald-500 text-zinc-950"
              : "text-zinc-400 hover:bg-white/[0.04] hover:text-white"
          }`}
        >
          <Activity className="h-3.5 w-3.5" />
          Medidas
        </button>
      </div>

      {/* =================================================================== */}
      {/* TAB 1: ENTRENOS Y CARGAS                                            */}
      {/* =================================================================== */}
      {activeTab === "workouts" && (
        <div className="space-y-4">
          {/* Compact Adherence Row */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-white/[0.06] bg-[#0e0f12] p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                7 días
              </p>
              <p className="mt-0.5 text-lg font-black tabular-nums text-white">
                {adherenceStats.uniqueWeekDays}/{adherenceStats.targetWeekly}d
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-[#0e0f12] p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Total
              </p>
              <p className="mt-0.5 text-lg font-black tabular-nums text-white">
                {adherenceStats.totalSessions}
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-[#0e0f12] p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Último
              </p>
              <p className="mt-1 truncate text-xs font-bold text-emerald-400">
                {adherenceStats.lastSessionDate
                  ? formatDateEs(adherenceStats.lastSessionDate)
                  : "—"}
              </p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Completed Sessions */}
            <section className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-[#0e0f12] p-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-300">
                  <Trophy className="h-3.5 w-3.5 text-emerald-400" />
                  Sesiones
                </h2>
                <Link
                  href="/student/calendar"
                  className="text-[11px] font-semibold text-emerald-400 hover:underline"
                >
                  Calendario →
                </Link>
              </div>

              {myWorkoutLogs.length > 0 ? (
                <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.06] bg-[#060607]">
                  {myWorkoutLogs.slice(0, 8).map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-white">
                          {log.workout_title
                            ? `${log.workout_title} · ${log.workout_day_title}`
                            : log.workout_day_title}
                        </p>
                        <p className="text-[11px] text-zinc-400">
                          {formatDateEs(log.completed_date)} ·{" "}
                          {log.exercises_completed}/{log.total_exercises} ej.
                        </p>
                      </div>
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-white/10 bg-[#060607] p-5 text-center">
                  <p className="text-xs text-zinc-400">Sin sesiones aún.</p>
                  <Link
                    href="/student/workouts"
                    className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-500 px-3 text-[11px] font-bold text-zinc-950 transition hover:bg-emerald-400"
                  >
                    <Dumbbell className="h-3.5 w-3.5" />
                    Entrenar
                  </Link>
                </div>
              )}
            </section>

            {/* Exercise Loads */}
            <section className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-[#0e0f12] p-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-300">
                  <Dumbbell className="h-3.5 w-3.5 text-cyan-400" />
                  Cargas registradas
                </h2>
                <span className="text-[11px] text-zinc-500">
                  {recentExerciseWeights.length}
                </span>
              </div>

              {recentExerciseWeights.length > 0 ? (
                <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.06] bg-[#060607]">
                  {recentExerciseWeights.slice(0, 8).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-white">
                          {item.exercise_name}
                        </p>
                        <p className="text-[11px] text-zinc-400">
                          {formatDateEs(item.completed_date)}
                          {item.completed_sets > 0
                            ? ` · ${item.completed_sets}s`
                            : ""}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-lg bg-cyan-500/10 px-2 py-0.5 text-[11px] font-bold text-cyan-300">
                        {item.weight_used?.trim() || "Hecho"}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-white/10 bg-[#060607] p-5 text-center">
                  <p className="text-xs text-zinc-400">
                    Registra pesos en tu rutina para verlos aquí.
                  </p>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: MEDIDAS, GRÁFICAS Y FOTOS                                    */}
      {/* =================================================================== */}
      {activeTab === "body" && (
        <div className="space-y-5">
          {/* Coach Analysis Card */}
          {latest &&
            Boolean(latest.coach_analysis_notes?.trim()) &&
            Boolean(relation) && (
              <section className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={
                        coachProfile.avatar_url ||
                        "https://images.unsplash.com/photo-1567013127542-490d757e51fc?auto=format&fit=crop&w=128&q=80"
                      }
                      alt={coachProfile.full_name}
                      className="h-9 w-9 rounded-full object-cover ring-1 ring-emerald-500/40"
                    />
                    <div>
                      <p className="text-xs font-bold text-emerald-300">
                        {coachProfile.full_name}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {formatDateEs(latest.assessment_date)}
                      </p>
                    </div>
                  </div>
                  {latest.goal_tag && (
                    <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                      {latest.goal_tag}
                    </span>
                  )}
                </div>
                <p className="mt-3 text-xs leading-relaxed text-zinc-200 sm:text-sm">
                  &ldquo;{latest.coach_analysis_notes}&rdquo;
                </p>
              </section>
            )}

          {/* Anthropometry Grid */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                Medidas{baseline ? ` · vs ${formatDateEs(baseline.assessment_date)}` : ""}
              </h2>
              <div className="flex rounded-lg border border-white/[0.08] bg-[#060607] p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setCompareMode("previous")}
                  className={`rounded-md px-2.5 py-1 transition ${
                    compareMode === "previous"
                      ? "bg-emerald-500 text-zinc-950"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Anterior
                </button>
                <button
                  type="button"
                  onClick={() => setCompareMode("initial")}
                  className={`rounded-md px-2.5 py-1 transition ${
                    compareMode === "initial"
                      ? "bg-emerald-500 text-zinc-950"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Inicio
                </button>
              </div>
            </div>

            {metrics.length > 0 ? (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {metrics.map((m) => {
                  const diff =
                    m.val !== null && m.base !== null
                      ? Number((m.val - m.base).toFixed(1))
                      : null;
                  const improved =
                    diff !== null &&
                    diff !== 0 &&
                    (m.lowerIsBetter ? diff < 0 : diff > 0);

                  return (
                    <div
                      key={m.label}
                      className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-3"
                    >
                      <p className="text-[11px] font-medium text-zinc-400">
                        {m.label}
                      </p>
                      <p className="mt-0.5 text-xl font-black text-white">
                        {m.val !== null ? m.val : "—"}{" "}
                        <span className="text-xs font-medium text-zinc-500">
                          {m.val !== null ? m.unit : ""}
                        </span>
                      </p>
                      {diff !== null && diff !== 0 ? (
                        <p
                          className={`mt-0.5 inline-flex items-center gap-0.5 text-[11px] font-bold ${
                            improved ? "text-emerald-400" : "text-amber-400"
                          }`}
                        >
                          {diff > 0 ? (
                            <ArrowUpRight className="h-3 w-3" />
                          ) : (
                            <ArrowDownRight className="h-3 w-3" />
                          )}
                          {diff > 0 ? `+${diff}` : diff} {m.unit}
                        </p>
                      ) : (
                        <p className="mt-0.5 text-[11px] text-zinc-600">—</p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-white/10 bg-[#0e0f12] p-6 text-center">
                <Scale className="mx-auto h-6 w-6 text-zinc-500" />
                <p className="mt-2 text-xs font-semibold text-zinc-300">
                  Sin medidas registradas aún
                </p>
                <button
                  type="button"
                  onClick={() => setCheckInOpen(true)}
                  className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Registrar check-in
                </button>
              </div>
            )}
          </section>

          {/* Evolution Charts */}
          <ProgressCharts assessments={myAssessments} />

          {/* Progress Photos */}
          {allPhotos.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                Fotos
              </h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {allPhotos.map((photo, idx) => (
                  <div
                    key={`${photo.url}-${idx}`}
                    className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0e0f12]"
                  >
                    <img
                      src={photo.url}
                      alt={photo.label}
                      className="h-40 w-full object-cover"
                    />
                    <div className="flex items-center justify-between px-3 py-2 text-[11px]">
                      <span className="font-semibold text-white">
                        {photo.label}
                      </span>
                      <span className="text-zinc-400">
                        {formatDateEs(photo.date)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Non-intrusive Ad Banner */}
      <NonIntrusiveAdBanner slot="student_footer" />

      {/* Quick Check-in Modal */}
      <ResponsiveModal
        open={checkInOpen}
        onClose={() => setCheckInOpen(false)}
        title="Registrar Medidas"
        maxWidthClass="sm:max-w-md"
        fullScreenMobile={false}
        footer={
          <Button
            type="submit"
            form="student-weekly-checkin-form"
            variant="primary"
            size="lg"
            fullWidth
          >
            Guardar
          </Button>
        }
      >
        <form
          id="student-weekly-checkin-form"
          onSubmit={handleQuickCheckIn}
          className="space-y-3.5"
        >
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Peso (kg) *
            </label>
            <input
              type="number"
              step="0.1"
              min="20"
              max="350"
              required
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              placeholder={
                latest && cleanNumber(latest.weight_kg) !== null
                  ? String(latest.weight_kg)
                  : "65.0"
              }
              className={UI_INPUT.base}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Cintura (cm)
              </label>
              <input
                type="number"
                step="0.1"
                value={waistInput}
                onChange={(e) => setWaistInput(e.target.value)}
                placeholder={
                  latest?.waist_cm != null ? String(latest.waist_cm) : "74"
                }
                className={UI_INPUT.base}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Abdomen (cm)
              </label>
              <input
                type="number"
                step="0.1"
                value={abdomenInput}
                onChange={(e) => setAbdomenInput(e.target.value)}
                placeholder={
                  latest?.abdomen_cm != null ? String(latest.abdomen_cm) : "79"
                }
                className={UI_INPUT.base}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Notas (opcional)
            </label>
            <textarea
              rows={2}
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              placeholder="Energía, sueño, sensaciones..."
              className="w-full rounded-xl border border-white/10 bg-[#060607] p-3 text-xs text-white outline-none focus:border-emerald-500/60"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Foto URL (opcional)
            </label>
            <div className="relative">
              <Camera className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="url"
                value={photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                placeholder="https://..."
                className={`${UI_INPUT.base} pl-10`}
              />
            </div>
          </div>
        </form>
      </ResponsiveModal>
    </div>
  );
}
