"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  Lock,
  MapPin,
  Plus,
  XCircle,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { getPlanCapabilities } from "@/lib/saas-plans";
import {
  Button,
  ResponsiveModal,
  StepGuideCard,
  UI_INPUT,
} from "@/components/ui";

const WEEKDAY_HEADERS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

function toIsoDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function buildDefaultDateTimeForIso(isoDate: string) {
  return `${isoDate}T17:00`;
}

function CoachAgendaContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedStudent = searchParams.get("student");
  const shouldOpenModal =
    searchParams.get("new") === "true" || Boolean(preselectedStudent);

  const {
    coachProfile,
    students,
    workouts,
    workoutLogs,
    appointments,
    addAppointment,
    updateAppointmentStatus,
  } = useApp();

  const activeStudents = useMemo(
    () =>
      students.filter(
        (s) =>
          s.student_id &&
          (!coachProfile.id || s.coach_id === coachProfile.id)
      ),
    [students, coachProfile.id]
  );

  const capabilities = getPlanCapabilities(coachProfile.saas_plan_tier);
  const scheduledCount = appointments.filter(
    (a) => a.status === "scheduled"
  ).length;
  const appointmentLimitReached =
    capabilities.maxActiveAppointments !== null &&
    scheduledCount >= capabilities.maxActiveAppointments;

  // Calendar state
  const today = useMemo(() => new Date(), []);
  const todayIso = toIsoDate(today);
  const [currentMonth, setCurrentMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [viewMode, setViewMode] = useState<"month" | "week">("month");
  const [filterStudentId, setFilterStudentId] = useState<string>("all");

  // Modal & Form state
  const [modalOpen, setModalOpen] = useState(shouldOpenModal);
  const [studentId, setStudentId] = useState(
    preselectedStudent || activeStudents[0]?.student_id || ""
  );
  const [title, setTitle] = useState("Toma de Medidas Mensuales");
  const [dateTime, setDateTime] = useState(() => {
    const next = new Date();
    next.setDate(next.getDate() + 1);
    return buildDefaultDateTimeForIso(toIsoDate(next));
  });
  const [location, setLocation] = useState(
    `${coachProfile.brand_name || "Estudio"} — Consultorio`
  );
  const [notes, setNotes] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [showLimitAlert, setShowLimitAlert] = useState(false);

  useEffect(() => {
    if (!studentId && activeStudents[0]?.student_id) {
      setStudentId(activeStudents[0].student_id);
    }
  }, [activeStudents, studentId]);

  const openScheduleModal = (prefillIso?: string) => {
    setShowLimitAlert(false);
    if (prefillIso) {
      setDateTime(buildDefaultDateTimeForIso(prefillIso));
    }
    if (!studentId && activeStudents[0]?.student_id) {
      setStudentId(activeStudents[0].student_id);
    }
    setModalOpen(true);
  };

  const handleSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (appointmentLimitReached) {
      setShowLimitAlert(true);
      return;
    }
    setShowLimitAlert(false);
    const st = activeStudents.find((s) => s.student_id === studentId);
    if (!st || !st.student_id) return;

    addAppointment({
      coach_id: coachProfile.id,
      student_id: st.student_id,
      student_name: st.invited_name,
      title,
      scheduled_at: new Date(dateTime).toISOString(),
      location_or_link: location,
      status: "scheduled",
      notes,
    });

    const bookedIso = dateTime.split("T")[0];
    if (bookedIso) setSelectedDate(bookedIso);

    setNotes("");
    setModalOpen(false);
    setToast(
      `Cita agendada para ${st.invited_name}. Se envió notificación automática al alumno.`
    );
    setTimeout(() => setToast(null), 3500);
  };

  // Calendar Grid Helpers
  const calendarDays = useMemo(() => {
    if (viewMode === "week") {
      const base = new Date(`${selectedDate}T12:00:00`);
      const sunday = new Date(base);
      sunday.setDate(base.getDate() - base.getDay());
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(sunday);
        d.setDate(sunday.getDate() + i);
        return d;
      });
    }
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const first = new Date(year, month, 1);
    const start = new Date(first);
    start.setDate(first.getDate() - first.getDay());
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [currentMonth, selectedDate, viewMode]);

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
    setSelectedDate(todayIso);
    setCurrentMonth(new Date(today.getFullYear(), today.getMonth(), 1));
  };

  const visibleStudents =
    filterStudentId === "all"
      ? activeStudents
      : activeStudents.filter((s) => s.student_id === filterStudentId);

  const getDaySummary = (dateIso: string, weekday: number) => {
    const assigned: {
      studentId: string;
      name: string;
      dayTitle: string;
      completed: boolean;
    }[] = [];

    visibleStudents.forEach((st) => {
      if (!st.student_id) return;
      const w = workouts.find(
        (wk) =>
          wk.student_id === st.student_id &&
          wk.is_active &&
          (!coachProfile.id || wk.coach_id === coachProfile.id)
      );
      if (!w) return;

      const createdLocalIso = w.created_at
        ? (() => {
            const dt = new Date(w.created_at);
            return Number.isNaN(dt.getTime()) ? null : toIsoDate(dt);
          })()
        : null;
      const effectiveStart = w.start_date || createdLocalIso;
      if (effectiveStart && dateIso < effectiveStart) return;
      if (w.end_date && dateIso > w.end_date) return;

      const matchingDay = w.days.find((d) =>
        d.assigned_weekdays?.includes(weekday)
      );
      if (matchingDay) {
        const logged = workoutLogs.some(
          (l) => l.student_id === st.student_id && l.completed_date === dateIso
        );
        assigned.push({
          studentId: st.student_id,
          name: st.invited_name,
          dayTitle: matchingDay.title,
          completed: logged,
        });
      }
    });

    const dayApts = appointments.filter((a) => {
      const dt = new Date(a.scheduled_at);
      const aptIso = Number.isNaN(dt.getTime())
        ? a.scheduled_at.split("T")[0]
        : toIsoDate(dt);
      const matchSt =
        filterStudentId === "all" || a.student_id === filterStudentId;
      const matchCoach = !coachProfile.id || a.coach_id === coachProfile.id;
      return (
        aptIso === dateIso &&
        matchSt &&
        matchCoach &&
        a.status !== "cancelled"
      );
    });

    const expiring = visibleStudents.filter(
      (s) => (s.expires_at || s.next_billing_date) === dateIso
    );

    return { assigned, dayApts, expiring };
  };

  const selectedWeekday = new Date(`${selectedDate}T12:00:00`).getDay();
  const selectedDetails = getDaySummary(selectedDate, selectedWeekday);

  const sortedAppointments = useMemo(
    () =>
      [...appointments]
        .filter((a) =>
          filterStudentId === "all" ? true : a.student_id === filterStudentId
        )
        .sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at)),
    [appointments, filterStudentId]
  );

  return (
    <div className="space-y-5">
      {/* Header: Agenda & Primary CTA to open full modal */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            Agenda y Calendario
          </h1>
          <p className="mt-0.5 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            Visualiza citas, cumplimiento de rutinas y vencimientos desde un solo lugar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar por alumno"
            value={filterStudentId}
            onChange={(e) => setFilterStudentId(e.target.value)}
            className="h-9 rounded-xl border border-white/10 bg-[#0e0f12] px-3 text-xs font-medium text-white outline-none focus:border-emerald-500/60"
          >
            <option value="all">Todos los alumnos</option>
            {activeStudents.map((s) => (
              <option key={s.id} value={s.student_id || ""}>
                {s.invited_name}
              </option>
            ))}
          </select>

          <div className="flex rounded-xl border border-white/[0.08] bg-[#060607] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode("month")}
              className={`rounded-lg px-2.5 py-1 transition ${
                viewMode === "month"
                  ? "bg-white text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Mes
            </button>
            <button
              type="button"
              onClick={() => setViewMode("week")}
              className={`rounded-lg px-2.5 py-1 transition ${
                viewMode === "week"
                  ? "bg-white text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Semana
            </button>
          </div>

          <Button
            variant="emerald"
            size="sm"
            onClick={() => openScheduleModal(selectedDate)}
          >
            <Plus className="h-4 w-4" />
            Agendar cita
          </Button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {toast}
        </div>
      )}

      <StepGuideCard
        storageKey="coach_agenda"
        heading="Agenda en 3 pasos"
        steps={[
          {
            title: "Explora el calendario",
            description: "Toca cualquier día para ver citas y rutinas.",
            icon: <Clock className="h-4 w-4" />,
          },
          {
            title: "Agenda en 1 toque",
            description: "Abre el modal para elegir alumno, fecha y lugar.",
            icon: <CalendarPlus className="h-4 w-4" />,
          },
          {
            title: "Marca completada",
            description: "Cierra cada consulta para llevar tu historial.",
            icon: <CheckCircle2 className="h-4 w-4" />,
          },
        ]}
      />

      {/* Legend — Styled Capsules */}
      <div className="flex flex-wrap gap-1.5">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
          <span className="h-1.5 w-3 rounded-full bg-emerald-400" />
          Cumplió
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

      {/* Primary View: Calendar + Day Details */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Calendar Grid */}
        <div className="min-w-0 rounded-2xl border border-white/[0.08] bg-[#0e0f12] p-3 sm:p-4 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold capitalize text-white">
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
                className="h-8 rounded-lg border border-white/[0.08] bg-[#060607] px-2.5 text-[11px] font-semibold text-emerald-300 transition hover:border-emerald-500"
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

        {/* Synchronized Day Details */}
        <aside className="min-w-0 space-y-4 rounded-2xl border border-white/[0.08] bg-[#0e0f12] p-4 sm:p-5 lg:col-span-4">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                Detalle del Día
              </p>
              <h3 className="truncate text-base font-bold capitalize text-white">
                {new Date(`${selectedDate}T12:00:00`).toLocaleDateString(
                  "es-MX",
                  { weekday: "long", day: "numeric", month: "long" }
                )}
              </h3>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => openScheduleModal(selectedDate)}
            >
              <Plus className="h-3.5 w-3.5 text-emerald-400" />
              Cita
            </Button>
          </div>

          {selectedDetails.expiring.length > 0 && (
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-400">
                <AlertTriangle className="h-3.5 w-3.5" />
                Vencimientos
              </p>
              {selectedDetails.expiring.map((st) => (
                <Link
                  key={st.id}
                  href={`/coach/students/${st.student_id}?tab=subscription`}
                  className="block rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs transition hover:border-amber-400/50"
                >
                  <p className="font-bold text-white">{st.invited_name}</p>
                  <p className="text-amber-200">
                    Vence {st.subscription_plan_name} (${st.subscription_price})
                  </p>
                </Link>
              ))}
            </div>
          )}

          {selectedDetails.dayApts.length > 0 && (
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-cyan-400">
                <Clock className="h-3.5 w-3.5" />
                Citas del día ({selectedDetails.dayApts.length})
              </p>
              {selectedDetails.dayApts.map((apt) => (
                <div
                  key={apt.id}
                  role="link"
                  tabIndex={0}
                  onClick={() => router.push(`/coach/students/${apt.student_id}`)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      router.push(`/coach/students/${apt.student_id}`);
                    }
                  }}
                  className="cursor-pointer space-y-2 rounded-xl border border-cyan-500/25 bg-cyan-500/10 p-3 text-xs transition hover:border-cyan-400/50 active:scale-[0.99]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-white">{apt.title}</p>
                      <p className="text-cyan-200">
                        {apt.student_name} ·{" "}
                        {new Date(apt.scheduled_at).toLocaleTimeString("es-MX", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-zinc-400">
                        {apt.location_or_link}
                      </p>
                    </div>
                  </div>
                  {apt.status === "scheduled" && (
                    <div className="flex gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateAppointmentStatus(apt.id, "completed");
                        }}
                        className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/30"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Completar
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateAppointmentStatus(apt.id, "cancelled");
                        }}
                        className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-rose-500/15 px-2.5 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-500/25"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancelar
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
              <Dumbbell className="h-3.5 w-3.5 text-emerald-400" />
              Rutinas ({selectedDetails.assigned.length})
            </p>
            {selectedDetails.assigned.map((item) => {
              const isPastMissed = !item.completed && selectedDate < todayIso;
              return (
                <Link
                  key={`${item.studentId}-${item.dayTitle}`}
                  href={`/coach/students/${item.studentId}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#060607] p-3 transition hover:border-emerald-500/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-white">
                      {item.name}
                    </p>
                    <p className="truncate text-[11px] text-zinc-400">
                      {item.dayTitle}
                    </p>
                  </div>
                  {item.completed ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      Cumplió
                    </span>
                  ) : isPastMissed ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-300">
                      <XCircle className="h-3 w-3" />
                      Faltó
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                      Programada
                    </span>
                  )}
                </Link>
              );
            })}
            {selectedDetails.assigned.length === 0 &&
              selectedDetails.dayApts.length === 0 &&
              selectedDetails.expiring.length === 0 && (
                <p className="py-3 text-xs text-zinc-500">
                  Sin eventos registrados para este día. Toca{" "}
                  <strong className="text-zinc-300">+ Cita</strong> para programar una sesión.
                </p>
              )}
          </div>
        </aside>
      </div>

      {/* Appointments History / Upcoming List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">
            Historial y Próximas Citas ({sortedAppointments.length})
          </h2>
        </div>

        {sortedAppointments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/[0.08] bg-[#0e0f12]/40 p-8 text-center">
            <p className="text-sm font-semibold text-white">
              Sin citas registradas todavía
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              Toca &ldquo;Agendar cita&rdquo; para programar tu primera valoración o check-in.
            </p>
            <div className="mt-4 flex justify-center">
              <Button
                variant="emerald"
                size="sm"
                onClick={() => openScheduleModal(selectedDate)}
              >
                <CalendarPlus className="h-4 w-4" />
                Agendar primera cita
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {sortedAppointments.map((apt) => (
              <div
                key={apt.id}
                role="link"
                tabIndex={0}
                onClick={() => router.push(`/coach/students/${apt.student_id}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    router.push(`/coach/students/${apt.student_id}`);
                  }
                }}
                className="cursor-pointer rounded-2xl border border-white/[0.08] bg-[#0e0f12] p-4 transition hover:border-emerald-500/35 hover:bg-[#111317] active:scale-[0.99]"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                        {apt.student_name}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          apt.status === "scheduled"
                            ? "bg-amber-500/15 text-amber-300"
                            : apt.status === "completed"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-rose-500/15 text-rose-300"
                        }`}
                      >
                        {apt.status === "scheduled"
                          ? "Programada"
                          : apt.status === "completed"
                          ? "Completada"
                          : "Cancelada"}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-white sm:text-base">
                      {apt.title}
                    </h3>
                    <p className="flex items-center gap-1.5 text-xs text-zinc-400">
                      <Clock className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      {new Date(apt.scheduled_at).toLocaleString("es-MX", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                    <p className="flex items-center gap-1.5 text-xs text-zinc-400">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span className="truncate">{apt.location_or_link}</span>
                    </p>
                    {apt.notes && (
                      <p className="pt-1 text-xs text-zinc-300">{apt.notes}</p>
                    )}
                  </div>

                  {apt.status === "scheduled" && (
                    <div className="flex shrink-0 gap-1.5">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateAppointmentStatus(apt.id, "completed");
                        }}
                        className="!border-emerald-500/30 !bg-emerald-500/15 !text-emerald-300 hover:!bg-emerald-500/25"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Completar
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateAppointmentStatus(apt.id, "cancelled");
                        }}
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancelar
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Full-Screen Mobile / Modal Form: Nueva Cita */}
      <ResponsiveModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Nueva cita"
        subtitle="Programa una valoración presencial o check-in online"
        icon={
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <CalendarPlus className="h-4 w-4" />
          </span>
        }
        maxWidthClass="sm:max-w-lg"
        footer={
          <Button
            type="submit"
            form="coach-new-appointment-form"
            variant="primary"
            size="lg"
            fullWidth
            disabled={activeStudents.length === 0}
          >
            {activeStudents.length === 0
              ? "Activa un alumno primero"
              : "Confirmar y agendar cita"}
          </Button>
        }
      >
        <form
          id="coach-new-appointment-form"
          onSubmit={handleSchedule}
          className="space-y-4"
        >
          {showLimitAlert && appointmentLimitReached && (
            <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
              <p className="flex items-center gap-1.5 font-semibold text-amber-300">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                Límite alcanzado ({scheduledCount}/{capabilities.maxActiveAppointments} citas activas)
              </p>
              <p className="text-amber-200/85">
                Mejora a <strong>Coach Pro ($599 MXN/mes)</strong> para agendar citas ilimitadas.
              </p>
              <Link
                href="/coach/plans?tab=saas&reason=appointments"
                onClick={() => setModalOpen(false)}
                className="inline-flex h-8 items-center rounded-xl bg-emerald-500 px-3 text-xs font-bold text-[#0a0a0a] hover:bg-emerald-400"
              >
                Subir a Coach Pro →
              </Link>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Alumno *
            </label>
            <select
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className={UI_INPUT.select}
            >
              {activeStudents.length === 0 ? (
                <option value="">Sin alumnos activos</option>
              ) : (
                activeStudents.map((s) => (
                  <option key={s.id} value={s.student_id || ""}>
                    {s.invited_name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Motivo *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Toma de medidas mensuales"
              className={UI_INPUT.base}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Fecha y hora *
            </label>
            <input
              type="datetime-local"
              required
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              className={UI_INPUT.base}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Ubicación o enlace *
            </label>
            <input
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Consultorio o enlace de Meet / Zoom"
              className={UI_INPUT.base}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Notas previas (opcional)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Ropa ligera y 2h de ayuno."
              className={UI_INPUT.textarea}
            />
          </div>
        </form>
      </ResponsiveModal>
    </div>
  );
}

export default function CoachAgendaPage() {
  return (
    <Suspense
      fallback={
        <div className="py-10 text-center text-sm text-zinc-400">
          Cargando agenda...
        </div>
      }
    >
      <CoachAgendaContent />
    </Suspense>
  );
}
