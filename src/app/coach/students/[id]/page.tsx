"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  Activity,
  AlertCircle,
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Dumbbell,
  Eye,
  FileDown,
  FileText,
  MessageCircle,
  Plus,
  Save,
  Share2,
  ShieldCheck,
  Target,
  UserMinus,
  Utensils,
  X,
  XCircle,
} from "lucide-react";
import { getDaysRemaining, useApp } from "@/context/AppContext";
import { getPlanCapabilities, getSaasPlanById } from "@/lib/saas-plans";
import { ProgressCharts } from "@/components/ProgressCharts";
import { SubscriptionStatus } from "@/types/database";
import {
  VerificationStatusPill,
  VerifiedPersonBadge,
} from "@/components/VerificationBadge";
import { FollowButton } from "@/components/FollowButton";
import { ProfileAvatarWithStatus } from "@/components/ProfileAvatarWithStatus";
import {
  buildFriendlyShareSummary,
  buildWhatsAppShareUrl,
  exportStudentPdf,
  PdfExportSection,
} from "@/lib/pdf-export";
import { StudentClinicalRecordTab } from "@/components/StudentClinicalRecordTab";
import { Button, IconButton, ResponsiveModal, UI_INPUT, buttonClasses } from "@/components/ui";
import { getLocalIsoDate } from "@/lib/date-utils";

type TabKey = "clinical" | "assessment" | "workout" | "diet" | "appointments" | "subscription";

function DeltaBadge({
  current,
  previous,
  unit,
  lowerIsBetter = false,
}: {
  current?: number | null;
  previous?: number | null;
  unit: string;
  lowerIsBetter?: boolean;
}) {
  if (current == null || previous == null) return null;
  const diff = Number((current - previous).toFixed(1));
  if (diff === 0)
    return <span className="text-[11px] text-zinc-400">Sin cambio</span>;

  const isPositive = lowerIsBetter ? diff < 0 : diff > 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[11px] font-bold ${
        isPositive ? "text-emerald-400" : "text-amber-400"
      }`}
    >
      {diff > 0 ? (
        <ArrowUpRight className="h-3 w-3" />
      ) : (
        <ArrowDownRight className="h-3 w-3" />
      )}
      {diff > 0 ? `+${diff}` : diff} {unit}
    </span>
  );
}

export default function Student360Page() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const studentId = params.id;

  const {
    coachProfile,
    students,
    studentRecords,
    studentGoals,
    subscriptionPlans,
    assessments,
    appointments,
    workouts,
    workoutLogs,
    exerciseProgressLogs,
    nutritionPlans,
    exerciseLibrary,
    addAssessment,
    updateStudentRecord,
    assignWorkoutToStudent,
    assignNutritionToStudent,
    assignSubscriptionPlanToStudent,
    updateStudentSubscription,
    endStudentCoaching,
    reviewStudentVerification,
  } = useApp();

  const [showIdPreview, setShowIdPreview] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(
    searchParams.get("share") === "true"
  );
  const [endModalOpen, setEndModalOpen] = useState(false);
  const [endReason, setEndReason] = useState("");

  const initialTab = (searchParams.get("tab") as TabKey) || "assessment";
  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);
  const [showNewForm, setShowNewForm] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const student = students.find(
    (s) => s.student_id === studentId || s.id === studentId
  );

  const studentRecord = useMemo(
    () =>
      student
        ? studentRecords.find(
            (r) =>
              r.coach_student_id === student.id ||
              (r.coach_id === student.coach_id &&
                ((student.student_id && r.student_id === student.student_id) ||
                  r.invited_email.toLowerCase() ===
                    student.invited_email.toLowerCase()))
          )
        : undefined,
    [student, studentRecords]
  );

  const resolvedStudentId = student?.student_id || studentId;

  const studentGoal = studentGoals.find(
    (g) => g.student_id === resolvedStudentId
  );
  const daysRemaining = getDaysRemaining(
    student?.expires_at || student?.next_billing_date
  );
  const [selectedPlanId, setSelectedPlanId] = useState(
    student?.plan_id || subscriptionPlans[0]?.id || ""
  );

  React.useEffect(() => {
    if (student?.plan_id) {
      setSelectedPlanId(student.plan_id);
    } else if (!selectedPlanId && subscriptionPlans[0]?.id) {
      setSelectedPlanId(subscriptionPlans[0].id);
    }
  }, [student?.plan_id, subscriptionPlans, selectedPlanId]);

  const [planStartDate, setPlanStartDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [subscriptionModalOpen, setSubscriptionModalOpen] = useState(false);
  const [subscriptionModalMode, setSubscriptionModalMode] = useState<
    "package" | "manual"
  >("package");

  const studentAssessments = useMemo(
    () =>
      assessments
        .filter((a) => a.student_id === resolvedStudentId)
        .sort((a, b) => b.assessment_date.localeCompare(a.assessment_date)),
    [assessments, resolvedStudentId]
  );

  const studentWorkoutLogs = useMemo(
    () =>
      workoutLogs
        .filter((l) => l.student_id === resolvedStudentId)
        .sort((a, b) => b.completed_date.localeCompare(a.completed_date)),
    [workoutLogs, resolvedStudentId]
  );

  const studentExerciseLoads = useMemo(() => {
    const mine = exerciseProgressLogs
      .filter(
        (l) =>
          l.student_id === resolvedStudentId &&
          (Boolean(l.weight_used?.trim()) || l.completed_sets > 0)
      )
      .sort((a, b) => b.completed_date.localeCompare(a.completed_date));
    const seen = new Set<string>();
    const out = [];
    for (const row of mine) {
      const k = row.workout_exercise_id || row.exercise_name.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(row);
      if (out.length >= 8) break;
    }
    return out;
  }, [exerciseProgressLogs, resolvedStudentId]);

  const latest = studentAssessments[0];
  const previous = studentAssessments[1];

  const activeWorkout = workouts.find(
    (w) =>
      w.student_id === resolvedStudentId &&
      w.is_active &&
      (!coachProfile.id || w.coach_id === coachProfile.id)
  );
  const workoutTemplates = workouts.filter((w) => w.is_template);

  const activeDiet = nutritionPlans.find(
    (n) =>
      n.student_id === resolvedStudentId &&
      n.is_active &&
      (!coachProfile.id || n.coach_id === coachProfile.id)
  );
  const dietTemplates = nutritionPlans.filter((n) => n.is_template);
  const studentAppointments = useMemo(
    () =>
      appointments.filter(
        (a) =>
          a.student_id === resolvedStudentId &&
          (!coachProfile.id || a.coach_id === coachProfile.id)
      ),
    [appointments, resolvedStudentId, coachProfile.id]
  );

  const handleExportPdf = async (section: PdfExportSection) => {
    if (!student) return;
    setExportModalOpen(false);
    showToast("Preparando reporte PDF con imágenes embebidas...");
    await exportStudentPdf({
      section,
      coach: coachProfile,
      student,
      record: studentRecord,
      workout: activeWorkout,
      diet: activeDiet,
      assessments: studentAssessments,
      appointments: studentAppointments,
      exerciseLibrary,
    });
    showToast("Reporte PDF con imágenes generado y listo para imprimir o descargar.");
  };

  const handleShareFriendly = async (viaWhatsApp = false) => {
    if (!student) return;
    const text = buildFriendlyShareSummary({
      section: "full",
      coach: coachProfile,
      student,
      record: studentRecord,
      workout: activeWorkout,
      diet: activeDiet,
      assessments: studentAssessments,
      appointments: studentAppointments,
      exerciseLibrary,
    });
    if (viaWhatsApp) {
      const targetPhone =
        student.invited_phone || student.phone || studentRecord?.phone;
      window.open(
        buildWhatsAppShareUrl(text, targetPhone),
        "_blank",
        "noopener,noreferrer"
      );
      return;
    }
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `Resumen de ${student.invited_name} — MiGymBrou`,
          text,
        });
        return;
      } catch {
        // user cancelled or fallback to clipboard
      }
    }
    navigator.clipboard?.writeText(text);
    showToast("Resumen copiado. Ya puedes pegarlo y enviarlo a tu alumno.");
  };

  // Assessment form state
  const [form, setForm] = useState({
    assessment_date: getLocalIsoDate(),
    weight_kg: latest?.weight_kg?.toString() || "62.0",
    height_cm: latest?.height_cm?.toString() || "165",
    body_fat_percentage: latest?.body_fat_percentage?.toString() || "",
    muscle_mass_kg: latest?.muscle_mass_kg?.toString() || "",
    chest_cm: latest?.chest_cm?.toString() || "",
    back_width_cm: latest?.back_width_cm?.toString() || "",
    waist_cm: latest?.waist_cm?.toString() || "",
    abdomen_cm: latest?.abdomen_cm?.toString() || "",
    hip_cm: latest?.hip_cm?.toString() || "",
    bicep_left_cm: latest?.bicep_left_cm?.toString() || "",
    bicep_right_cm: latest?.bicep_right_cm?.toString() || "",
    thigh_left_cm: latest?.thigh_left_cm?.toString() || "",
    thigh_right_cm: latest?.thigh_right_cm?.toString() || "",
    calf_cm: latest?.calf_cm?.toString() || "",
    goal_tag: latest?.goal_tag || "Recomposición",
    coach_analysis_notes: "",
  });

  // Subscription edit state
  const [subPlan, setSubPlan] = useState(
    student?.subscription_plan_name || "Plan Transformación 360°"
  );
  const [subPrice, setSubPrice] = useState(
    String(student?.subscription_price || 1200)
  );
  const [subStatus, setSubStatus] = useState<SubscriptionStatus>(
    student?.subscription_status || "active"
  );
  const [subDate, setSubDate] = useState(
    student?.next_billing_date || "2026-12-15"
  );

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  if (!student) {
    return (
      <div className="space-y-4 py-10 text-center">
        <p className="text-zinc-400">No encontramos este expediente.</p>
        <Link
          href="/coach/students"
          className="inline-block rounded-xl bg-white text-zinc-950 px-4 py-2 text-xs font-bold text-zinc-950"
        >
          Volver a Alumnos
        </Link>
      </div>
    );
  }

  const num = (v: string) => (v.trim() === "" ? undefined : Number(v));

  const handleSaveAssessment = (e: React.FormEvent) => {
    e.preventDefault();
    const caps = getPlanCapabilities(coachProfile.saas_plan_tier);
    const currentMonthKey = (form.assessment_date || getLocalIsoDate()).slice(0, 7);
    const assessmentsThisMonth = studentAssessments.filter(
      (a) => a.assessment_date.slice(0, 7) === currentMonthKey
    ).length;
    if (
      caps.maxAssessmentsPerStudentPerMonth !== null &&
      assessmentsThisMonth >= caps.maxAssessmentsPerStudentPerMonth
    ) {
      const planInfo = getSaasPlanById(coachProfile.saas_plan_tier);
      showToast(
        `Límite alcanzado: tu plan ${planInfo.name} permite ${caps.maxAssessmentsPerStudentPerMonth} evaluación por alumno al mes. Sube a Coach Pro ($599 MXN/mes) para evaluaciones ilimitadas.`
      );
      return;
    }
    addAssessment({
      student_id: resolvedStudentId,
      coach_id: coachProfile.id,
      assessment_date: form.assessment_date,
      weight_kg: Number(form.weight_kg) || 60,
      height_cm: num(form.height_cm),
      body_fat_percentage: num(form.body_fat_percentage),
      muscle_mass_kg: num(form.muscle_mass_kg),
      chest_cm: num(form.chest_cm),
      back_width_cm: num(form.back_width_cm),
      waist_cm: num(form.waist_cm),
      abdomen_cm: num(form.abdomen_cm),
      hip_cm: num(form.hip_cm),
      bicep_left_cm: num(form.bicep_left_cm),
      bicep_right_cm: num(form.bicep_right_cm),
      thigh_left_cm: num(form.thigh_left_cm),
      thigh_right_cm: num(form.thigh_right_cm),
      calf_cm: num(form.calf_cm),
      goal_tag: form.goal_tag,
      coach_analysis_notes:
        form.coach_analysis_notes ||
        "Evaluación registrada con progreso constante.",
      progress_photos: [],
    });
    setShowNewForm(false);
    setForm((prev) => ({ ...prev, coach_analysis_notes: "" }));
    showToast("Evaluación guardada y notificación enviada al alumno.");
  };

  const handleSaveSubscription = (e: React.FormEvent) => {
    e.preventDefault();
    updateStudentSubscription(student.id, {
      subscription_plan_name: subPlan,
      subscription_price: Number(subPrice) || 0,
      subscription_status: subStatus,
      next_billing_date: subDate,
    });
    showToast("Suscripción actualizada correctamente.");
  };

  return (
    <div className="space-y-6">
      {/* Back + Header */}
      <div className="space-y-4">
        {/* Unified Top Navigation & Quiet Utility Actions */}
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/coach/students"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl px-2 text-xs font-medium text-zinc-400 transition hover:bg-white/[0.05] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Alumnos</span>
          </Link>

          <div className="flex items-center gap-1.5">
            {student.student_id && (
              <FollowButton
                targetUserId={student.student_id}
                actorRole="coach"
                size="sm"
              />
            )}
            {student.invite_status !== "finalizado" &&
              student.invite_status !== "inactive" && (
                <IconButton
                  label="Finalizar asesoramiento"
                  variant="ghost"
                  size="icon"
                  className="border border-white/10 bg-white/[0.03] hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
                  onClick={() => {
                    setEndReason("");
                    setEndModalOpen(true);
                  }}
                >
                  <UserMinus className="h-4 w-4" />
                </IconButton>
              )}
          </div>
        </div>

        {/* Clean Unified Student Profile Card */}
        <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0e0f12] p-4 sm:p-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-center gap-3.5">
              <ProfileAvatarWithStatus
                userId={student.student_id}
                name={student.invited_name}
                avatarUrl={student.avatar_url}
                viewerRole="coach"
                size="lg"
                profileActionLabel="Ver ficha clínica"
                onOpenProfile={() => setActiveTab("clinical")}
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-lg font-bold tracking-tight text-white sm:text-2xl">
                    {student.invited_name}
                  </h1>
                  <VerifiedPersonBadge verified={student.is_verified_identity} />
                  {!student.is_verified_identity && (
                    <VerificationStatusPill
                      status={student.verification_status || "unverified"}
                    />
                  )}
                </div>
                <p className="truncate text-xs text-zinc-400">{student.invited_email}</p>
                <p className="mt-1 truncate text-xs font-medium text-emerald-400">
                  {student.fitness_goal || "Plan Personalizado"}
                </p>
              </div>
            </div>

            {/* Strategic Unified 3-Button Action Bar — Equal Spacing & Thumb Friendly */}
            <div className="grid grid-cols-3 gap-2.5 sm:flex sm:shrink-0 sm:items-center sm:gap-2">
              <Button
                variant="primary"
                size="sm"
                className="h-10 w-full min-w-0 px-2 sm:w-auto sm:px-4"
                onClick={() => {
                  setActiveTab("assessment");
                  setShowNewForm(true);
                }}
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Medición</span>
              </Button>
              <Link
                href={`/coach/agenda?student=${studentId}`}
                className={buttonClasses({
                  variant: "secondary",
                  size: "sm",
                  className: "h-10 w-full min-w-0 px-2 sm:w-auto sm:px-4",
                })}
              >
                <Calendar className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span className="truncate sm:hidden">Cita</span>
                <span className="hidden sm:inline">Agendar Cita</span>
              </Link>
              <Button
                variant="secondary"
                size="sm"
                className="h-10 w-full min-w-0 px-2 sm:w-auto sm:px-4"
                onClick={() => setExportModalOpen(true)}
              >
                <Share2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span className="truncate">Compartir</span>
              </Button>
            </div>
          </div>
        </div>

        {/* Export PDF & Friendly Share Modal */}
        <ResponsiveModal
          open={exportModalOpen}
          onClose={() => setExportModalOpen(false)}
          title="Reportes y Exportación PDF"
          subtitle={`Reportes limpios de ${student.invited_name}`}
          maxWidthClass="sm:max-w-md"
          fullScreenMobile={false}
          footer={
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="emerald"
                size="md"
                onClick={() => handleShareFriendly(true)}
              >
                <Share2 className="h-4 w-4" />
                WhatsApp
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={() => handleShareFriendly(false)}
              >
                <Share2 className="h-4 w-4 text-emerald-400" />
                Copiar
              </Button>
            </div>
          }
        >
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => handleExportPdf("full")}
              className="flex w-full items-center justify-between gap-3 rounded-xl border border-emerald-500/45 bg-emerald-500/10 px-4 py-3 text-left transition hover:bg-emerald-500/20"
            >
              <div>
                <p className="text-xs font-bold text-emerald-300">
                  1. Reporte Integral del Expediente (PDF)
                </p>
                <p className="text-[11px] text-zinc-300">
                  Ficha clínica, objetivos, comparativa antropométrica, rutina y dieta
                </p>
              </div>
              <FileDown className="h-4 w-4 shrink-0 text-emerald-400" />
            </button>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => handleExportPdf("workout")}
                className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-[#060607] px-3 py-3 text-left transition hover:border-emerald-500/40"
              >
                <Dumbbell className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <div>
                  <p className="text-xs font-semibold text-white">
                    2. Rutina de Entrenamiento
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Ejercicios, series, descansos y notas
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => handleExportPdf("diet")}
                className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-[#060607] px-3 py-3 text-left transition hover:border-emerald-500/40"
              >
                <Utensils className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <div>
                  <p className="text-xs font-semibold text-white">
                    3. Plan Nutricional / Dieta
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Comidas, macros, imagen y alergias
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => handleExportPdf("progress")}
                className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-[#060607] px-3 py-3 text-left transition hover:border-emerald-500/40 sm:col-span-2"
              >
                <Activity className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <div>
                  <p className="text-xs font-semibold text-white">
                    4. Progreso Antropométrico
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Historial, comparativa de perímetros (inicial vs. actual) y gráfica visual
                  </p>
                </div>
              </button>
            </div>
          </div>
        </ResponsiveModal>

        {/* Confirm End Coaching Modal */}
        <ResponsiveModal
          open={endModalOpen}
          onClose={() => setEndModalOpen(false)}
          title="Finalizar asesoramiento"
          subtitle={`Se cerrará el seguimiento activo con ${student.invited_name}`}
          maxWidthClass="sm:max-w-md"
          fullScreenMobile={false}
          footer={
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="md"
                className="flex-1"
                onClick={() => setEndModalOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                variant="danger"
                size="md"
                className="flex-1 !bg-rose-500 !text-white hover:!bg-rose-400"
                onClick={() => {
                  endStudentCoaching(student.id, endReason);
                  setEndModalOpen(false);
                  showToast("Asesoramiento finalizado correctamente.");
                }}
              >
                Confirmar baja
              </Button>
            </div>
          }
        >
          <div className="space-y-4">
            <div className="space-y-1.5 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] p-3 text-xs text-zinc-300">
              <p>
                • <strong className="text-emerald-400">Baja ordenada:</strong> el alumno
                pasa a tu historial de asesoramientos finalizados.
              </p>
              <p>
                • <strong className="text-white">Historial íntegro:</strong> el alumno
                conserva todas sus medidas, evaluaciones y registros en su cuenta.
              </p>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Motivo (opcional)
              </label>
              <input
                type="text"
                value={endReason}
                onChange={(e) => setEndReason(e.target.value)}
                placeholder="Ej. Concluyó su objetivo, pausa temporal..."
                className={UI_INPUT.base}
              />
            </div>
          </div>
        </ResponsiveModal>

        {/* Identity Verification Review Panel for Coach */}
        {(student.verification_status === "pending" ||
          student.identity_document_url) && (
          <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-400">
                  <ShieldCheck className="h-4 w-4" />
                  Validación de Persona Real
                </p>
                <p className="text-xs text-zinc-300">
                  {student.is_verified_identity
                    ? `Identidad confirmada${
                        student.verified_at
                          ? ` el ${new Date(student.verified_at).toLocaleDateString("es-MX")}`
                          : ""
                      }. El alumno cuenta con su marca de persona real verificada.`
                    : "Este alumno subió su documento de identidad y espera tu aprobación para obtener su insignia de persona real verificada."}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {student.identity_document_url && (
                  <button
                    type="button"
                    onClick={() => setShowIdPreview((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#060607] px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-sky-500/50 hover:text-white"
                  >
                    <Eye className="h-3.5 w-3.5 text-sky-400" />
                    {showIdPreview ? "Ocultar Documento" : "Ver Documento ID"}
                  </button>
                )}

                {!student.is_verified_identity && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        reviewStudentVerification(
                          student.student_id || student.id,
                          "verified"
                        );
                        showToast(
                          `¡${student.invited_name} fue verificado como Persona Real!`
                        );
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-bold text-zinc-950 transition hover:bg-sky-400"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Aprobar Persona Real
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        reviewStudentVerification(
                          student.student_id || student.id,
                          "rejected",
                          "Por favor sube una foto más nítida de tu identificación oficial."
                        );
                        showToast("Se notificó al alumno para subir un nuevo documento.");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-300 transition hover:bg-rose-500/20"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Rechazar
                    </button>
                  </>
                )}
              </div>
            </div>

            {showIdPreview && student.identity_document_url && (
              <div className="mt-3 overflow-hidden rounded-xl border border-white/[0.08] bg-[#060607] p-3">
                <p className="mb-2 text-[11px] font-mono text-zinc-400">
                  Archivo: {student.identity_document_name || "documento-identidad"}
                </p>
                <img
                  src={student.identity_document_url}
                  alt={`Identificación de ${student.invited_name}`}
                  className="max-h-64 w-auto rounded-lg border border-white/[0.08] object-contain"
                />
              </div>
            )}
          </div>
        )}

        {/* Metas Activas y Limitaciones del Alumno (Sincronizadas en vivo) */}
        {studentGoal && (
          <div className="rounded-xl border border-emerald-500/30 bg-[#0e0f12] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
                <Target className="h-4 w-4" />
                Metas Activas del Alumno (Sincronizadas)
              </p>
              <span className="text-[11px] text-zinc-400">
                {studentGoal.days_per_week} días/sem disponibles
                {studentGoal.target_weight_kg
                  ? ` · Peso objetivo: ${studentGoal.target_weight_kg} kg`
                  : ""}
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-300">
                {studentGoal.primary_goal}
              </span>
              {studentGoal.priority_zones.map((zone) => (
                <span
                  key={zone}
                  className="rounded-lg border border-white/15 bg-[#060607] px-2.5 py-1 text-[11px] font-semibold text-zinc-200"
                >
                  Zona: {zone}
                </span>
              ))}
            </div>

            {studentGoal.limitations_or_injuries && (
              <p className="mt-2.5 flex items-start gap-1.5 rounded-xl border border-amber-500/25 bg-amber-500/10 p-2.5 text-xs text-amber-200">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>
                  <strong>Limitaciones / Lesiones:</strong>{" "}
                  {studentGoal.limitations_or_injuries}
                </span>
              </p>
            )}
          </div>
        )}
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          {toast}
        </div>
      )}

      {/* 360° Unified Segmented Control — Responsive on Mobile & Desktop */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl border border-white/[0.08] bg-[#0b0c0e] p-1 sm:grid-cols-6">
        {(
          [
            { key: "assessment", label: "Medidas", icon: Activity },
            { key: "clinical", label: "Ficha", icon: ClipboardList },
            { key: "workout", label: "Rutina", icon: Dumbbell },
            { key: "diet", label: "Dieta", icon: Utensils },
            { key: "appointments", label: "Citas", icon: Calendar },
            { key: "subscription", label: "Plan", icon: CreditCard },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-semibold transition sm:flex-row sm:gap-1.5 sm:text-xs ${
                active
                  ? "bg-white text-zinc-950 shadow-sm"
                  : "text-zinc-400 hover:bg-white/[0.04] hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 0: FICHA CLÍNICA AISLADA */}
      {activeTab === "clinical" && (
        <StudentClinicalRecordTab
          student={student}
          record={studentRecord}
          onSave={(patch) => {
            updateStudentRecord(student.id, patch);
            showToast("Expediente clínico actualizado de forma segura.");
          }}
        />
      )}

      {/* TAB 1: EVALUACIÓN Y MEDIDAS */}
      {activeTab === "assessment" && (
        <div className="space-y-6">
          {/* Full-Screen Mobile / Modal: Nueva Evaluación Antropométrica */}
          <ResponsiveModal
            open={showNewForm}
            onClose={() => setShowNewForm(false)}
            title="Nueva Evaluación"
            subtitle={`Antropometría y diagnóstico de ${student.invited_name}`}
            icon={
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <Activity className="h-4 w-4" />
              </span>
            }
            maxWidthClass="sm:max-w-2xl"
            footer={
              <Button
                type="submit"
                form="student-new-assessment-form"
                variant="primary"
                size="lg"
                fullWidth
              >
                <Save className="h-4 w-4" />
                Guardar Evaluación y Notificar
              </Button>
            }
          >
            <form
              id="student-new-assessment-form"
              onSubmit={handleSaveAssessment}
              className="space-y-4"
            >
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Fecha
                  </label>
                  <input
                    type="date"
                    required
                    value={form.assessment_date}
                    onChange={(e) =>
                      setForm({ ...form, assessment_date: e.target.value })
                    }
                    className={UI_INPUT.base}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Peso (kg) *
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={form.weight_kg}
                    onChange={(e) =>
                      setForm({ ...form, weight_kg: e.target.value })
                    }
                    className={UI_INPUT.base}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    % Grasa
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={form.body_fat_percentage}
                    onChange={(e) =>
                      setForm({ ...form, body_fat_percentage: e.target.value })
                    }
                    className={UI_INPUT.base}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Músculo (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={form.muscle_mass_kg}
                    onChange={(e) =>
                      setForm({ ...form, muscle_mass_kg: e.target.value })
                    }
                    className={UI_INPUT.base}
                  />
                </div>
              </div>

              <div className="border-t border-white/[0.08] pt-4">
                <p className="mb-3 text-xs font-semibold text-emerald-400">
                  Perímetros Corporales (cm)
                </p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {(
                    [
                      ["height_cm", "Estatura (cm)"],
                      ["abdomen_cm", "Abdomen (cm)"],
                      ["waist_cm", "Cintura (cm)"],
                      ["hip_cm", "Cadera / Glúteo (cm)"],
                      ["chest_cm", "Pecho (cm)"],
                      ["back_width_cm", "Espalda (cm)"],
                      ["bicep_left_cm", "Bíceps Izq (cm)"],
                      ["bicep_right_cm", "Bíceps Der (cm)"],
                      ["thigh_left_cm", "Pierna Izq (cm)"],
                      ["thigh_right_cm", "Pierna Der (cm)"],
                      ["calf_cm", "Pantorrilla (cm)"],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                        {label}
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={form[key]}
                        onChange={(e) =>
                          setForm({ ...form, [key]: e.target.value })
                        }
                        className={UI_INPUT.base}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t border-white/[0.08] pt-4">
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Análisis y Diagnóstico del Coach *
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.coach_analysis_notes}
                  onChange={(e) =>
                    setForm({ ...form, coach_analysis_notes: e.target.value })
                  }
                  placeholder="Ej. Excelente reducción abdominal manteniendo masa magra. Ajustaremos cargas en tren superior..."
                  className={UI_INPUT.textarea}
                />
              </div>
            </form>
          </ResponsiveModal>

          {/* Latest Comparison Grid or Clean Empty State */}
          {!latest ? (
            <div className="rounded-2xl border border-dashed border-white/[0.1] bg-[#0e0f12]/60 px-5 py-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
                <Activity className="h-6 w-6" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-white sm:text-base">
                Sin mediciones registradas todavía
              </h3>
              <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-zinc-400">
                Captura el peso, composición corporal y perímetros iniciales para comenzar el seguimiento gráfico.
              </p>
              <div className="mt-4 flex justify-center">
                <Button
                  variant="emerald"
                  size="sm"
                  onClick={() => setShowNewForm(true)}
                >
                  <Plus className="h-4 w-4" />
                  Capturar primera medición
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-300">
                    Último Análisis — {latest.assessment_date}
                  </span>
                  {latest.goal_tag && (
                    <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-300">
                      {latest.goal_tag}
                    </span>
                  )}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-zinc-200">
                  {latest.coach_analysis_notes}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  {
                    label: "Peso",
                    val: latest.weight_kg,
                    prev: previous?.weight_kg,
                    unit: "kg",
                    lowerIsBetter: true,
                  },
                  {
                    label: "Abdomen",
                    val: latest.abdomen_cm,
                    prev: previous?.abdomen_cm,
                    unit: "cm",
                    lowerIsBetter: true,
                  },
                  {
                    label: "Cintura",
                    val: latest.waist_cm,
                    prev: previous?.waist_cm,
                    unit: "cm",
                    lowerIsBetter: true,
                  },
                  {
                    label: "Espalda",
                    val: latest.back_width_cm,
                    prev: previous?.back_width_cm,
                    unit: "cm",
                  },
                  {
                    label: "Pecho",
                    val: latest.chest_cm,
                    prev: previous?.chest_cm,
                    unit: "cm",
                  },
                  {
                    label: "Bíceps Der.",
                    val: latest.bicep_right_cm,
                    prev: previous?.bicep_right_cm,
                    unit: "cm",
                  },
                  {
                    label: "Pierna Der.",
                    val: latest.thigh_right_cm,
                    prev: previous?.thigh_right_cm,
                    unit: "cm",
                  },
                  {
                    label: "% Grasa",
                    val: latest.body_fat_percentage,
                    prev: previous?.body_fat_percentage,
                    unit: "%",
                    lowerIsBetter: true,
                  },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-3.5"
                  >
                    <p className="text-[11px] text-zinc-400">{m.label}</p>
                    <p className="mt-1 text-xl font-extrabold text-white">
                      {m.val ?? "—"}{" "}
                      <span className="text-xs font-normal text-zinc-400">
                        {m.val !== undefined ? m.unit : ""}
                      </span>
                    </p>
                    <div className="mt-1">
                      <DeltaBadge
                        current={m.val}
                        previous={m.prev}
                        unit={m.unit}
                        lowerIsBetter={m.lowerIsBetter}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <ProgressCharts assessments={studentAssessments} />
            </div>
          )}
        </div>
      )}

      {/* TAB 2: RUTINA ASIGNADA */}
      {activeTab === "workout" && (
        <div className="space-y-5">
          {activeWorkout ? (
            <div className="space-y-4 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase text-emerald-400">
                    Rutina Activa
                  </span>
                  <h2 className="text-lg font-bold text-white">
                    {activeWorkout.title}
                  </h2>
                  <p className="text-xs text-zinc-400">
                    {activeWorkout.description}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleExportPdf("workout")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-bold text-zinc-950 transition hover:bg-zinc-200"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    Descargar / Imprimir PDF con Imágenes
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShareFriendly(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Enviar Rutina por WhatsApp
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {activeWorkout.days.map((day) => (
                  <div
                    key={day.id}
                    className="rounded-xl border border-white/[0.08] bg-[#060607] p-4"
                  >
                    <h3 className="text-sm font-bold text-emerald-300">
                      {day.title}
                    </h3>
                    <div className="mt-2.5 divide-y divide-white/[0.06]/70">
                      {day.exercises.map((ex) => (
                        <div
                          key={ex.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-white">{ex.name}</p>
                            <p className="text-[11px] text-zinc-400">
                              {ex.muscle_group} · {ex.target_weight_or_rpe}
                            </p>
                          </div>
                          <span className="rounded-lg bg-white/[0.06] px-2.5 py-1 font-mono text-[11px] text-emerald-300">
                            {ex.sets}x{ex.reps} · {ex.rest_seconds}s
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-6 text-center text-sm text-zinc-400">
              Este alumno aún no tiene una rutina asignada.
            </div>
          )}

          {/* Historial real de sesiones completadas y cargas del alumno */}
          <div className="space-y-4 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase text-emerald-400">
                  Seguimiento en Tiempo Real
                </span>
                <h3 className="text-sm font-bold text-white">
                  Sesiones Concluidas y Cargas Registradas
                </h3>
              </div>
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                {studentWorkoutLogs.length} sesión(es) registrada(s)
              </span>
            </div>

            {studentWorkoutLogs.length > 0 ? (
              <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.06] bg-[#060607]">
                {studentWorkoutLogs.slice(0, 8).map((log) => (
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
                        {log.completed_date} · {log.exercises_completed}/
                        {log.total_exercises} ejercicios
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
              <p className="rounded-xl border border-dashed border-white/10 bg-[#060607] p-4 text-center text-xs text-zinc-500">
                Este alumno aún no ha concluido sesiones registradas.
              </p>
            )}

            {studentExerciseLoads.length > 0 && (
              <div className="space-y-2 pt-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Últimos pesos registrados por ejercicio
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {studentExerciseLoads.map((ex) => (
                    <div
                      key={ex.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#060607] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-white">
                          {ex.exercise_name}
                        </p>
                        <p className="text-[10px] text-zinc-500">
                          {ex.completed_date}
                          {ex.completed_sets > 0
                            ? ` · ${ex.completed_sets} series`
                            : ""}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-md bg-cyan-500/10 px-2 py-0.5 text-[11px] font-bold text-cyan-300">
                        {ex.weight_used?.trim() || "Hecho"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Assign template */}
          <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5">
            <h3 className="text-sm font-bold text-white">
              Asignar desde Plantilla Reutilizable
            </h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {workoutTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#060607] p-3.5"
                >
                  <div>
                    <p className="text-xs font-bold text-white">{tpl.title}</p>
                    <p className="text-[11px] text-zinc-400">
                      {tpl.days.length} día(s) · {tpl.goal}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      assignWorkoutToStudent(tpl.id, resolvedStudentId);
                      showToast("Rutina asignada y alumno notificado.");
                    }}
                    className="rounded-lg bg-white text-zinc-950 px-3 py-1.5 text-xs font-bold text-zinc-950 hover:bg-zinc-200"
                  >
                    Asignar
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: DIETA ASIGNADA */}
      {activeTab === "diet" && (
        <div className="space-y-5">
          {studentRecord?.allergies && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-200">
              <strong className="font-bold text-rose-300">
                Alergias / Restricciones alimentarias registradas:
              </strong>{" "}
              {studentRecord.allergies}
            </div>
          )}
          {activeDiet ? (
            <div className="space-y-4 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5">
              <div>
                <span className="text-[11px] font-bold uppercase text-emerald-400">
                  Plan Nutricional Activo
                </span>
                <h2 className="text-lg font-bold text-white">
                  {activeDiet.title}
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="rounded-xl bg-[#060607] p-3 text-center">
                  <p className="text-[10px] text-zinc-400">Calorías</p>
                  <p className="text-base font-black text-white">
                    {activeDiet.daily_calories}
                  </p>
                </div>
                <div className="rounded-xl bg-[#060607] p-3 text-center">
                  <p className="text-[10px] text-zinc-400">Proteína</p>
                  <p className="text-base font-black text-emerald-400">
                    {activeDiet.protein_g}g
                  </p>
                </div>
                <div className="rounded-xl bg-[#060607] p-3 text-center">
                  <p className="text-[10px] text-zinc-400">Carbs</p>
                  <p className="text-base font-black text-emerald-400">
                    {activeDiet.carbs_g}g
                  </p>
                </div>
                <div className="rounded-xl bg-[#060607] p-3 text-center">
                  <p className="text-[10px] text-zinc-400">Grasas</p>
                  <p className="text-base font-black text-amber-400">
                    {activeDiet.fats_g}g
                  </p>
                </div>
                <div className="rounded-xl bg-[#060607] p-3 text-center">
                  <p className="text-[10px] text-zinc-400">Agua</p>
                  <p className="text-base font-black text-sky-400">
                    {activeDiet.water_liters}L
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {activeDiet.meals.map((meal) => (
                  <div
                    key={meal.id}
                    className="rounded-xl border border-white/[0.08] bg-[#060607] p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-emerald-300">
                        {meal.meal_time}
                      </p>
                      <span className="text-[11px] text-zinc-400">
                        {meal.suggested_hour} · {meal.calories} kcal
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-zinc-200">
                      {meal.foods_description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-6 text-center text-sm text-zinc-400">
              Este alumno aún no tiene una dieta asignada.
            </div>
          )}

          <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5">
            <h3 className="text-sm font-bold text-white">
              Asignar Plantilla de Dieta
            </h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {dietTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#060607] p-3.5"
                >
                  <div>
                    <p className="text-xs font-bold text-white">{tpl.title}</p>
                    <p className="text-[11px] text-zinc-400">
                      {tpl.daily_calories} kcal · {tpl.protein_g}g P
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      assignNutritionToStudent(tpl.id, resolvedStudentId);
                      showToast("Plan nutricional asignado al alumno.");
                    }}
                    className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-zinc-950"
                  >
                    Asignar
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: CITAS DEL ALUMNO */}
      {activeTab === "appointments" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#0e0f12] p-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                Agenda del Expediente
              </p>
              <h2 className="mt-1 text-lg font-bold text-white">
                Citas con {student.invited_name} ({studentAppointments.length})
              </h2>
            </div>
            <Link
              href={`/coach/agenda?new=true&student=${resolvedStudentId}`}
              className={buttonClasses({ variant: "primary", size: "sm" })}
            >
              <Calendar className="h-3.5 w-3.5" />
              Agendar cita
            </Link>
          </div>

          {studentAppointments.length === 0 ? (
            <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-6 text-center text-sm text-zinc-400">
              Aún no hay citas registradas con este alumno.
            </div>
          ) : (
            <div className="space-y-2.5">
              {studentAppointments.map((apt) => (
                <div
                  key={apt.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-4"
                >
                  <div>
                    <p className="text-sm font-bold text-white">{apt.title}</p>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      {new Date(apt.scheduled_at).toLocaleString("es-MX", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                      {apt.location_or_link ? ` · ${apt.location_or_link}` : ""}
                    </p>
                    {apt.notes && (
                      <p className="mt-1 text-xs text-zinc-500">{apt.notes}</p>
                    )}
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      apt.status === "scheduled"
                        ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                        : apt.status === "completed"
                          ? "border border-cyan-500/30 bg-cyan-500/10 text-cyan-300"
                          : "border border-rose-500/30 bg-rose-500/10 text-rose-300"
                    }`}
                  >
                    {apt.status === "scheduled"
                      ? "Programada"
                      : apt.status === "completed"
                        ? "Completada"
                        : "Cancelada"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: SUSCRIPCIÓN — Clean Summary Card + Full-Screen Modal */}
      {activeTab === "subscription" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/[0.08] bg-[#0e0f12] p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                  Plan Activo del Alumno
                </p>
                <h2 className="mt-1 text-lg font-bold text-white">
                  {student.subscription_plan_name}
                </h2>
                <p className="mt-0.5 text-sm font-semibold text-emerald-400">
                  ${student.subscription_price.toLocaleString("es-MX")} MXN
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                  daysRemaining > 0
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-rose-500/15 text-rose-300"
                }`}
              >
                {daysRemaining > 0
                  ? `${daysRemaining} días restantes`
                  : "Vencido"}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-white/[0.06] bg-[#060607] p-3.5 text-xs">
              <div>
                <p className="text-zinc-500">Estado de pago</p>
                <p className="mt-0.5 font-semibold text-white">
                  {student.subscription_status === "active"
                    ? "Activa"
                    : student.subscription_status === "trial"
                    ? "Prueba"
                    : student.subscription_status === "pending_payment"
                    ? "Pago pendiente"
                    : "Vencida"}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">Fecha de vencimiento</p>
                <p className="mt-0.5 font-semibold text-emerald-300">
                  {student.expires_at || student.next_billing_date}
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button
                variant="primary"
                size="md"
                fullWidth
                onClick={() => {
                  setSubscriptionModalMode("package");
                  setSubscriptionModalOpen(true);
                }}
              >
                <CreditCard className="h-4 w-4" />
                Cambiar / Renovar Plan
              </Button>
              <Button
                variant="secondary"
                size="md"
                fullWidth
                onClick={() => {
                  setSubscriptionModalMode("manual");
                  setSubscriptionModalOpen(true);
                }}
              >
                <Save className="h-4 w-4 text-emerald-400" />
                Ajuste Manual
              </Button>
            </div>
          </div>

          {/* Full-Screen Mobile / Modal: Gestionar Suscripción */}
          <ResponsiveModal
            open={subscriptionModalOpen}
            onClose={() => setSubscriptionModalOpen(false)}
            title="Gestionar Suscripción"
            subtitle={student.invited_name}
            icon={
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <CreditCard className="h-4 w-4" />
              </span>
            }
            maxWidthClass="sm:max-w-lg"
            footer={
              subscriptionModalMode === "package" ? (
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={!selectedPlanId}
                  onClick={() => {
                    if (!selectedPlanId) return;
                    assignSubscriptionPlanToStudent(
                      student.id,
                      selectedPlanId,
                      planStartDate
                    );
                    setSubscriptionModalOpen(false);
                    showToast(
                      "Plan asignado. Fecha de vencimiento y permisos actualizados."
                    );
                  }}
                >
                  Aplicar Plan y Calcular Vencimiento
                </Button>
              ) : (
                <Button
                  type="submit"
                  form="student-manual-subscription-form"
                  variant="emerald"
                  size="lg"
                  fullWidth
                >
                  <Save className="h-4 w-4" />
                  Guardar Ajuste Manual
                </Button>
              )
            }
          >
            <div className="space-y-4">
              {/* Mode Switcher */}
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/[0.08] bg-[#060607] p-1">
                <button
                  type="button"
                  onClick={() => setSubscriptionModalMode("package")}
                  className={`h-9 rounded-lg text-xs font-semibold transition ${
                    subscriptionModalMode === "package"
                      ? "bg-white text-zinc-950"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Paquete del Coach
                </button>
                <button
                  type="button"
                  onClick={() => setSubscriptionModalMode("manual")}
                  className={`h-9 rounded-lg text-xs font-semibold transition ${
                    subscriptionModalMode === "manual"
                      ? "bg-white text-zinc-950"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Ajuste Manual
                </button>
              </div>

              {subscriptionModalMode === "package" ? (
                <div className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                      Elegir paquete configurado
                    </label>
                    <select
                      value={selectedPlanId}
                      onChange={(e) => setSelectedPlanId(e.target.value)}
                      className={UI_INPUT.select}
                    >
                      {subscriptionPlans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — ${p.price} ({p.duration_days} días)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                      Fecha de inicio (calcula vencimiento automático)
                    </label>
                    <input
                      type="date"
                      value={planStartDate}
                      onChange={(e) => setPlanStartDate(e.target.value)}
                      className={UI_INPUT.base}
                    />
                  </div>
                </div>
              ) : (
                <form
                  id="student-manual-subscription-form"
                  onSubmit={(e) => {
                    handleSaveSubscription(e);
                    setSubscriptionModalOpen(false);
                  }}
                  className="space-y-4"
                >
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                      Nombre del Plan
                    </label>
                    <input
                      type="text"
                      value={subPlan}
                      onChange={(e) => setSubPlan(e.target.value)}
                      className={UI_INPUT.base}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                        Estado de Pago
                      </label>
                      <select
                        value={subStatus}
                        onChange={(e) =>
                          setSubStatus(e.target.value as SubscriptionStatus)
                        }
                        className={UI_INPUT.select}
                      >
                        <option value="active">Activa</option>
                        <option value="trial">Prueba</option>
                        <option value="pending_payment">Pago pendiente</option>
                        <option value="expired">Vencida</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                        Costo ($)
                      </label>
                      <input
                        type="number"
                        value={subPrice}
                        onChange={(e) => setSubPrice(e.target.value)}
                        className={UI_INPUT.base}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                      Fecha de vencimiento / corte
                    </label>
                    <input
                      type="date"
                      value={subDate}
                      onChange={(e) => setSubDate(e.target.value)}
                      className={UI_INPUT.base}
                    />
                  </div>
                </form>
              )}
            </div>
          </ResponsiveModal>
        </div>
      )}
    </div>
  );
}
