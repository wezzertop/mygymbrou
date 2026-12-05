"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  XCircle,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { getTimeZoneIsoDate } from "@/lib/date-utils";
import { StepGuideCard, StudentSelector } from "@/components/ui";

const WEEKDAY_HEADERS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

function toIsoDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

export default function CoachCalendarPage() {
  const { coachProfile, students, workouts, workoutLogs, appointments } = useApp();

  const activeStudents = students.filter(
    (s) => s.student_id && s.invite_status === "active"
  );
  const [selectedStudentId, setSelectedStudentId] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"month" | "week">("month");

  const todayIso = useMemo(
    () => getTimeZoneIsoDate(new Date(), "America/Mexico_City"),
    []
  );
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
    const now = new Date();
    setSelectedDate(toIsoDate(now));
    setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
  };

  const visibleStudents = useMemo(
    () =>
      selectedStudentId === "all"
        ? activeStudents
        : activeStudents.filter((s) => s.student_id === selectedStudentId),
    [activeStudents, selectedStudentId]
  );

  // Build calendar cells
  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const cells: Date[] = [];
    for (let i = 0; i < firstDay.getDay(); i++) {
      const d = new Date(year, month, 1 - (firstDay.getDay() - i));
      cells.push(d);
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
    if (viewMode === "week") {
      const selDateObj = new Date(`${selectedDate}T12:00:00`);
      const weekStart = new Date(selDateObj);
      weekStart.setDate(selDateObj.getDate() - selDateObj.getDay());
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(weekStart);
        d.setDate(weekStart.getDate() + i);
        return d;
      });
    }
    return cells;
  }, [currentMonth, viewMode, selectedDate]);

  const getDaySummary = (dateIso: string, weekday: number) => {
    const assigned: {
      studentId: string;
      name: string;
      dayTitle: string;
      completed: boolean;
      summary?: string;
    }[] = [];

    visibleStudents.forEach((st) => {
      if (!st.student_id) return;
      const w = workouts.find(
        (wk) =>
          wk.student_id === st.student_id &&
          wk.is_active &&
          (!coachProfile.id || wk.coach_id === coachProfile.id)
      );

      const studentDayLog = workoutLogs.find(
        (l) => l.student_id === st.student_id && l.completed_date === dateIso
      );

      let matchedScheduled = false;
      if (w) {
        // Respetar estrictamente la vigencia de la rutina: nunca marcar días previos al inicio o creación
        const createdLocalIso = w.created_at
          ? (() => {
              const dt = new Date(w.created_at);
              return Number.isNaN(dt.getTime())
                ? null
                : getTimeZoneIsoDate(dt, "America/Mexico_City");
            })()
          : null;
        const effectiveStart = w.start_date || createdLocalIso;
        const inRange =
          (!effectiveStart || dateIso >= effectiveStart) &&
          (!w.end_date || dateIso <= w.end_date);

        if (inRange) {
          const matchingDay = w.days.find((d) =>
            d.assigned_weekdays?.includes(weekday)
          );
          if (matchingDay) {
            matchedScheduled = true;
            assigned.push({
              studentId: st.student_id,
              name: st.invited_name,
              dayTitle: matchingDay.title,
              completed: Boolean(studentDayLog),
              summary: studentDayLog
                ? `${studentDayLog.exercises_completed}/${studentDayLog.total_exercises} ej.`
                : undefined,
            });
          }
        }
      }

      // Si el alumno entrenó y concluyó rutina en un día no programado, mostrarlo también como cumplido
      if (!matchedScheduled && studentDayLog) {
        assigned.push({
          studentId: st.student_id,
          name: st.invited_name,
          dayTitle: studentDayLog.workout_title
            ? `${studentDayLog.workout_title} · ${studentDayLog.workout_day_title}`
            : studentDayLog.workout_day_title || "Sesión extra completada",
          completed: true,
          summary: `${studentDayLog.exercises_completed}/${studentDayLog.total_exercises} ej.`,
        });
      }
    });

    const dayApts = appointments.filter((a) => {
      const dt = new Date(a.scheduled_at);
      const aptIso = Number.isNaN(dt.getTime())
        ? a.scheduled_at.split("T")[0]
        : toIsoDate(dt);
      const matchSt =
        selectedStudentId === "all" || a.student_id === selectedStudentId;
      const matchCoach = !coachProfile.id || a.coach_id === coachProfile.id;
      return aptIso === dateIso && matchSt && matchCoach && a.status !== "cancelled";
    });

    const expiring = visibleStudents.filter(
      (s) => (s.expires_at || s.next_billing_date) === dateIso
    );

    return { assigned, dayApts, expiring };
  };

  const selectedWeekday = new Date(`${selectedDate}T12:00:00`).getDay();
  const selectedDetails = getDaySummary(selectedDate, selectedWeekday);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            Calendario Operativo
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            Supervisa cumplimiento de rutinas, citas y alertas de vencimiento.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/coach/agenda"
            className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20"
          >
            <Calendar className="h-3.5 w-3.5" />
            Agenda
          </Link>
          <StudentSelector
            value={selectedStudentId}
            onChange={setSelectedStudentId}
            allowAll
            allLabel="Todos los alumnos"
            compact
            className="min-w-[160px] flex-1 sm:w-52 sm:flex-none"
            options={activeStudents.map((s) => ({
              value: s.student_id || "",
              label: s.invited_name,
              subtitle: s.subscription_plan_name,
              avatarUrl: s.avatar_url,
            }))}
          />

          <div className="flex rounded-xl border border-white/[0.08] bg-[#060607] p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setViewMode("month")}
              className={`rounded-lg px-3 py-1 ${
                viewMode === "month"
                  ? "bg-white text-zinc-950"
                  : "text-zinc-400"
              }`}
            >
              Mensual
            </button>
            <button
              type="button"
              onClick={() => setViewMode("week")}
              className={`rounded-lg px-3 py-1 ${
                viewMode === "week"
                  ? "bg-white text-zinc-950"
                  : "text-zinc-400"
              }`}
            >
              Semanal
            </button>
          </div>
        </div>
      </div>

      <StepGuideCard
        storageKey="coach_calendar"
        heading="Tu calendario en 3 pasos"
        steps={[
          {
            title: "Lee las cápsulas",
            description: "Verde cumplió · Gris programada · Azul cita · Ámbar corte.",
            icon: <Calendar className="h-4 w-4" />,
          },
          {
            title: "Toca cualquier día",
            description: "Sincroniza al instante el panel Detalle del Día.",
            icon: <CheckCircle2 className="h-4 w-4" />,
          },
          {
            title: "Filtra por alumno",
            description: "Revisa el cumplimiento individual en segundos.",
            icon: <Dumbbell className="h-4 w-4" />,
          },
        ]}
      />

      {/* Legend — Styled Capsules */}
      <div className="flex flex-wrap gap-1.5">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
          <span className="h-1.5 w-3 rounded-full bg-emerald-400" />
          Cumplió rutina
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-500/35 bg-zinc-500/15 px-2.5 py-0.5 text-[11px] font-medium text-zinc-200">
          <span className="h-1.5 w-3 rounded-full bg-zinc-400" />
          Programada
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-medium text-rose-300">
          <span className="h-1.5 w-3 rounded-full bg-rose-400" />
          Faltó
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/35 bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-medium text-cyan-300">
          <span className="h-1.5 w-3 rounded-full bg-cyan-400" />
          Cita
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
          <span className="h-1.5 w-3 rounded-full bg-amber-400" />
          Vencimiento
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Calendar Grid */}
        <div className="min-w-0 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-3 sm:p-4 lg:col-span-8">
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
                aria-label={viewMode === "week" ? "Semana anterior" : "Mes anterior"}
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
                aria-label={viewMode === "week" ? "Semana siguiente" : "Mes siguiente"}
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
              const { assigned, dayApts, expiring } = getDaySummary(
                iso,
                dayObj.getDay()
              );
              const completedCnt = assigned.filter((a) => a.completed).length;
              const scheduledCnt =
                iso >= todayIso
                  ? assigned.filter((a) => !a.completed).length
                  : 0;
              const missedCnt =
                iso < todayIso
                  ? assigned.filter((a) => !a.completed).length
                  : 0;

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelectedDate(iso)}
                  className={`flex flex-col items-start justify-between rounded-xl border p-1.5 text-left transition sm:p-2 ${
                    viewMode === "week"
                      ? "min-h-[84px] sm:min-h-[104px]"
                      : "min-h-[60px] sm:min-h-[82px]"
                  } ${
                    isSelected
                      ? "border-emerald-400 bg-emerald-500/15"
                      : isToday
                      ? "border-emerald-500/50 bg-[#0e0f12]"
                      : "border-white/[0.08] bg-[#060607] hover:border-white/15"
                  } ${!isCurrentMonth && viewMode === "month" ? "opacity-35" : ""}`}
                >
                  <span
                    className={`text-xs font-bold ${
                      isToday ? "text-emerald-400" : "text-zinc-200"
                    }`}
                  >
                    {dayObj.getDate()}
                  </span>

                  <div className="mt-1 flex w-full flex-col gap-1">
                    {completedCnt > 0 && (
                      <span className="flex h-1.5 w-full items-center justify-center rounded-full bg-emerald-400 sm:h-auto sm:justify-start sm:border sm:border-emerald-500/40 sm:bg-emerald-500/15 sm:px-1.5 sm:py-0.5 sm:text-[10px] sm:font-semibold sm:text-emerald-300">
                        <span className="hidden truncate sm:inline">
                          Cumplió · {completedCnt}
                        </span>
                      </span>
                    )}
                    {scheduledCnt > 0 && (
                      <span className="flex h-1.5 w-full items-center justify-center rounded-full bg-zinc-400 sm:h-auto sm:justify-start sm:border sm:border-zinc-500/35 sm:bg-zinc-500/15 sm:px-1.5 sm:py-0.5 sm:text-[10px] sm:font-semibold sm:text-zinc-200">
                        <span className="hidden truncate sm:inline">
                          Prog · {scheduledCnt}
                        </span>
                      </span>
                    )}
                    {missedCnt > 0 && (
                      <span className="flex h-1.5 w-full items-center justify-center rounded-full bg-rose-400 sm:h-auto sm:justify-start sm:border sm:border-rose-500/40 sm:bg-rose-500/15 sm:px-1.5 sm:py-0.5 sm:text-[10px] sm:font-semibold sm:text-rose-300">
                        <span className="hidden truncate sm:inline">
                          Faltó · {missedCnt}
                        </span>
                      </span>
                    )}
                    {dayApts.length > 0 && (
                      <span className="flex h-1.5 w-full items-center justify-center rounded-full bg-cyan-400 sm:h-auto sm:justify-start sm:border sm:border-cyan-500/40 sm:bg-cyan-500/15 sm:px-1.5 sm:py-0.5 sm:text-[10px] sm:font-semibold sm:text-cyan-300">
                        <span className="hidden truncate sm:inline">
                          Cita · {dayApts.length}
                        </span>
                      </span>
                    )}
                    {expiring.length > 0 && (
                      <span className="flex h-1.5 w-full items-center justify-center rounded-full bg-amber-400 sm:h-auto sm:justify-start sm:border sm:border-amber-500/40 sm:bg-amber-500/15 sm:px-1.5 sm:py-0.5 sm:text-[10px] sm:font-semibold sm:text-amber-300">
                        <span className="hidden truncate sm:inline">
                          Vence · {expiring.length}
                        </span>
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Operational Details */}
        <aside className="min-w-0 space-y-4 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-4 sm:p-5 lg:col-span-4">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <div>
              <p className="text-[11px] font-semibold uppercase text-emerald-400">
                Detalle del Día
              </p>
              <h3 className="text-base font-bold capitalize text-white">
                {new Date(`${selectedDate}T12:00:00`).toLocaleDateString(
                  "es-MX",
                  { weekday: "long", day: "numeric", month: "long" }
                )}
              </h3>
            </div>
            <Link
              href="/coach/agenda?new=true"
              className="rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-[11px] font-bold text-emerald-300 hover:bg-white/[0.12]"
            >
              + Cita
            </Link>
          </div>

          {/* Expiring Plans */}
          {selectedDetails.expiring.length > 0 && (
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
                <AlertTriangle className="h-3.5 w-3.5" />
                Vencimientos de Plan
              </p>
              {selectedDetails.expiring.map((st) => (
                <Link
                  key={st.id}
                  href={`/coach/students/${st.student_id}?tab=subscription`}
                  className="block rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs"
                >
                  <p className="font-bold text-white">{st.invited_name}</p>
                  <p className="text-amber-200">
                    Vence {st.subscription_plan_name} (${st.subscription_price})
                  </p>
                </Link>
              ))}
            </div>
          )}

          {/* Appointments */}
          {selectedDetails.dayApts.length > 0 && (
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                <Calendar className="h-3.5 w-3.5" />
                Citas Programadas
              </p>
              {selectedDetails.dayApts.map((apt) => (
                <Link
                  key={apt.id}
                  href={`/coach/students/${apt.student_id}`}
                  className="block rounded-xl border border-white/[0.08] bg-emerald-500/10 p-3 text-xs transition hover:border-emerald-500/35 hover:bg-emerald-500/15"
                >
                  <p className="font-bold text-white">{apt.student_name}</p>
                  <p className="text-cyan-200">{apt.title}</p>
                  <p className="mt-1 flex items-center gap-1 text-[11px] text-zinc-300">
                    <Clock className="h-3 w-3" />
                    {new Date(apt.scheduled_at).toLocaleTimeString("es-MX", {
                      timeStyle: "short",
                    })}
                  </p>
                </Link>
              ))}
            </div>
          )}

          {/* Routine Adherence */}
          <div className="space-y-2">
            <p className="flex items-center gap-1.5 text-xs font-bold text-zinc-200">
              <Dumbbell className="h-3.5 w-3.5 text-emerald-400" />
              Cumplimiento de Rutinas ({selectedDetails.assigned.length})
            </p>
            {selectedDetails.assigned.map((item) => {
              const isPastMissed = !item.completed && selectedDate < todayIso;
              return (
                <Link
                  key={`${item.studentId}-${item.dayTitle}`}
                  href={`/coach/students/${item.studentId}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#060607] p-3 text-xs transition hover:border-white/25"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-white">{item.name}</p>
                    <p className="truncate text-[11px] text-zinc-400">
                      {item.dayTitle}
                    </p>
                  </div>
                  {item.completed ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      Cumplió{item.summary ? ` · ${item.summary}` : ""}
                    </span>
                  ) : isPastMissed ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                      <XCircle className="h-3 w-3" />
                      Faltó
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-zinc-300">
                      Programada
                    </span>
                  )}
                </Link>
              );
            })}
            {selectedDetails.assigned.length === 0 && (
              <p className="text-xs text-zinc-500">
                Sin rutinas programadas para este día.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
