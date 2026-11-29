"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  XCircle,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { getPlanCapabilities } from "@/lib/saas-plans";
import { Button, StepGuideCard, UI_INPUT } from "@/components/ui";

function CoachAgendaContent() {
  const searchParams = useSearchParams();
  const preselectedStudent = searchParams.get("student");

  const {
    coachProfile,
    students,
    appointments,
    addAppointment,
    updateAppointmentStatus,
  } = useApp();

  const activeStudents = students.filter((s) => s.student_id);
  const capabilities = getPlanCapabilities(coachProfile.saas_plan_tier);
  const scheduledCount = appointments.filter((a) => a.status === "scheduled").length;
  const appointmentLimitReached =
    capabilities.maxActiveAppointments !== null &&
    scheduledCount >= capabilities.maxActiveAppointments;

  const [studentId, setStudentId] = useState(
    preselectedStudent || activeStudents[0]?.student_id || ""
  );

  React.useEffect(() => {
    if (!studentId && activeStudents[0]?.student_id) {
      setStudentId(activeStudents[0].student_id);
    }
  }, [activeStudents, studentId]);

  const [title, setTitle] = useState("Toma de Medidas Mensuales");
  const [dateTime, setDateTime] = useState(() => {
    const next = new Date();
    next.setDate(next.getDate() + 2);
    next.setHours(17, 0, 0, 0);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(
      next.getDate()
    )}T${pad(next.getHours())}:${pad(next.getMinutes())}`;
  });
  const [location, setLocation] = useState(
    `${coachProfile.brand_name || "Estudio"} — Consultorio`
  );
  const [notes, setNotes] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [showLimitAlert, setShowLimitAlert] = useState(false);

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

    setNotes("");
    setToast(
      `Cita agendada para ${st.invited_name}. Se envió notificación automática al alumno.`
    );
    setTimeout(() => setToast(null), 3500);
  };

  const sorted = [...appointments].sort((a, b) =>
    b.scheduled_at.localeCompare(a.scheduled_at)
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
          Agenda
        </h1>
        <Link
          href="/coach/calendar"
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-[#0e0f12] px-3.5 text-xs font-semibold text-zinc-200 transition hover:border-white/25 hover:text-white"
        >
          <CalendarDays className="h-4 w-4 text-emerald-400" />
          Calendario
        </Link>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          {toast}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* New Appointment Form */}
        <form
          onSubmit={handleSchedule}
          className="min-w-0 space-y-4 rounded-2xl border border-white/[0.08] bg-[#0e0f12] p-4 sm:p-5 lg:col-span-5"
        >
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <CalendarPlus className="h-4 w-4 text-emerald-400" />
            Nueva cita
          </h2>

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
                className="inline-flex h-8 items-center rounded-xl bg-emerald-500 px-3 text-xs font-bold text-[#0a0a0a] hover:bg-emerald-400"
              >
                Subir a Coach Pro →
              </Link>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Alumno
            </label>
            <select
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className={UI_INPUT.select}
            >
              {activeStudents.map((s) => (
                <option key={s.id} value={s.student_id || ""}>
                  {s.invited_name}
                </option>
              ))}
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
              placeholder="Ej. Toma de medidas"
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
              Notas previas
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Ropa ligera y 2h de ayuno."
              className={UI_INPUT.textarea}
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            disabled={activeStudents.length === 0}
          >
            {activeStudents.length === 0
              ? "Activa un alumno primero"
              : "Agendar cita"}
          </Button>
        </form>

        {/* Appointments List */}
        <div className="min-w-0 space-y-3 lg:col-span-7">
          {sorted.length === 0 && (
            <div className="rounded-xl border border-dashed border-white/[0.08] bg-[#0e0f12]/40 p-8 text-center">
              <p className="text-sm font-bold text-white">
                Sin citas registradas todavía
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Usa el formulario para programar tu primera valoración o check-in.
              </p>
            </div>
          )}
          {sorted.map((apt) => (
            <div
              key={apt.id}
              className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                      {apt.student_name}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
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
                  <h3 className="text-base font-bold text-white">{apt.title}</h3>
                  <p className="flex items-center gap-1.5 text-xs text-zinc-400">
                    <Clock className="h-3.5 w-3.5 text-emerald-400" />
                    {new Date(apt.scheduled_at).toLocaleString("es-MX", {
                      dateStyle: "full",
                      timeStyle: "short",
                    })}
                  </p>
                  <p className="flex items-center gap-1.5 text-xs text-zinc-400">
                    <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                    {apt.location_or_link}
                  </p>
                  {apt.notes && (
                    <p className="pt-1 text-xs text-zinc-300">{apt.notes}</p>
                  )}
                </div>

                {apt.status === "scheduled" && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => updateAppointmentStatus(apt.id, "completed")}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/25"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Completar
                    </button>
                    <button
                      type="button"
                      onClick={() => updateAppointmentStatus(apt.id, "cancelled")}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-bold text-rose-300 hover:bg-rose-500/25"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancelar
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
      <StepGuideCard
        heading="Agenda en 3 pasos"
        steps={[
          {
            title: "Elige alumno y horario",
            description: "Selecciona fecha, hora y si será presencial o por videollamada.",
          },
          {
            title: "Notificación automática",
            description: "El alumno recibe el recordatorio y aparece en su calendario.",
          },
          {
            title: "Cierra o reprograma",
            description: "Marca la cita como completada al terminar la sesión.",
          },
        ]}
      />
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
