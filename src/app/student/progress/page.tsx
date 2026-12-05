"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  Camera,
  CheckCircle2,
  CreditCard,
  Dumbbell,
  Flame,
  Plus,
  Scale,
  Target,
  Trophy,
} from "lucide-react";
import { getDaysRemaining, useApp } from "@/context/AppContext";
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
  if (!iso) return "Sin fecha";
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
    subscriptionPlans,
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
  const activePlan = subscriptionPlans.find((p) => p.id === relation?.plan_id);
  const expiresAt = relation?.expires_at || relation?.next_billing_date;
  const daysLeft = getDaysRemaining(expiresAt);
  const myGoal = studentGoals.find((g) => g.student_id === studentProfile.id);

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

  // --------------------------------------------------------------------------
  // 1. Workout History & Adherence (Real Supabase workout_logs)
  // --------------------------------------------------------------------------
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
    const uniqueMonthDays = new Set(monthLogs.map((l) => l.completed_date))
      .size;

    const targetWeekly = myGoal?.days_per_week || 4;
    const weeklyPct = Math.min(
      100,
      Math.round((uniqueWeekDays / Math.max(targetWeekly, 1)) * 100)
    );

    return {
      totalSessions: myWorkoutLogs.length,
      monthSessions: monthLogs.length,
      uniqueMonthDays,
      uniqueWeekDays,
      targetWeekly,
      weeklyPct,
      lastSessionDate: myWorkoutLogs[0]?.completed_date || null,
    };
  }, [myWorkoutLogs, todayIso, myGoal?.days_per_week]);

  // Latest logged weights per exercise (from exerciseProgressLogs)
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

  // --------------------------------------------------------------------------
  // 2. Anthropometric Assessments (Coach + Student check-ins)
  // --------------------------------------------------------------------------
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
          notesInput.trim() ||
          "Registro de seguimiento guardado por el alumno.",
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
    setToast("¡Check-in guardado en tu historial y sincronizado!");
    setTimeout(() => setToast(null), 3500);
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
          label: "Masa Muscular",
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
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Mis Avances</h1>
          <p className="text-xs text-zinc-400">
            Historial real de entrenamientos, cargas registradas y evolución
            corporal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setCheckInOpen(true)}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-zinc-950 transition hover:bg-zinc-200 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            Registrar Medidas
          </button>

          <div className="flex rounded-xl border border-white/[0.08] bg-[#060607] p-1 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setCompareMode("previous")}
              className={`rounded-lg px-3 py-1.5 transition ${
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
              className={`rounded-lg px-3 py-1.5 transition ${
                compareMode === "initial"
                  ? "bg-emerald-500 text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Inicio vs. Hoy
            </button>
          </div>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {toast}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION A: ENTRENAMIENTO, CONSTANCIA Y CARGAS REALES                  */}
      {/* ===================================================================== */}
      <section className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0e0f12] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              <Flame className="h-3.5 w-3.5" />
              Constancia y Entrenamientos
            </p>
            <h2 className="text-base font-bold text-white">
              Resumen de Adherencia Real
            </h2>
          </div>
          <Link
            href="/student/calendar"
            className="text-xs font-semibold text-emerald-400 hover:underline"
          >
            Ver calendario →
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-white/[0.06] bg-[#060607] p-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Este Mes
            </p>
            <p className="mt-1 text-2xl font-black tabular-nums text-emerald-400">
              {adherenceStats.monthSessions}
            </p>
            <p className="text-[11px] text-zinc-500">
              {adherenceStats.uniqueMonthDays}{" "}
              {adherenceStats.uniqueMonthDays === 1 ? "día activo" : "días activos"}
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.06] bg-[#060607] p-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Últimos 7 días
            </p>
            <p className="mt-1 text-2xl font-black tabular-nums text-white">
              {adherenceStats.uniqueWeekDays}
              <span className="text-xs font-semibold text-zinc-500">
                /{adherenceStats.targetWeekly}d
              </span>
            </p>
            <p className="text-[11px] text-emerald-400">
              {adherenceStats.weeklyPct}% de tu meta
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.06] bg-[#060607] p-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Total Historial
            </p>
            <p className="mt-1 text-2xl font-black tabular-nums text-white">
              {adherenceStats.totalSessions}
            </p>
            <p className="text-[11px] text-zinc-500">sesiones concluidas</p>
          </div>

          <div className="rounded-xl border border-white/[0.06] bg-[#060607] p-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Último Entreno
            </p>
            <p className="mt-1 text-sm font-extrabold text-white">
              {adherenceStats.lastSessionDate
                ? formatDateEs(adherenceStats.lastSessionDate)
                : "Sin registros"}
            </p>
            <p className="text-[11px] text-zinc-500">
              {adherenceStats.lastSessionDate === todayIso
                ? "¡Entrenaste hoy!"
                : "Sigue constante"}
            </p>
          </div>
        </div>

        {/* Completed Sessions History */}
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-300">
                <Trophy className="h-3.5 w-3.5 text-emerald-400" />
                Sesiones Completadas Recientes
              </h3>
              <span className="text-[11px] text-zinc-500">
                {myWorkoutLogs.length} total
              </span>
            </div>

            {myWorkoutLogs.length > 0 ? (
              <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.06] bg-[#060607]">
                {myWorkoutLogs.slice(0, 8).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">
                        {log.workout_title
                          ? `${log.workout_title} · ${log.workout_day_title}`
                          : log.workout_day_title}
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        {formatDateEs(log.completed_date)} ·{" "}
                        {log.exercises_completed}/{log.total_exercises} ejercicios
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      {log.status === "partial" ? "Parcial" : "Concluida"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-white/10 bg-[#060607] p-5 text-center">
                <p className="text-xs font-semibold text-zinc-300">
                  Aún no has concluido ninguna rutina
                </p>
                <p className="mt-1 text-[11px] text-zinc-500">
                  Marca tus series y pulsa &ldquo;Concluir Rutina&rdquo; en tu
                  sección de Rutinas para registrar tu historial aquí.
                </p>
                <Link
                  href="/student/workouts"
                  className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-500 px-3 text-[11px] font-bold text-zinc-950 transition hover:bg-emerald-400"
                >
                  <Dumbbell className="h-3.5 w-3.5" />
                  Ir a mis rutinas
                </Link>
              </div>
            )}
          </div>

          {/* Exercise Weights & Sets Log */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-300">
                <Dumbbell className="h-3.5 w-3.5 text-cyan-400" />
                Últimas Cargas y Series Registradas
              </h3>
              <span className="text-[11px] text-zinc-500">
                {recentExerciseWeights.length} ejercicios
              </span>
            </div>

            {recentExerciseWeights.length > 0 ? (
              <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.06] bg-[#060607]">
                {recentExerciseWeights.slice(0, 8).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">
                        {item.exercise_name}
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        {formatDateEs(item.completed_date)}
                        {item.completed_sets > 0
                          ? ` · ${item.completed_sets} ${
                              item.completed_sets === 1 ? "serie" : "series"
                            }`
                          : ""}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg border border-cyan-500/25 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-bold text-cyan-300">
                      {item.weight_used?.trim() || "Completado"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-white/10 bg-[#060607] p-5 text-center">
                <p className="text-xs font-semibold text-zinc-300">
                  Sin pesos registrados todavía
                </p>
                <p className="mt-1 text-[11px] text-zinc-500">
                  Captura el peso usado (ej. 40 kg) o marca tus series (S1, S2…)
                  durante tu rutina y aquí verás tu evolución de cargas.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Strategic Active Plan + Quick Goals Strip */}
      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/student/subscription"
          className="flex flex-col justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-4 transition hover:border-white/20"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              <CreditCard className="h-3.5 w-3.5" />
              {relation?.subscription_plan_name || "Modo Independiente"}
            </span>
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-medium text-zinc-300">
              {relation
                ? daysLeft > 0
                  ? `${daysLeft} días restantes`
                  : "Por renovar"
                : "Gratis"}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[10px] font-medium text-zinc-400">
            {activePlan?.includes_nutrition && (
              <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-zinc-300">
                Nutrición
              </span>
            )}
            {activePlan?.includes_workouts && (
              <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-zinc-300">
                Rutinas
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3 w-3 text-emerald-400" />
              {expiresAt ? `Vence: ${formatDateEs(expiresAt)}` : "Sin fecha de corte"}
            </span>
          </div>
        </Link>

        <Link
          href="/student/profile"
          className="flex flex-col justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-4 transition hover:border-white/20"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              <Target className="h-3.5 w-3.5" />
              Mi Meta Actual
            </span>
            <span className="text-[10px] font-medium text-zinc-400">
              Editar →
            </span>
          </div>
          <p className="text-xs font-bold text-white">
            {myGoal?.primary_goal ||
              studentProfile.fitness_goal ||
              "Define tu objetivo en Perfil"}
            {cleanNumber(myGoal?.target_weight_kg) !== null
              ? ` · Meta: ${cleanNumber(myGoal?.target_weight_kg)} kg`
              : ""}
          </p>
          {myGoal && (myGoal.priority_zones || []).length > 0 && (
            <p className="truncate text-[11px] text-zinc-400">
              Foco: {(myGoal.priority_zones || []).join(", ")} (
              {myGoal.days_per_week}d/sem)
            </p>
          )}
        </Link>
      </div>

      {/* Featured Coach Analysis Card */}
      {latest && Boolean(latest.coach_analysis_notes?.trim()) && Boolean(relation) && (
        <section className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5 shadow-xl shadow-cyan-950/20">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <img
                src={
                  coachProfile.avatar_url ||
                  "https://images.unsplash.com/photo-1567013127542-490d757e51fc?auto=format&fit=crop&w=128&q=80"
                }
                alt={coachProfile.full_name}
                className="h-10 w-10 rounded-full object-cover ring-2 ring-cyan-500/50"
              />
              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                  Último Análisis y Notas
                </p>
                <p className="text-[11px] text-zinc-400">
                  {coachProfile.full_name} · {formatDateEs(latest.assessment_date)}
                </p>
              </div>
            </div>
            {latest.goal_tag && (
              <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-[10px] font-bold text-emerald-300">
                {latest.goal_tag}
              </span>
            )}
          </div>
          <p className="mt-3.5 text-sm leading-relaxed text-zinc-100">
            &ldquo;{latest.coach_analysis_notes}&rdquo;
          </p>
        </section>
      )}

      {/* ===================================================================== */}
      {/* SECTION B: MEDIDAS Y EVALUACIONES ANTROPOMÉTRICAS                     */}
      {/* ===================================================================== */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-white">
            <Activity className="h-4 w-4 text-emerald-400" />
            Comparativa de Medidas Corporales
          </h2>
          {baseline && (
            <span className="text-[11px] text-zinc-400">
              vs. {formatDateEs(baseline.assessment_date)}
            </span>
          )}
        </div>

        {metrics.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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
                  className="rounded-xl border border-white/[0.08] bg-[#0e0f12]/75 p-3.5"
                >
                  <p className="text-[11px] font-medium text-zinc-400">
                    {m.label}
                  </p>
                  <p className="mt-1 text-xl font-black text-white">
                    {m.val !== null ? m.val : "—"}{" "}
                    <span className="text-xs font-medium text-zinc-400">
                      {m.val !== null ? m.unit : ""}
                    </span>
                  </p>
                  {diff !== null && diff !== 0 ? (
                    <p
                      className={`mt-1 inline-flex items-center gap-0.5 text-[11px] font-bold ${
                        improved ? "text-emerald-400" : "text-amber-400"
                      }`}
                    >
                      {diff > 0 ? (
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      ) : (
                        <ArrowDownRight className="h-3.5 w-3.5" />
                      )}
                      {diff > 0 ? `+${diff}` : diff} {m.unit}
                    </p>
                  ) : (
                    <p className="mt-1 text-[11px] text-zinc-500">
                      {m.val !== null ? "Estable" : "Sin dato"}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-white/10 bg-[#0e0f12] p-6 text-center">
            <Scale className="mx-auto h-7 w-7 text-zinc-500" />
            <p className="mt-2 text-sm font-bold text-white">
              Aún no hay medidas corporales registradas
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs text-zinc-400">
              Registra tu peso y medidas actuales para activar tus gráficas de
              evolución. Cuando tu Coach registre evaluaciones en tu expediente,
              aparecerán aquí automáticamente.
            </p>
            <button
              type="button"
              onClick={() => setCheckInOpen(true)}
              className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400"
            >
              <Plus className="h-3.5 w-3.5" />
              Registrar mi primer check-in
            </button>
          </div>
        )}
      </section>

      {/* Evolution Charts */}
      <ProgressCharts assessments={myAssessments} />

      {/* Progress Photos */}
      {allPhotos.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-white">Fotos de Progreso</h2>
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
                  <span className="font-semibold text-white">{photo.label}</span>
                  <span className="text-zinc-400">
                    {formatDateEs(photo.date)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Non-intrusive Ad Banner */}
      <NonIntrusiveAdBanner slot="student_footer" />

      {/* Quick Check-in Modal */}
      <ResponsiveModal
        open={checkInOpen}
        onClose={() => setCheckInOpen(false)}
        title="Registrar Peso y Medidas"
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
            Guardar Check-in
          </Button>
        }
      >
        <form
          id="student-weekly-checkin-form"
          onSubmit={handleQuickCheckIn}
          className="space-y-4"
        >
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Peso actual en ayunas (kg) *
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
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Cintura (cm, opcional)
              </label>
              <input
                type="number"
                step="0.1"
                value={waistInput}
                onChange={(e) => setWaistInput(e.target.value)}
                placeholder={
                  latest?.waist_cm != null ? String(latest.waist_cm) : "Ej. 74"
                }
                className={UI_INPUT.base}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Abdomen (cm, opcional)
              </label>
              <input
                type="number"
                step="0.1"
                value={abdomenInput}
                onChange={(e) => setAbdomenInput(e.target.value)}
                placeholder={
                  latest?.abdomen_cm != null
                    ? String(latest.abdomen_cm)
                    : "Ej. 79"
                }
                className={UI_INPUT.base}
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Notas de sensaciones / energía (opcional)
            </label>
            <textarea
              rows={2}
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              placeholder="Ej. Buena energía en entrenos, sueño regular..."
              className="w-full rounded-xl border border-white/10 bg-[#060607] p-3 text-xs text-white outline-none focus:border-emerald-500/60"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              URL de foto de progreso (opcional)
            </label>
            <div className="relative">
              <Camera className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="url"
                value={photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                placeholder="https://... (URL de tu foto de progreso)"
                className={`${UI_INPUT.base} pl-10`}
              />
            </div>
          </div>
        </form>
      </ResponsiveModal>
    </div>
  );
}
