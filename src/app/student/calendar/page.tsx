"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  Flame,
  MapPin,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { getTimeZoneIsoDate } from "@/lib/date-utils";
import type { WorkoutDay, WorkoutPlan, WorkoutSessionLog } from "@/types/database";

const WEEKDAY_HEADERS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

function toIsoDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

interface ScheduledSessionEntry {
  workout: WorkoutPlan;
  day: WorkoutDay;
  dayIndex: number;
  isPersonal: boolean;
  completedLog?: WorkoutSessionLog;
}

export default function StudentCalendarPage() {
  const { studentProfile, students, workouts, workoutLogs, appointments } =
    useApp();

  const todayIso = useMemo(
    () => getTimeZoneIsoDate(new Date(), "America/Mexico_City"),
    []
  );
  const [viewMode, setViewMode] = useState<"month" | "week">("month");
  const [currentMonth, setCurrentMonth] = useState(() => {
    const [y, m] = todayIso.split("-").map(Number);
    return new Date(y, (m || 1) - 1, 1);
  });
  const [selectedDate, setSelectedDate] = useState(() => todayIso);

  const handlePrevPeriod = () => {
    if (viewMode === "week") {
      const d = new Date(`${selectedDate}T12:00:00`);
      d.setDate(d.getDate() - 7);
      setSelectedDate(toIsoDate(d));
      setCurrentMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    } else {
      setCurrentMonth(
        new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1)
      );
    }
  };

  const handleNextPeriod = () => {
    if (viewMode === "week") {
      const d = new Date(`${selectedDate}T12:00:00`);
      d.setDate(d.getDate() + 7);
      setSelectedDate(toIsoDate(d));
      setCurrentMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    } else {
      setCurrentMonth(
        new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1)
      );
    }
  };

  const handleJumpToday = () => {
    const [y, m] = todayIso.split("-").map(Number);
    setSelectedDate(todayIso);
    setCurrentMonth(new Date(y, (m || 1) - 1, 1));
  };

  const relation = students.find(
    (s) => s.student_id === studentProfile.id && s.invite_status === "active"
  );
  const expiresIso = relation?.expires_at || relation?.next_billing_date;

  // All active student routines (both Coach-assigned and Personal), Coach first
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

  const primaryCoachWorkout = activeWorkouts.find(
    (w) => w.coach_id !== studentProfile.id
  );
  const primaryActiveWorkout = primaryCoachWorkout || activeWorkouts[0] || null;

  const myLogs = useMemo(
    () => workoutLogs.filter((l) => l.student_id === studentProfile.id),
    [workoutLogs, studentProfile.id]
  );

  const myAppointments = useMemo(
    () =>
      appointments.filter(
        (a) => a.student_id === studentProfile.id && a.status !== "cancelled"
      ),
    [appointments, studentProfile.id]
  );

  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    if (viewMode === "week") {
      const sel = new Date(`${selectedDate}T12:00:00`);
      const weekStart = new Date(sel);
      weekStart.setDate(sel.getDate() - sel.getDay());
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(weekStart);
        d.setDate(weekStart.getDate() + i);
        return d;
      });
    }

    const cells: Date[] = [];
    for (let i = 0; i < firstDay.getDay(); i++) {
      cells.push(new Date(year, month, 1 - (firstDay.getDay() - i)));
    }
    for (let day = 1; day <= lastDay.getDate(); day++) {
      cells.push(new Date(year, month, day));
    }
    while (cells.length % 7 !== 0) {
      const last = cells[cells.length - 1];
      const next = new Date(last);
      next.setDate(last.getDate() + 1);
      cells.push(next);
    }
    return cells;
  }, [currentMonth, viewMode, selectedDate]);

  const isWithinWorkoutRange = (w: WorkoutPlan, iso: string) => {
    const createdLocalIso = w.created_at
      ? (() => {
          const dt = new Date(w.created_at);
          return Number.isNaN(dt.getTime())
            ? null
            : getTimeZoneIsoDate(dt, "America/Mexico_City");
        })()
      : null;
    const effectiveStart = w.start_date || createdLocalIso;
    if (effectiveStart && iso < effectiveStart) {
      return false;
    }
    if (w.end_date && iso > w.end_date) {
      return false;
    }
    return true;
  };

  const getDayInfo = (iso: string, weekday: number) => {
    const dayLogs = myLogs.filter((l) => l.completed_date === iso);
    const matchedLogIds = new Set<string>();

    const scheduled: ScheduledSessionEntry[] = [];
    for (const w of activeWorkouts) {
      if (!isWithinWorkoutRange(w, iso)) continue;
      w.days.forEach((d, idx) => {
        if (d.assigned_weekdays?.includes(weekday)) {
          const matchingLog = dayLogs.find((l) => l.workout_day_id === d.id);
          if (matchingLog) matchedLogIds.add(matchingLog.id);
          scheduled.push({
            workout: w,
            day: d,
            dayIndex: idx,
            isPersonal: w.coach_id === studentProfile.id,
            completedLog: matchingLog,
          });
        }
      });
    }

    // Any completed logs on this date that weren't matched to a scheduled day
    // (e.g., extra training day, personal routine, or previous routine)
    const extraCompletedLogs = dayLogs.filter((l) => !matchedLogIds.has(l.id));

    const dayApts = myAppointments.filter((a) => {
      const dt = new Date(a.scheduled_at);
      if (Number.isNaN(dt.getTime())) return a.scheduled_at.split("T")[0] === iso;
      return getTimeZoneIsoDate(dt, "America/Mexico_City") === iso;
    });
    const isExpirationDay = expiresIso === iso;

    const completedCount =
      scheduled.filter((s) => Boolean(s.completedLog)).length +
      extraCompletedLogs.length;

    return {
      scheduled,
      extraCompletedLogs,
      dayLogs,
      completedCount,
      dayApts,
      isExpirationDay,
    };
  };

  const formatRangeDate = (iso: string) => {
    const d = new Date(`${iso}T12:00:00`);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("es-MX", { day: "numeric", month: "short" });
  };

  // Monthly metrics for the currently displayed month
  const monthlyStats = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}`;
    const lastDayNum = new Date(year, month + 1, 0).getDate();

    const monthLogs = myLogs.filter((l) =>
      l.completed_date.startsWith(monthPrefix)
    );
    const trainedDays = new Set(monthLogs.map((l) => l.completed_date)).size;

    let scheduledDaysInMonth = 0;
    let scheduledUpToToday = 0;
    let completedScheduledUpToToday = 0;

    for (let dayNum = 1; dayNum <= lastDayNum; dayNum++) {
      const d = new Date(year, month, dayNum);
      const iso = toIsoDate(d);
      const info = getDayInfo(iso, d.getDay());
      if (info.scheduled.length > 0) {
        scheduledDaysInMonth += 1;
        if (iso <= todayIso) {
          scheduledUpToToday += 1;
          if (info.completedCount > 0) {
            completedScheduledUpToToday += 1;
          }
        }
      }
    }

    const adherencePct =
      scheduledUpToToday > 0
        ? Math.min(
            100,
            Math.round((completedScheduledUpToToday / scheduledUpToToday) * 100)
          )
        : trainedDays > 0
        ? 100
        : null;

    return {
      sessionsCompleted: monthLogs.length,
      trainedDays,
      scheduledDaysInMonth,
      adherencePct,
    };
  }, [currentMonth, myLogs, activeWorkouts, todayIso]);

  // Today's summary ("¿Qué me toca hoy?")
  const todayWeekday = new Date(`${todayIso}T12:00:00`).getDay();
  const todayInfo = getDayInfo(todayIso, todayWeekday);

  // Next upcoming scheduled session (if today is rest day)
  const nextUpcomingSession = useMemo(() => {
    if (todayInfo.scheduled.length > 0 || activeWorkouts.length === 0) {
      return null;
    }
    const base = new Date(`${todayIso}T12:00:00`);
    for (let offset = 1; offset <= 7; offset++) {
      const next = new Date(base);
      next.setDate(base.getDate() + offset);
      const iso = toIsoDate(next);
      const info = getDayInfo(iso, next.getDay());
      if (info.scheduled.length > 0) {
        return {
          iso,
          label: next.toLocaleDateString("es-MX", {
            weekday: "long",
            day: "numeric",
            month: "short",
          }),
          entry: info.scheduled[0],
        };
      }
    }
    return null;
  }, [todayIso, todayInfo.scheduled.length, activeWorkouts]);

  const selWeekday = new Date(`${selectedDate}T12:00:00`).getDay();
  const selInfo = getDayInfo(selectedDate, selWeekday);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
            Agenda Sincronizada
          </span>
          <h1 className="text-2xl font-extrabold text-white">Mi Calendario</h1>
          <p className="text-xs text-zinc-400">
            Qué te toca hoy, rutinas cumplidas del mes, citas y fecha de corte.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/student/appointments"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/[0.08] bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/20"
          >
            <CalendarDays className="h-3.5 w-3.5" />
            Mis Citas
          </Link>

          <div className="flex rounded-xl border border-white/[0.08] bg-[#060607] p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setViewMode("month")}
              className={`rounded-lg px-3 py-1.5 transition ${
                viewMode === "month"
                  ? "bg-emerald-500 text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Mensual
            </button>
            <button
              type="button"
              onClick={() => setViewMode("week")}
              className={`rounded-lg px-3 py-1.5 transition ${
                viewMode === "week"
                  ? "bg-emerald-500 text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Semanal
            </button>
          </div>
        </div>
      </div>

      {/* ¿Qué me toca hoy? Banner */}
      <section className="rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/[0.09] via-[#0e0f12] to-[#0e0f12] p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              <Flame className="h-3.5 w-3.5" />
              ¿Qué me toca hoy? ·{" "}
              {new Date(`${todayIso}T12:00:00`).toLocaleDateString("es-MX", {
                weekday: "long",
                day: "numeric",
                month: "short",
              })}
            </span>

            {todayInfo.scheduled.length > 0 ? (
              <div className="space-y-1">
                {todayInfo.scheduled.map((entry) => (
                  <div
                    key={`${entry.workout.id}-${entry.day.id}`}
                    className="flex flex-wrap items-center gap-2"
                  >
                    <p className="text-sm font-extrabold text-white sm:text-base">
                      {entry.workout.title} · {entry.day.title}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        entry.isPersonal
                          ? "border border-cyan-500/30 bg-cyan-500/10 text-cyan-300"
                          : "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                      }`}
                    >
                      {entry.isPersonal ? (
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
                    {entry.completedLog && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Concluida
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : todayInfo.completedCount > 0 ? (
              <p className="text-sm font-bold text-emerald-300">
                ¡Ya registraste {todayInfo.completedCount} sesión(es) hoy!
              </p>
            ) : (
              <div>
                <p className="text-sm font-bold text-white">
                  Hoy es día de descanso activo / recuperación
                </p>
                {nextUpcomingSession && (
                  <p className="mt-0.5 text-xs text-zinc-400">
                    Próximo entreno:{" "}
                    <span className="font-semibold capitalize text-zinc-200">
                      {nextUpcomingSession.label}
                    </span>{" "}
                    — {nextUpcomingSession.entry.workout.title} (
                    {nextUpcomingSession.entry.day.title})
                  </p>
                )}
              </div>
            )}
          </div>

          {todayInfo.scheduled.length > 0 ? (
            <Link
              href={`/student/workouts?source=${
                todayInfo.scheduled[0].isPersonal ? "personal" : "coach"
              }&workoutId=${todayInfo.scheduled[0].workout.id}&day=${
                todayInfo.scheduled[0].dayIndex
              }`}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-extrabold text-zinc-950 transition hover:bg-emerald-400"
            >
              {todayInfo.scheduled[0].completedLog
                ? "Revisar rutina de hoy"
                : "Abrir rutina de hoy"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <Link
              href="/student/workouts"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-4 text-xs font-semibold text-white transition hover:border-white/30"
            >
              Ver mis rutinas
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </section>

      {/* Monthly Summary Strip */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Sesiones del mes
          </p>
          <p className="mt-1 text-xl font-black tabular-nums text-emerald-400">
            {monthlyStats.sessionsCompleted}
          </p>
          <p className="text-[11px] text-zinc-500">
            {monthlyStats.trainedDays}{" "}
            {monthlyStats.trainedDays === 1 ? "día entrenado" : "días entrenados"}
          </p>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Programados
          </p>
          <p className="mt-1 text-xl font-black tabular-nums text-white">
            {monthlyStats.scheduledDaysInMonth}
          </p>
          <p className="text-[11px] text-zinc-500">días en este mes</p>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Adherencia
          </p>
          <p className="mt-1 text-xl font-black tabular-nums text-white">
            {monthlyStats.adherencePct !== null
              ? `${monthlyStats.adherencePct}%`
              : "—"}
          </p>
          <p className="text-[11px] text-zinc-500">desde tu asignación</p>
        </div>
      </div>

      {/* Legend — Styled Capsules */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
            <span className="h-1.5 w-3 rounded-full bg-emerald-400" />
            Cumplida
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-500/35 bg-zinc-500/15 px-2.5 py-0.5 text-[11px] font-medium text-zinc-200">
            <span className="h-1.5 w-3 rounded-full bg-zinc-400" />
            Programada
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/35 bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-medium text-cyan-300">
            <span className="h-1.5 w-3 rounded-full bg-cyan-400" />
            Cita
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
            <span className="h-1.5 w-3 rounded-full bg-amber-400" />
            Corte
          </span>
        </div>

        {primaryActiveWorkout &&
          (primaryActiveWorkout.start_date || primaryActiveWorkout.end_date) && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
              <Dumbbell className="h-3 w-3" />
              Vigencia:{" "}
              {primaryActiveWorkout.start_date
                ? formatRangeDate(primaryActiveWorkout.start_date)
                : "Inicio"}
              {" – "}
              {primaryActiveWorkout.end_date
                ? formatRangeDate(primaryActiveWorkout.end_date)
                : "Sin fin"}
            </span>
          )}
      </div>

      {/* Calendar Grid */}
      <div className="min-w-0 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-3 sm:p-4">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold capitalize text-white">
            {currentMonth.toLocaleDateString("es-MX", {
              month: "long",
              year: "numeric",
            })}
          </h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrevPeriod}
              aria-label={
                viewMode === "week" ? "Semana anterior" : "Mes anterior"
              }
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#060607] text-zinc-300 transition hover:border-emerald-500 hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleJumpToday}
              className="h-8 rounded-lg border border-white/[0.08] bg-[#060607] px-2.5 text-[11px] font-bold text-emerald-300 transition hover:border-emerald-500 hover:bg-[#0e0f12]"
            >
              Hoy
            </button>
            <button
              type="button"
              onClick={handleNextPeriod}
              aria-label={
                viewMode === "week" ? "Semana siguiente" : "Mes siguiente"
              }
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#060607] text-zinc-300 transition hover:border-emerald-500 hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-zinc-400">
          {WEEKDAY_HEADERS.map((h) => (
            <div key={h} className="py-1">
              {h}
            </div>
          ))}
        </div>

        <div className="mt-1 grid grid-cols-7 gap-1 sm:gap-1.5">
          {calendarDays.map((dayObj) => {
            const iso = toIsoDate(dayObj);
            const isCurrentMonth =
              dayObj.getMonth() === currentMonth.getMonth();
            const isSelected = iso === selectedDate;
            const isToday = iso === todayIso;
            const info = getDayInfo(iso, dayObj.getDay());
            const pendingScheduled = info.scheduled.filter(
              (s) => !s.completedLog
            ).length;

            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelectedDate(iso)}
                className={`flex flex-col items-start justify-between rounded-xl border p-1.5 text-left transition sm:p-2 ${
                  viewMode === "week"
                    ? "min-h-[82px] sm:min-h-[96px]"
                    : "min-h-[58px] sm:min-h-[78px]"
                } ${
                  isSelected
                    ? "border-emerald-400 bg-emerald-500/15"
                    : isToday
                    ? "border-emerald-500/60 bg-[#0e0f12]"
                    : "border-white/[0.08] bg-[#060607] hover:border-white/15"
                } ${!isCurrentMonth && viewMode === "month" ? "opacity-35" : ""}`}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className={`text-xs font-bold ${
                      isToday ? "text-emerald-400" : "text-zinc-200"
                    }`}
                  >
                    {dayObj.getDate()}
                  </span>
                </div>

                <div className="mt-1 flex w-full flex-col gap-1">
                  {info.completedCount > 0 && (
                    <span className="flex h-1.5 w-full items-center justify-center rounded-full bg-emerald-400 sm:h-auto sm:justify-start sm:border sm:border-emerald-500/40 sm:bg-emerald-500/15 sm:px-1.5 sm:py-0.5 sm:text-[10px] sm:font-semibold sm:text-emerald-300">
                      <span className="hidden truncate sm:inline">
                        Cumplida
                        {info.completedCount > 1
                          ? ` · ${info.completedCount}`
                          : ""}
                      </span>
                    </span>
                  )}
                  {pendingScheduled > 0 && (
                    <span className="flex h-1.5 w-full items-center justify-center rounded-full bg-zinc-400 sm:h-auto sm:justify-start sm:border sm:border-zinc-500/35 sm:bg-zinc-500/15 sm:px-1.5 sm:py-0.5 sm:text-[10px] sm:font-semibold sm:text-zinc-200">
                      <span className="hidden truncate sm:inline">
                        Entreno
                        {pendingScheduled > 1 ? ` · ${pendingScheduled}` : ""}
                      </span>
                    </span>
                  )}
                  {info.dayApts.length > 0 && (
                    <span className="flex h-1.5 w-full items-center justify-center rounded-full bg-cyan-400 sm:h-auto sm:justify-start sm:border sm:border-cyan-500/40 sm:bg-cyan-500/15 sm:px-1.5 sm:py-0.5 sm:text-[10px] sm:font-semibold sm:text-cyan-300">
                      <span className="hidden truncate sm:inline">
                        Cita
                        {info.dayApts.length > 1
                          ? ` · ${info.dayApts.length}`
                          : ""}
                      </span>
                    </span>
                  )}
                  {info.isExpirationDay && (
                    <span className="flex h-1.5 w-full items-center justify-center rounded-full bg-amber-400 sm:h-auto sm:justify-start sm:border sm:border-amber-500/40 sm:bg-amber-500/15 sm:px-1.5 sm:py-0.5 sm:text-[10px] sm:font-semibold sm:text-amber-300">
                      <span className="hidden truncate sm:inline">Corte</span>
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Interactive Panel */}
      <section className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold capitalize text-white">
            {new Date(`${selectedDate}T12:00:00`).toLocaleDateString("es-MX", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </h3>
          {selectedDate === todayIso && (
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
              Hoy
            </span>
          )}
        </div>

        {selInfo.isExpirationDay && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs">
            <div className="flex items-center gap-2 text-amber-200">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              <span>
                <strong>Fecha de corte:</strong> Vence tu{" "}
                {relation?.subscription_plan_name}.
              </span>
            </div>
            <Link
              href="/student/subscription"
              className="shrink-0 rounded-lg bg-amber-400 px-3 py-1.5 text-[11px] font-bold text-zinc-950"
            >
              Renovar
            </Link>
          </div>
        )}

        {/* Scheduled workouts for selected day */}
        {selInfo.scheduled.map((entry) => (
          <div
            key={`${entry.workout.id}-${entry.day.id}`}
            className={`flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center ${
              entry.completedLog
                ? "border-emerald-500/35 bg-emerald-500/[0.07]"
                : "border-white/[0.08] bg-[#060607]"
            }`}
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Dumbbell className="h-4 w-4 text-emerald-400" />
                <span className="text-xs font-bold text-white">
                  {entry.workout.title} · {entry.day.title}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    entry.isPersonal
                      ? "bg-cyan-500/15 text-cyan-300"
                      : "bg-emerald-500/15 text-emerald-300"
                  }`}
                >
                  {entry.isPersonal ? "Mi Rutina" : "Del Coach"}
                </span>
              </div>
              {entry.completedLog ? (
                <p className="flex items-center gap-1 text-xs font-semibold text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Rutina concluida ({entry.completedLog.exercises_completed}/
                  {entry.completedLog.total_exercises} ejercicios)
                </p>
              ) : (
                <p className="text-xs text-zinc-400">
                  {entry.day.exercises.length} ejercicios · ~
                  {entry.day.estimated_minutes || 55} min
                </p>
              )}
            </div>
            <Link
              href={`/student/workouts?source=${
                entry.isPersonal ? "personal" : "coach"
              }&workoutId=${entry.workout.id}&day=${entry.dayIndex}`}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-zinc-950 transition hover:bg-zinc-200"
            >
              {entry.completedLog ? "Ver Rutina" : "Abrir y Entrenar"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ))}

        {/* Extra completed sessions on selected day */}
        {selInfo.extraCompletedLogs.map((log) => (
          <div
            key={log.id}
            className="flex flex-col justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4 sm:flex-row sm:items-center"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span className="text-xs font-bold text-white">
                  {log.workout_title
                    ? `${log.workout_title} · ${log.workout_day_title}`
                    : log.workout_day_title || "Sesión completada"}
                </span>
              </div>
              <p className="text-xs font-semibold text-emerald-300">
                Sesión registrada ({log.exercises_completed}/{log.total_exercises}{" "}
                ejercicios)
              </p>
            </div>
            <Link
              href="/student/workouts"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-zinc-200"
            >
              Ver Rutina
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ))}

        {selInfo.scheduled.length === 0 &&
          selInfo.extraCompletedLogs.length === 0 && (
            <p className="rounded-xl border border-white/[0.08] bg-[#060607] p-3.5 text-xs text-zinc-400">
              Día de descanso activo / recuperación. ¡Aprovecha para cumplir tus
              macros e hidratación!
            </p>
          )}

        {selInfo.dayApts.map((apt) => (
          <div
            key={apt.id}
            className="rounded-xl border border-white/[0.08] bg-emerald-500/10 p-4 text-xs"
          >
            <p className="flex items-center gap-1.5 font-bold text-emerald-300">
              <CalendarDays className="h-4 w-4" />
              Cita con tu Coach: {apt.title}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-zinc-200">
              <Clock className="h-3.5 w-3.5 text-emerald-400" />
              {new Date(apt.scheduled_at).toLocaleTimeString("es-MX", {
                timeStyle: "short",
              })}
            </p>
            {apt.location_or_link && (
              <p className="mt-1 flex items-center gap-1.5 text-zinc-300">
                <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                {apt.location_or_link}
              </p>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
