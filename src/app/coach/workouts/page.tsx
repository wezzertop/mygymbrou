"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  FileDown,
  Link2,
  Loader2,
  Lock,
  MessageCircle,
  Plus,
  Search,
  Send,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { getPlanCapabilities } from "@/lib/saas-plans";
import { ExerciseVisualDemo } from "@/components/ExerciseVisualDemo";
import {
  filterAndRankExercises,
  loadLiveExerciseCatalog,
} from "@/lib/live-exercise-catalog";
import {
  buildFriendlyShareSummary,
  buildPublicRoutineUrl,
  buildWhatsAppShareUrl,
  exportStudentPdf,
} from "@/lib/pdf-export";
import {
  ExerciseFrame,
  ExerciseLibraryItem,
  Gender,
  MuscleGroup,
  WorkoutExercise,
  WorkoutPlan,
} from "@/types/database";

interface DraftDay {
  id: string;
  title: string;
  focus_area: string;
  assigned_weekdays: number[];
  exercises: WorkoutExercise[];
}

const TECHNIQUE_PRESETS = [
  "Dropset última serie",
  "Serie descendente",
  "Superserie",
  "Circuito sin descanso",
  "Al fallo controlado",
  "Cardio 15 min al final",
  "Abdomen 3×20 al cerrar",
];

const MUSCLE_GROUPS: ("Todos" | MuscleGroup)[] = [
  "Todos",
  "Pecho",
  "Espalda",
  "Pierna",
  "Hombro",
  "Bíceps",
  "Tríceps",
  "Abdomen",
  "Cardio",
];

const WEEKDAYS = [
  { num: 1, label: "Lun" },
  { num: 2, label: "Mar" },
  { num: 3, label: "Mié" },
  { num: 4, label: "Jue" },
  { num: 5, label: "Vie" },
  { num: 6, label: "Sáb" },
  { num: 0, label: "Dom" },
];

const ROUTINE_GOALS = [
  "Hipertrofia",
  "Fuerza",
  "Pérdida de grasa",
  "Recomposición corporal",
  "Resistencia / Cardio",
  "Personalizado",
];

const DURATION_PRESETS = [
  { label: "1 sem", days: 6 },
  { label: "2 sem", days: 13 },
  { label: "4 sem", days: 27 },
  { label: "8 sem", days: 55 },
];

function toLocalIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function addDaysToIso(iso: string, days: number): string {
  const base = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(base.getTime())) return iso;
  base.setDate(base.getDate() + days);
  return toLocalIsoDate(base);
}

function formatShortEsDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("es-MX", { day: "numeric", month: "short" });
}

function countSessionsInRange(
  startIso: string,
  endIso: string,
  weekdays: number[]
): number {
  if (!startIso || !endIso || weekdays.length === 0 || endIso < startIso) {
    return 0;
  }
  const cur = new Date(`${startIso}T12:00:00`);
  const end = new Date(`${endIso}T12:00:00`);
  if (Number.isNaN(cur.getTime()) || Number.isNaN(end.getTime())) return 0;
  let count = 0;
  let guard = 0;
  while (cur <= end && guard < 400) {
    if (weekdays.includes(cur.getDay())) count += 1;
    cur.setDate(cur.getDate() + 1);
    guard += 1;
  }
  return count;
}

export default function CoachWorkoutsPage() {
  const {
    coachProfile,
    students,
    workouts,
    exerciseLibrary,
    addExerciseToLibrary,
    addWorkoutPlan,
    assignWorkoutToStudent,
  } = useApp();

  const activeStudents = students.filter((s) => s.student_id);
  const capabilities = getPlanCapabilities(coachProfile.saas_plan_tier);
  const [viewTab, setViewTab] = useState<"catalog" | "templates">("catalog");
  const [builderModalOpen, setBuilderModalOpen] = useState(false);
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [quickAssignTemplateId, setQuickAssignTemplateId] = useState<string | null>(
    null
  );
  const [quickAssignStudentId, setQuickAssignStudentId] = useState(
    activeStudents[0]?.student_id || ""
  );

  // Catalog filter + Gender preview + Full Free Exercise DB catalog
  const [groupFilter, setGroupFilter] = useState<"Todos" | MuscleGroup>("Todos");
  const [search, setSearch] = useState("");
  const [previewGender, setPreviewGender] = useState<Gender>("female");
  const [externalExercises, setExternalExercises] = useState<ExerciseLibraryItem[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [visibleCount, setVisibleCount] = useState(48);

  useEffect(() => {
    setVisibleCount(48);
  }, [groupFilter, search]);

  useEffect(() => {
    let active = true;
    setLoadingCatalog(true);
    loadLiveExerciseCatalog()
      .then((list) => {
        if (active) setExternalExercises(list);
      })
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Routine Builder state (Multi-día)
  const [targetStudentId, setTargetStudentId] = useState(
    activeStudents[0]?.student_id || ""
  );
  const [routineTitle, setRoutineTitle] = useState("Rutina Personalizada Visual");
  const [routineGoal, setRoutineGoal] = useState("Hipertrofia");
  const [routineLevel, setRoutineLevel] = useState<
    "principiante" | "intermedio" | "avanzado"
  >("intermedio");
  const [routineDescription, setRoutineDescription] = useState("");
  const [startDate, setStartDate] = useState(() => toLocalIsoDate(new Date()));
  const [endDate, setEndDate] = useState(() =>
    addDaysToIso(toLocalIsoDate(new Date()), 27)
  );
  const [draftDays, setDraftDays] = useState<DraftDay[]>([
    {
      id: "draft-day-1",
      title: "Día 1: Fuerza y Tonificación",
      focus_area: "General",
      assigned_weekdays: [1, 3, 5],
      exercises: [],
    },
  ]);
  const [activeDraftDayIdx, setActiveDraftDayIdx] = useState(0);
  const [dateError, setDateError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [previewWorkout, setPreviewWorkout] = useState<WorkoutPlan | null>(null);
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);

  const activeDraftDay = draftDays[activeDraftDayIdx] || draftDays[0];
  const draftExercises = activeDraftDay?.exercises || [];
  const totalDraftExercises = draftDays.reduce(
    (sum, d) => sum + d.exercises.length,
    0
  );
  const allAssignedWeekdays = Array.from(
    new Set(draftDays.flatMap((d) => d.assigned_weekdays))
  );

  useEffect(() => {
    if (!targetStudentId && activeStudents[0]?.student_id) {
      setTargetStudentId(activeStudents[0].student_id);
      if (activeStudents[0].gender) {
        setPreviewGender(activeStudents[0].gender);
      }
    }
  }, [activeStudents, targetStudentId]);

  // Custom Exercise Modal (3-4 Frame Sequence + Muscle Highlights)
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customGroup, setCustomGroup] = useState<MuscleGroup>("Pierna");
  const [customEquipment, setCustomEquipment] = useState("Mancuernas");
  const [customPrimaryMuscles, setCustomPrimaryMuscles] = useState(
    "Glúteo mayor, Cuádriceps"
  );
  const [customSecondaryMuscles, setCustomSecondaryMuscles] = useState("Core");
  const [customInstructions, setCustomInstructions] = useState("");
  const [customGenderVariant, setCustomGenderVariant] =
    useState<Gender>("female");
  const [frame1Url, setFrame1Url] = useState("");
  const [frame2Url, setFrame2Url] = useState("");
  const [frame3Url, setFrame3Url] = useState("");
  const [frame4Url, setFrame4Url] = useState("");
  const [customInterval, setCustomInterval] = useState("650");

  const customCoachExercises = exerciseLibrary.filter((e) => e.coach_id !== null);
  const baseCatalog =
    externalExercises.length > 0
      ? [...customCoachExercises, ...externalExercises]
      : exerciseLibrary;

  const allFilteredCatalog = filterAndRankExercises(
    baseCatalog,
    search,
    groupFilter
  );
  const filteredCatalog = allFilteredCatalog.slice(0, visibleCount);
  const hasMoreCatalog = allFilteredCatalog.length > visibleCount;

  const handleSelectStudent = (studentId: string) => {
    setTargetStudentId(studentId);
    const st = activeStudents.find((s) => s.student_id === studentId);
    if (st?.gender) {
      setPreviewGender(st.gender);
    }
  };

  const updateActiveDraftDay = (patch: Partial<DraftDay>) => {
    setDraftDays((prev) =>
      prev.map((d, idx) => (idx === activeDraftDayIdx ? { ...d, ...patch } : d))
    );
  };

  const addDraftDay = () => {
    const nextNum = draftDays.length + 1;
    const defaultWeekdays: Record<number, number[]> = {
      2: [2, 4],
      3: [3, 5],
      4: [4, 6],
      5: [5],
      6: [6],
    };
    setDraftDays((prev) => [
      ...prev,
      {
        id: `draft-day-${Date.now()}-${nextNum}`,
        title: `Día ${nextNum}: Sesión ${nextNum}`,
        focus_area: "General",
        assigned_weekdays: defaultWeekdays[nextNum] || [1],
        exercises: [],
      },
    ]);
    setActiveDraftDayIdx(draftDays.length);
  };

  const removeDraftDay = (idx: number) => {
    if (draftDays.length <= 1) return;
    setDraftDays((prev) => prev.filter((_, i) => i !== idx));
    setActiveDraftDayIdx((prev) => Math.max(0, prev >= idx ? prev - 1 : prev));
  };

  const toggleWeekday = (num: number) => {
    const cur = activeDraftDay?.assigned_weekdays || [];
    const next = cur.includes(num)
      ? cur.filter((d) => d !== num)
      : [...cur, num];
    updateActiveDraftDay({ assigned_weekdays: next });
  };

  const handleAddFromCatalog = (item: ExerciseLibraryItem) => {
    const currentList = activeDraftDay?.exercises || [];
    const next: WorkoutExercise = {
      id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      workout_day_id: activeDraftDay?.id || "draft-day",
      exercise_library_id: item.id,
      sort_order: currentList.length + 1,
      name: item.name,
      muscle_group: item.muscle_group,
      primary_muscles: item.primary_muscles,
      secondary_muscles: item.secondary_muscles,
      sets: 4,
      reps: "10-12",
      rest_seconds: 90,
      target_weight_or_rpe: "RPE 8",
      coach_notes: "",
      instructions: item.instructions,
      media_url: item.media_url || item.frames?.female?.[0]?.image_url,
      demo_url: item.frames?.female?.[1]?.image_url || item.media_url,
      media_type: item.media_type,
      frames: item.frames,
      frame_interval_ms: item.frame_interval_ms || 850,
      animation_key: item.animation_key,
    };
    updateActiveDraftDay({
      exercises: [...currentList, next],
      focus_area:
        activeDraftDay?.focus_area === "General" || !activeDraftDay?.focus_area
          ? item.muscle_group
          : activeDraftDay.focus_area,
    });
  };

  const updateDraftExercise = (
    id: string,
    patch: Partial<WorkoutExercise>
  ) => {
    updateActiveDraftDay({
      exercises: (activeDraftDay?.exercises || []).map((e) =>
        e.id === id ? { ...e, ...patch } : e
      ),
    });
  };

  const removeDraftExercise = (id: string) => {
    updateActiveDraftDay({
      exercises: (activeDraftDay?.exercises || []).filter((e) => e.id !== id),
    });
  };

  const moveDraftExercise = (idx: number, dir: -1 | 1) => {
    const list = [...(activeDraftDay?.exercises || [])];
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    updateActiveDraftDay({ exercises: list });
  };

  const buildCoachPdfPayload = (w: WorkoutPlan) => {
    const assignedStudent =
      students.find((s) => s.student_id === w.student_id) ||
      activeStudents[0] || {
        id: "template-preview",
        coach_id: coachProfile.id,
        student_id: null,
        plan_id: null,
        gender: previewGender,
        invited_name: w.is_template ? "Plantilla de Entrenamiento" : "Alumno MiGymBrou",
        invited_email: "",
        invite_token: "",
        invite_status: "active" as const,
        subscription_status: "active" as const,
        subscription_plan_name: coachProfile.brand_name || "MiGymBrou",
        subscription_price: 0,
        subscription_started_at: new Date().toISOString().slice(0, 10),
        expires_at: new Date().toISOString().slice(0, 10),
        next_billing_date: new Date().toISOString().slice(0, 10),
        created_at: new Date().toISOString(),
      };
    return {
      section: "workout" as const,
      coach: coachProfile,
      student: assignedStudent,
      workout: w,
      assessments: [],
      appointments: [],
      exerciseLibrary: baseCatalog,
    };
  };

  const handleExportRoutinePdf = async (w: WorkoutPlan) => {
    setExportingPdfId(w.id);
    try {
      await exportStudentPdf(buildCoachPdfPayload(w));
    } finally {
      setExportingPdfId(null);
    }
  };

  const handleShareRoutineWhatsApp = (w: WorkoutPlan) => {
    const payload = buildCoachPdfPayload(w);
    const summary = buildFriendlyShareSummary(payload);
    window.open(
      buildWhatsAppShareUrl(summary, payload.student.invited_phone || payload.student.phone),
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleCopyPublicRoutineLink = (w: WorkoutPlan) => {
    const url = buildPublicRoutineUrl(w.id);
    navigator.clipboard?.writeText(url);
    setToast(`Enlace público copiado (abre sin registro): ${url}`);
    setTimeout(() => setToast(null), 3600);
  };

  const handlePublishRoutine = (e: React.FormEvent) => {
    e.preventDefault();
    setDateError(null);
    const nonEmptyDays = draftDays.filter((d) => d.exercises.length > 0);
    if (nonEmptyDays.length === 0) return;
    if (!saveAsTemplate && !targetStudentId) return;
    if (!saveAsTemplate && startDate && endDate && endDate < startDate) {
      setDateError("La fecha de fin debe ser igual o posterior a la fecha de inicio.");
      return;
    }
    const baseTs = Date.now();
    addWorkoutPlan({
      coach_id: coachProfile.id,
      student_id: saveAsTemplate ? null : targetStudentId,
      is_template: saveAsTemplate,
      title: saveAsTemplate ? `Plantilla: ${routineTitle}` : routineTitle,
      description:
        routineDescription.trim() ||
        "Rutina visual estructurada por días con ejercicios, descansos y notas técnicas.",
      goal: routineGoal,
      level: routineLevel,
      start_date: saveAsTemplate ? null : startDate || null,
      end_date: saveAsTemplate ? null : endDate || null,
      is_active: true,
      days: nonEmptyDays.map((d, dayIdx) => {
        const dayId = `day-${baseTs}-${dayIdx + 1}`;
        return {
          id: dayId,
          workout_id: "pending",
          day_number: dayIdx + 1,
          title: d.title.trim() || `Día ${dayIdx + 1}`,
          focus_area:
            d.focus_area && d.focus_area !== "General"
              ? d.focus_area
              : d.exercises[0]?.muscle_group || "General",
          assigned_weekdays:
            d.assigned_weekdays.length > 0 ? d.assigned_weekdays : [1, 3, 5],
          estimated_minutes: Math.max(35, d.exercises.length * 10),
          exercises: d.exercises.map((ex, idx) => ({
            ...ex,
            workout_day_id: dayId,
            sort_order: idx + 1,
          })),
        };
      }),
    });
    setDraftDays([
      {
        id: `draft-day-${Date.now()}`,
        title: "Día 1: Fuerza y Tonificación",
        focus_area: "General",
        assigned_weekdays: [1, 3, 5],
        exercises: [],
      },
    ]);
    setActiveDraftDayIdx(0);
    setRoutineDescription("");
    setBuilderModalOpen(false);
    setToast(
      saveAsTemplate
        ? "Plantilla visual guardada. Ya puedes previsualizarla, exportar PDF o asignarla en 1 clic."
        : "Rutina visual asignada con imágenes y vigencia en el calendario del alumno."
    );
    setTimeout(() => setToast(null), 3500);
  };

  const applyDurationPreset = (days: number) => {
    const base = startDate || toLocalIsoDate(new Date());
    setStartDate(base);
    setEndDate(addDaysToIso(base, days));
    setDateError(null);
  };

  const scheduledSessionsCount =
    startDate && endDate
      ? countSessionsInRange(startDate, endDate, allAssignedWeekdays)
      : null;

  const handleCreateCustomExercise = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;

    const rawUrls = [
      { label: "Inicio", url: frame1Url.trim() },
      { label: "Ejecución", url: frame2Url.trim() },
      { label: "Contracción máxima", url: frame3Url.trim() },
      { label: "Retorno controlado", url: frame4Url.trim() },
    ].filter((f) => f.url.length > 0);

    const customFrames: ExerciseFrame[] =
      rawUrls.length > 0
        ? rawUrls.map((f, idx) => ({
            phase: idx + 1,
            label: f.label,
            image_url: f.url,
          }))
        : [
            {
              phase: 1,
              label: "Inicio",
              image_url:
                "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Split_Squat_with_Dumbbells/0.jpg",
            },
            {
              phase: 2,
              label: "Ejecución",
              image_url:
                "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Split_Squat_with_Dumbbells/1.jpg",
            },
          ];

    const created = addExerciseToLibrary({
      coach_id: coachProfile.id,
      name: customName,
      muscle_group: customGroup,
      primary_muscles: customPrimaryMuscles
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      secondary_muscles: customSecondaryMuscles
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      equipment: customEquipment,
      instructions:
        customInstructions ||
        "Ejecuta el movimiento con control, buena postura y rango completo.",
      media_type: "sequence",
      frames: {
        female: customGenderVariant === "female" ? customFrames : customFrames,
        male: customGenderVariant === "male" ? customFrames : customFrames,
      },
      frame_interval_ms: Number(customInterval) || 650,
    });

    handleAddFromCatalog(created);
    setCustomModalOpen(false);
    setCustomName("");
    setCustomInstructions("");
    setFrame1Url("");
    setFrame2Url("");
    setFrame3Url("");
    setFrame4Url("");
    setToast("Ejercicio con secuencia de fotogramas guardado y agregado.");
    setTimeout(() => setToast(null), 3000);
  };

  const renderBuilderFields = () => (
    <div className="space-y-4">
      {/* Destino: Alumno vs Plantilla */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#060607] p-1">
        <button
          type="button"
          onClick={() => setSaveAsTemplate(false)}
          className={`min-h-[38px] rounded-lg text-xs font-semibold transition ${
            !saveAsTemplate
              ? "bg-emerald-500 text-zinc-950"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          Asignar a alumno
        </button>
        <button
          type="button"
          onClick={() => {
            if (!capabilities.canUseReusableTemplates) return;
            setSaveAsTemplate(true);
          }}
          className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg text-xs font-semibold transition ${
            !capabilities.canUseReusableTemplates
              ? "cursor-not-allowed text-zinc-600"
              : saveAsTemplate
              ? "bg-emerald-500 text-zinc-950"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          {!capabilities.canUseReusableTemplates && (
            <Lock className="h-3 w-3" />
          )}
          Guardar plantilla
        </button>
      </div>

      {!capabilities.canUseReusableTemplates && (
        <div className="flex flex-col gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-[11px] text-amber-200 sm:flex-row sm:items-center sm:justify-between">
          <span>
            <strong className="text-amber-300">Función Coach Pro:</strong> desbloquea
            plantillas reutilizables ilimitadas, cero anuncios y reportes PDF con tu marca en{" "}
            <strong className="text-white">Coach Pro ($599 MXN/mes)</strong>.
          </span>
          <Link
            href="/coach/plans?tab=saas&reason=workouts"
            className="w-fit shrink-0 rounded-full bg-emerald-500 px-3 py-1 font-bold text-[#0a0a0a] hover:bg-emerald-400"
          >
            Subir plan →
          </Link>
        </div>
      )}

      {/* 1. Alumno y Datos de Rutina */}
      <div className="space-y-3 rounded-xl border border-white/[0.06] bg-[#060607]/70 p-3.5">
        {!saveAsTemplate && (
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
              Alumno destino
            </label>
            <select
              value={targetStudentId}
              onChange={(e) => handleSelectStudent(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0e0f12] px-3 py-2 text-sm font-medium text-white outline-none focus:border-emerald-500/60"
            >
              {activeStudents.length === 0 ? (
                <option value="">Sin alumnos activos aún</option>
              ) : (
                activeStudents.map((s) => (
                  <option key={s.id} value={s.student_id || ""}>
                    {s.invited_name} ({s.gender === "male" ? "Hombre" : "Mujer"}{" "}
                    · {s.subscription_plan_name})
                  </option>
                ))
              )}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Nombre de la rutina
            </label>
            <input
              type="text"
              required
              value={routineTitle}
              onChange={(e) => setRoutineTitle(e.target.value)}
              placeholder="Ej. Hipertrofia Tren Superior · Mes 1"
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0e0f12] px-3.5 py-2 text-sm text-white outline-none focus:border-emerald-500/60"
            />
          </div>

          {/* Selector Multi-Día / Sesiones */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-zinc-300">
                Días / Sesiones ({draftDays.length})
              </label>
              <button
                type="button"
                onClick={addDraftDay}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300 transition hover:bg-emerald-500/25"
              >
                <Plus className="h-3 w-3" />
                Agregar día
              </button>
            </div>
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
              {draftDays.map((d, idx) => (
                <div key={d.id} className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => setActiveDraftDayIdx(idx)}
                    className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                      idx === activeDraftDayIdx
                        ? "bg-emerald-500 text-zinc-950"
                        : "border border-white/10 bg-[#0e0f12] text-zinc-400 hover:text-white"
                    }`}
                  >
                    Día {idx + 1} ({d.exercises.length})
                  </button>
                  {draftDays.length > 1 && idx === activeDraftDayIdx && (
                    <button
                      type="button"
                      onClick={() => removeDraftDay(idx)}
                      aria-label="Eliminar día"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 hover:bg-rose-500/15 hover:text-rose-400"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Título del Día {activeDraftDayIdx + 1}
            </label>
            <input
              type="text"
              required
              value={activeDraftDay?.title || ""}
              onChange={(e) => updateActiveDraftDay({ title: e.target.value })}
              placeholder="Ej. Día 1: Pecho, Hombro y Tríceps"
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0e0f12] px-3.5 py-2 text-sm text-white outline-none focus:border-emerald-500/60"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Objetivo
            </label>
            <select
              value={routineGoal}
              onChange={(e) => setRoutineGoal(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0e0f12] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500/60"
            >
              {ROUTINE_GOALS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Nivel
            </label>
            <select
              value={routineLevel}
              onChange={(e) =>
                setRoutineLevel(
                  e.target.value as "principiante" | "intermedio" | "avanzado"
                )
              }
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0e0f12] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500/60"
            >
              <option value="principiante">Principiante</option>
              <option value="intermedio">Intermedio</option>
              <option value="avanzado">Avanzado</option>
            </select>
          </div>
        </div>
      </div>

      {/* 2. Vigencia y Días en Calendario */}
      <div className="space-y-3.5 rounded-xl border border-white/[0.06] bg-[#060607]/70 p-3.5">
        {!saveAsTemplate && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                <CalendarDays className="h-3.5 w-3.5 text-emerald-400" />
                Vigencia en calendario
              </label>
              <div className="flex flex-wrap gap-1">
                {DURATION_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyDurationPreset(preset.days)}
                    className="rounded-lg border border-white/10 bg-[#0e0f12] px-2 py-1 text-[10px] font-semibold text-zinc-300 transition hover:border-emerald-500/50 hover:text-emerald-300"
                  >
                    {preset.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setEndDate("");
                    setDateError(null);
                  }}
                  className={`rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${
                    !endDate
                      ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                      : "border-white/10 bg-[#0e0f12] text-zinc-400 hover:text-white"
                  }`}
                >
                  Sin fin
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                  Fecha de inicio
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setDateError(null);
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0e0f12] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500/60"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                  Fecha de fin
                </label>
                <input
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setDateError(null);
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0e0f12] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500/60"
                />
              </div>
            </div>

            {dateError && (
              <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-300">
                {dateError}
              </p>
            )}
          </div>
        )}

        {/* Días de la semana para el día activo */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-zinc-200">
              Días en calendario (Día {activeDraftDayIdx + 1})
            </label>
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => updateActiveDraftDay({ assigned_weekdays: [1, 3, 5] })}
                className="rounded-md border border-white/10 bg-[#0e0f12] px-2 py-0.5 text-[10px] font-medium text-zinc-400 hover:text-white"
              >
                L-M-V
              </button>
              <button
                type="button"
                onClick={() => updateActiveDraftDay({ assigned_weekdays: [1, 2, 4, 5] })}
                className="rounded-md border border-white/10 bg-[#0e0f12] px-2 py-0.5 text-[10px] font-medium text-zinc-400 hover:text-white"
              >
                L-M-J-V
              </button>
              <button
                type="button"
                onClick={() => updateActiveDraftDay({ assigned_weekdays: [1, 2, 3, 4, 5] })}
                className="rounded-md border border-white/10 bg-[#0e0f12] px-2 py-0.5 text-[10px] font-medium text-zinc-400 hover:text-white"
              >
                Lun-Vie
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAYS.map((wd) => {
              const active = (activeDraftDay?.assigned_weekdays || []).includes(wd.num);
              return (
                <button
                  key={wd.num}
                  type="button"
                  onClick={() => toggleWeekday(wd.num)}
                  className={`flex min-h-[40px] items-center justify-center rounded-xl text-xs font-bold transition active:scale-95 ${
                    active
                      ? "bg-emerald-500 text-zinc-950 shadow-sm"
                      : "border border-white/10 bg-[#0e0f12] text-zinc-400 hover:border-white/25 hover:text-white"
                  }`}
                >
                  {wd.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Resumen visual de vigencia */}
        {!saveAsTemplate && (
          <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.07] px-3 py-2 text-[11px] text-emerald-200">
            {startDate && endDate ? (
              <span>
                Se iluminará en el calendario del{" "}
                <strong className="text-white">
                  {formatShortEsDate(startDate)}
                </strong>{" "}
                al{" "}
                <strong className="text-white">
                  {formatShortEsDate(endDate)}
                </strong>{" "}
                ·{" "}
                <strong className="text-emerald-300">
                  {scheduledSessionsCount} sesiones
                </strong>
              </span>
            ) : startDate ? (
              <span>
                Activa desde el{" "}
                <strong className="text-white">
                  {formatShortEsDate(startDate)}
                </strong>{" "}
                sin fecha de cierre ({allAssignedWeekdays.length} días/sem).
              </span>
            ) : (
              <span>
                Sin rango fijo ({allAssignedWeekdays.length} días/sem).
              </span>
            )}
          </div>
        )}
      </div>

      {/* 3. Notas generales del Coach */}
      <div>
        <label className="mb-1.5 block text-xs font-medium text-zinc-400">
          Indicaciones generales / Cardio / Abdomen (opcional)
        </label>
        <textarea
          rows={2}
          value={routineDescription}
          onChange={(e) => setRoutineDescription(e.target.value)}
          placeholder="Ej. Calentar 8 min, cardio LISS 20 min al terminar, abdomen 3 circuitos..."
          className="w-full rounded-xl border border-white/15 bg-[#060607] px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500/60"
        />
      </div>

      {/* 4. Lista de ejercicios seleccionados para el día activo */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-zinc-300">
            Ejercicios Día {activeDraftDayIdx + 1} ({draftExercises.length})
          </p>
          {draftExercises.length > 0 && (
            <span className="text-[11px] text-zinc-500">
              ~{Math.max(35, draftExercises.length * 10)} min aprox.
            </span>
          )}
        </div>

        <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
          {draftExercises.map((ex, idx) => (
            <div
              key={ex.id}
              className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#060607] p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  {ex.media_url && (
                    <img
                      src={ex.media_url}
                      alt={ex.name}
                      className="h-9 w-11 shrink-0 rounded-lg border border-white/10 object-cover"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-white">
                      {idx + 1}. {ex.name}
                    </p>
                    <p className="text-[10px] text-emerald-400">
                      {ex.muscle_group}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveDraftExercise(idx, -1)}
                    aria-label="Subir ejercicio"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 hover:bg-white/[0.06] hover:text-white disabled:opacity-30"
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === draftExercises.length - 1}
                    onClick={() => moveDraftExercise(idx, 1)}
                    aria-label="Bajar ejercicio"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 hover:bg-white/[0.06] hover:text-white disabled:opacity-30"
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeDraftExercise(ex.id)}
                    aria-label="Quitar ejercicio"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 hover:bg-rose-500/10 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-1.5">
                <div>
                  <label className="mb-0.5 block text-[10px] text-zinc-500">
                    Series
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={ex.sets}
                    onChange={(e) =>
                      updateDraftExercise(ex.id, {
                        sets: Number(e.target.value) || 3,
                      })
                    }
                    className="min-h-[38px] w-full rounded-lg border border-white/10 bg-[#0e0f12] px-2.5 py-1 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[10px] text-zinc-500">
                    Reps / Tiempo
                  </label>
                  <input
                    type="text"
                    value={ex.reps}
                    onChange={(e) =>
                      updateDraftExercise(ex.id, { reps: e.target.value })
                    }
                    placeholder="10-12"
                    className="min-h-[38px] w-full rounded-lg border border-white/10 bg-[#0e0f12] px-2.5 py-1 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[10px] text-zinc-500">
                    Descanso (s)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="300"
                    value={ex.rest_seconds}
                    onChange={(e) =>
                      updateDraftExercise(ex.id, {
                        rest_seconds: Number(e.target.value) || 0,
                      })
                    }
                    className="min-h-[38px] w-full rounded-lg border border-white/10 bg-[#0e0f12] px-2.5 py-1 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[10px] text-zinc-500">
                    Peso / RPE
                  </label>
                  <input
                    type="text"
                    value={ex.target_weight_or_rpe || ""}
                    onChange={(e) =>
                      updateDraftExercise(ex.id, {
                        target_weight_or_rpe: e.target.value,
                      })
                    }
                    placeholder="RPE 8"
                    className="min-h-[38px] w-full rounded-lg border border-white/10 bg-[#0e0f12] px-2.5 py-1 text-xs text-white"
                  />
                </div>
              </div>

              {/* Nota técnica estructurada (Dropset, descendente, circuito, cardio/abdomen) */}
              <div className="space-y-1.5">
                <input
                  type="text"
                  value={ex.coach_notes || ""}
                  onChange={(e) =>
                    updateDraftExercise(ex.id, { coach_notes: e.target.value })
                  }
                  placeholder="Nota técnica (ej. Serie descendente en última serie, tempo 3-1-1...)"
                  className="w-full rounded-lg border border-white/10 bg-[#0e0f12] px-2.5 py-1.5 text-[11px] text-zinc-200 placeholder:text-zinc-500 outline-none focus:border-emerald-500/50"
                />
                <div className="no-scrollbar flex gap-1 overflow-x-auto pb-0.5">
                  {TECHNIQUE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        updateDraftExercise(ex.id, {
                          coach_notes: ex.coach_notes
                            ? `${ex.coach_notes} · ${preset}`
                            : preset,
                        })
                      }
                      className="shrink-0 rounded-md border border-white/10 bg-[#0e0f12] px-2 py-0.5 text-[10px] text-zinc-400 transition hover:border-emerald-500/40 hover:text-emerald-300"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ))}
          {draftExercises.length === 0 && (
            <div className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-xs text-zinc-400">
              Toca <strong className="text-white">&ldquo;Agregar a la Rutina&rdquo;</strong>{" "}
              en cualquier ejercicio del catálogo anatómico.
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
          Rutinas
        </h1>

        <div className="flex items-center gap-2">
          {/* Gender Preview Switcher */}
          <div className="flex flex-1 rounded-lg border border-white/10 bg-[#060607] p-1 text-xs font-medium sm:flex-none">
            <button
              type="button"
              onClick={() => setPreviewGender("female")}
              className={`flex-1 whitespace-nowrap rounded-md px-3 py-1.5 transition sm:flex-none ${
                previewGender === "female"
                  ? "bg-emerald-500 text-zinc-950 font-semibold"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Mujer
            </button>
            <button
              type="button"
              onClick={() => setPreviewGender("male")}
              className={`flex-1 whitespace-nowrap rounded-md px-3 py-1.5 transition sm:flex-none ${
                previewGender === "male"
                  ? "bg-emerald-500 text-zinc-950 font-semibold"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Hombre
            </button>
          </div>

          <button
            type="button"
            onClick={() => setCustomModalOpen(true)}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-[#0e0f12] px-3.5 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40 hover:text-white"
          >
            <Upload className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span>Subir</span>
            <span className="hidden sm:inline">secuencia</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {toast}
        </div>
      )}

      {/* Clean Top Navigation Tabs + Instant Assign Trigger */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 gap-1.5">
          <button
            type="button"
            onClick={() => setViewTab("catalog")}
            className={`inline-flex h-9 items-center whitespace-nowrap rounded-lg px-3 text-xs font-medium transition sm:h-10 sm:px-4 ${
              viewTab === "catalog"
                ? "bg-emerald-500 text-zinc-950 font-semibold"
                : "border border-white/10 bg-[#0e0f12] text-zinc-400 hover:text-white"
            }`}
          >
            Catálogo ({filteredCatalog.length})
          </button>
          <button
            type="button"
            onClick={() => setViewTab("templates")}
            className={`inline-flex h-9 items-center whitespace-nowrap rounded-lg px-3 text-xs font-medium transition sm:h-10 sm:px-4 ${
              viewTab === "templates"
                ? "bg-emerald-500 text-zinc-950 font-semibold"
                : "border border-white/10 bg-[#0e0f12] text-zinc-400 hover:text-white"
            }`}
          >
            Rutinas ({workouts.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setBuilderModalOpen(true)}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-white px-3.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 sm:h-10 sm:px-4"
        >
          <Send className="h-3.5 w-3.5" />
          <span>Asignar</span>
          {totalDraftExercises > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-md bg-emerald-500 px-1.5 text-[10px] font-bold text-zinc-950">
              {totalDraftExercises}
            </span>
          )}
        </button>
      </div>

      {/* TAB: MIS RUTINAS Y PLANTILLAS (Vista Visual, PDF con Imágenes, WhatsApp y Asignación en 1 clic) */}
      {viewTab === "templates" && (
        <div className="grid gap-4 sm:grid-cols-2">
          {workouts.map((w) => {
            const totalEx = w.days.reduce((sum, d) => sum + d.exercises.length, 0);
            const previewThumbs = w.days
              .flatMap((d) => d.exercises)
              .map((ex) => ex.media_url || ex.frames?.female?.[0]?.image_url)
              .filter(Boolean)
              .slice(0, 4) as string[];
            const assignedStudent = students.find((s) => s.student_id === w.student_id);

            return (
              <div
                key={w.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-medium text-emerald-400">
                      {w.is_template
                        ? "Plantilla"
                        : assignedStudent
                        ? `Alumno: ${assignedStudent.invited_name}`
                        : "Rutina activa"}
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      {w.days.length} día(s) · {totalEx} ejerc.
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-white">
                    {w.title}
                  </h3>
                  {w.description && (
                    <p className="text-xs text-zinc-400 line-clamp-2">
                      {w.description}
                    </p>
                  )}

                  {/* Miniaturas limpias de los ejercicios de la rutina */}
                  {previewThumbs.length > 0 && (
                    <div className="flex items-center gap-1.5 pt-1">
                      {previewThumbs.map((src, i) => (
                        <img
                          key={`${w.id}-thumb-${i}`}
                          src={src}
                          alt={w.title}
                          className="h-11 w-14 rounded-lg border border-white/10 object-cover"
                        />
                      ))}
                      {totalEx > previewThumbs.length && (
                        <span className="flex h-11 min-w-11 items-center justify-center rounded-lg border border-white/10 bg-[#060607] px-2 text-[11px] font-bold text-zinc-400">
                          +{totalEx - previewThumbs.length}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Acciones profesionales: Vista previa, PDF con imágenes, Enlace público, WhatsApp */}
                  <div className="grid grid-cols-2 gap-1.5 pt-1 sm:grid-cols-4">
                    <button
                      type="button"
                      onClick={() => setPreviewWorkout(w)}
                      className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#060607] px-2 text-[11px] font-semibold text-zinc-200 transition hover:border-white/25 hover:text-white"
                    >
                      <Eye className="h-3.5 w-3.5 text-emerald-400" />
                      Visual
                    </button>
                    <button
                      type="button"
                      disabled={exportingPdfId === w.id}
                      onClick={() => handleExportRoutinePdf(w)}
                      className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#060607] px-2 text-[11px] font-semibold text-zinc-200 transition hover:border-white/25 hover:text-white disabled:opacity-50"
                    >
                      <FileDown className="h-3.5 w-3.5 text-emerald-400" />
                      {exportingPdfId === w.id ? "PDF..." : "PDF"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyPublicRoutineLink(w)}
                      className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#060607] px-2 text-[11px] font-semibold text-zinc-200 transition hover:border-emerald-500/40 hover:text-emerald-300"
                    >
                      <Link2 className="h-3.5 w-3.5 text-emerald-400" />
                      Link público
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShareRoutineWhatsApp(w)}
                      className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </button>
                  </div>
                </div>

                {quickAssignTemplateId === w.id ? (
                  <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#060607] p-3">
                    <select
                      value={quickAssignStudentId}
                      onChange={(e) => setQuickAssignStudentId(e.target.value)}
                      className="min-h-[40px] w-full rounded-lg border border-white/10 bg-[#0e0f12] px-3 text-xs text-white"
                    >
                      {activeStudents.map((s) => (
                        <option key={s.id} value={s.student_id!}>
                          {s.invited_name}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (!quickAssignStudentId) return;
                          assignWorkoutToStudent(w.id, quickAssignStudentId);
                          setQuickAssignTemplateId(null);
                          setToast(`Rutina "${w.title}" asignada al alumno.`);
                          setTimeout(() => setToast(null), 3200);
                        }}
                        className="h-9 flex-1 rounded-full bg-white text-xs font-semibold text-zinc-950"
                      >
                        Confirmar envío
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuickAssignTemplateId(null)}
                        className="h-9 rounded-full border border-white/10 px-3 text-xs text-zinc-400"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={activeStudents.length === 0}
                    onClick={() => {
                      setQuickAssignStudentId(activeStudents[0]?.student_id || "");
                      setQuickAssignTemplateId(w.id);
                    }}
                    className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-white text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 disabled:opacity-40"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Asignar a un alumno
                  </button>
                )}
              </div>
            );
          })}
          {workouts.length === 0 && (
            <div className="col-span-full rounded-xl border border-white/[0.08] bg-[#0e0f12] py-12 text-center text-sm text-zinc-500">
              Aún no tienes rutinas guardadas. Selecciona ejercicios en el Catálogo para crear tu primera rutina.
            </div>
          )}
        </div>
      )}

      {/* Floating Sticky Action Bar (Mobile & Desktop) when exercises are selected */}
      {viewTab === "catalog" && totalDraftExercises > 0 && !builderModalOpen && (
        <div className="fixed inset-x-4 bottom-24 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-full border border-emerald-500/40 bg-[#0e0f12]/95 py-2 pl-4 pr-2 shadow-2xl backdrop-blur-xl lg:bottom-6">
          <div className="flex items-center gap-2 text-xs font-medium text-white">
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-emerald-400 px-1.5 text-[11px] font-bold text-zinc-950">
              {totalDraftExercises}
            </span>
            <span className="truncate">
              ejerc. en {draftDays.length} día(s)
            </span>
          </div>
          <button
            type="button"
            onClick={() => setBuilderModalOpen(true)}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200"
          >
            Asignar ahora
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Quick Routine Builder & Assignment Modal (Zero Scrolling Needed!) */}
      {builderModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Armar y asignar rutina"
          onClick={() => setBuilderModalOpen(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <form
            onSubmit={handlePublishRoutine}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0e0f12] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Asignar Rutina ({totalDraftExercises} ejerc. · {draftDays.length} día(s))
                </h2>
                <p className="text-[11px] text-zinc-400">
                  Organiza días, series, descansos y notas técnicas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBuilderModalOpen(false)}
                aria-label="Cerrar"
                className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5">
              {renderBuilderFields()}
            </div>

            <div className="border-t border-white/[0.08] p-4">
              <button
                type="submit"
                disabled={
                  totalDraftExercises === 0 ||
                  (!saveAsTemplate && activeStudents.length === 0)
                }
                className="min-h-[46px] w-full rounded-xl bg-white text-sm font-bold text-zinc-950 transition hover:bg-zinc-200 active:scale-[0.98] disabled:opacity-40"
              >
                {saveAsTemplate
                  ? "Guardar como Plantilla"
                  : activeStudents.length === 0
                  ? "Activa un alumno primero para publicar"
                  : "Publicar Rutina Visual al Alumno"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal de Vista Previa Visual de Rutina (Coach) */}
      {previewWorkout && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Vista previa visual de rutina"
          onClick={() => setPreviewWorkout(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0e0f12] shadow-2xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  Vista Previa Visual · {previewWorkout.days.length} día(s)
                </span>
                <h2 className="truncate text-lg font-bold text-white">
                  {previewWorkout.title}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={exportingPdfId === previewWorkout.id}
                  onClick={() => handleExportRoutinePdf(previewWorkout)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-bold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50"
                >
                  <FileDown className="h-3.5 w-3.5" />
                  {exportingPdfId === previewWorkout.id ? "Generando..." : "PDF con Fotos"}
                </button>
                <button
                  type="button"
                  onClick={() => handleShareRoutineWhatsApp(previewWorkout)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewWorkout(null)}
                  aria-label="Cerrar vista previa"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.06] hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {previewWorkout.description && (
                <p className="rounded-xl border border-white/[0.08] bg-[#060607] p-3 text-xs text-zinc-300">
                  {previewWorkout.description}
                </p>
              )}

              {previewWorkout.days.map((day) => (
                <div
                  key={day.id}
                  className="space-y-3 rounded-xl border border-white/[0.08] bg-[#060607] p-4"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-2.5">
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        Día {day.day_number}: {day.title}
                      </h3>
                      {day.focus_area && (
                        <p className="text-[11px] text-emerald-400">
                          Enfoque: {day.focus_area}
                        </p>
                      )}
                    </div>
                    <span className="rounded-md bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-zinc-300">
                      {day.exercises.length} ejercicios
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {day.exercises.map((ex, idx) => (
                      <div
                        key={ex.id}
                        className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-[#0e0f12] p-3"
                      >
                        <ExerciseVisualDemo
                          name={ex.name}
                          gender={previewGender}
                          frames={ex.frames}
                          frameIntervalMs={ex.frame_interval_ms}
                          mediaUrl={ex.media_url}
                          mediaType={ex.media_type}
                          primaryMuscles={ex.primary_muscles}
                          secondaryMuscles={ex.secondary_muscles}
                          instructions={ex.instructions}
                          compact
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-white">
                              {idx + 1}. {ex.name}
                            </span>
                            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                              {ex.muscle_group}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2 text-[11px] text-zinc-300">
                            <span className="font-bold text-white">
                              {ex.sets} × {ex.reps}
                            </span>
                            <span>· Descanso {ex.rest_seconds}s</span>
                            {ex.target_weight_or_rpe && (
                              <span className="text-emerald-300">
                                · {ex.target_weight_or_rpe}
                              </span>
                            )}
                          </div>
                          {ex.coach_notes && (
                            <p className="text-[11px] text-amber-200/90">
                              Nota técnica: {ex.coach_notes}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {viewTab === "catalog" && (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT: Visual Anatomical Exercise Catalog */}
        <section className="min-w-0 space-y-4 lg:col-span-7">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Busca como en el gym (ej. press inclinado, pájaros, copa, predicador, costurera, remo t)..."
              className="w-full rounded-xl border border-white/[0.08] bg-[#0e0f12] py-2.5 pl-9 pr-9 text-xs text-white outline-none transition focus:border-emerald-500/60"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Muscle Group Pills */}
          <div className="no-scrollbar flex max-w-full gap-1.5 overflow-x-auto pb-1">
            {MUSCLE_GROUPS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroupFilter(g)}
                className={`h-8 shrink-0 rounded-lg px-3 text-xs font-medium transition ${
                  groupFilter === g
                    ? "bg-emerald-500 text-zinc-950 font-semibold"
                    : "border border-white/10 bg-[#0e0f12] text-zinc-400 hover:border-white/25 hover:text-white"
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          {loadingCatalog ? (
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Cargando catálogo completo de Free Exercise DB...
            </div>
          ) : (
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>
                Mostrando <strong className="text-white">{filteredCatalog.length}</strong> de{" "}
                <strong className="text-white">{allFilteredCatalog.length}</strong> ejercicios
              </span>
              <span className="text-zinc-500">Free Exercise DB</span>
            </div>
          )}

          {/* Exercise Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {filteredCatalog.map((item) => {
              const addedCount = draftExercises.filter(
                (d) => d.exercise_library_id === item.id
              ).length;
              return (
                <div
                  key={item.id}
                  className={`flex min-w-0 flex-col justify-between gap-3 rounded-xl border bg-[#0e0f12] p-3.5 transition ${
                    addedCount > 0
                      ? "border-emerald-500/40"
                      : "border-white/[0.08] hover:border-white/20"
                  }`}
                >
                  <div className="flex min-w-0 gap-3">
                    <ExerciseVisualDemo
                      name={item.name}
                      gender={previewGender}
                      frames={item.frames}
                      frameIntervalMs={item.frame_interval_ms}
                      mediaUrl={item.media_url}
                      mediaType={item.media_type}
                      primaryMuscles={item.primary_muscles}
                      secondaryMuscles={item.secondary_muscles}
                      instructions={item.instructions}
                      compact
                    />
                    <div className="min-w-0 flex-1">
                      <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-emerald-400">
                        {item.muscle_group}
                      </span>
                      <h3 className="mt-1.5 text-xs font-semibold text-white">
                        {item.name}
                      </h3>
                      <p className="mt-0.5 text-[11px] text-zinc-400">
                        {item.equipment}
                      </p>
                      {item.primary_muscles && item.primary_muscles.length > 0 && (
                        <p className="mt-1 truncate text-[10px] font-medium text-zinc-400">
                          {item.primary_muscles.join(" · ")}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddFromCatalog(item)}
                    className={`inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition active:scale-[0.98] ${
                      addedCount > 0
                        ? "border-emerald-500/40 bg-emerald-500 text-zinc-950 font-semibold hover:bg-emerald-400"
                        : "border-white/10 bg-white/[0.04] text-zinc-200 hover:border-emerald-500/50 hover:bg-emerald-500 hover:text-zinc-950"
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {addedCount > 0
                      ? `Agregado (${addedCount}) · Añadir otro`
                      : "Agregar a la Rutina"}
                  </button>
                </div>
              );
            })}
          </div>

          {hasMoreCatalog && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 48)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-5 text-xs font-semibold text-white transition hover:border-emerald-500/50 hover:bg-emerald-500/10 hover:text-emerald-300"
              >
                Cargar más ejercicios ({allFilteredCatalog.length - filteredCatalog.length} restantes)
              </button>
            </div>
          )}

          {filteredCatalog.length === 0 && (
            <div className="rounded-xl border border-dashed border-white/[0.08] bg-[#0e0f12]/40 p-8 text-center">
              <p className="text-sm font-bold text-white">
                No encontramos ejercicios con esa búsqueda
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Prueba otro músculo o sube tu propia secuencia de fotogramas.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setGroupFilter("Todos");
                }}
                className="mt-4 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-bold text-white transition hover:bg-white/[0.12]"
              >
                Ver todo el catálogo
              </button>
            </div>
          )}
        </section>

        {/* RIGHT: Active Routine Builder (Desktop sidebar — Mobile uses floating bar + modal) */}
        <form
          id="routine-builder"
          onSubmit={handlePublishRoutine}
          className="hidden h-fit min-w-0 scroll-mt-20 space-y-4 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-4 sm:p-5 lg:sticky lg:top-6 lg:col-span-5 lg:block"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">
              Armar y Asignar Rutina
            </h2>
            <span className="rounded-md bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              {totalDraftExercises} ejerc. · {draftDays.length} día(s)
            </span>
          </div>

          {renderBuilderFields()}

          <button
            type="submit"
            disabled={
              totalDraftExercises === 0 ||
              (!saveAsTemplate && activeStudents.length === 0)
            }
            className="min-h-[46px] w-full rounded-xl bg-white py-3 text-sm font-bold text-zinc-950 transition hover:bg-zinc-200 active:scale-[0.98] disabled:opacity-40"
          >
            {saveAsTemplate
              ? "Guardar como Plantilla"
              : activeStudents.length === 0
              ? "Activa un alumno primero para publicar"
              : "Publicar Rutina Visual al Alumno"}
          </button>
        </form>
      </div>
      )}

      {/* Custom 3-4 Frame Sequence Modal */}
      {customModalOpen && (
        <div
          onClick={() => setCustomModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-white/[0.08] bg-[#0e0f12] p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white">
                  Configurar Secuencia de 3–4 Fotogramas
                </h2>
                <p className="text-[11px] text-zinc-400">
                  Sube URLs de Supabase Storage o imágenes Dark UI por fase.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCustomModalOpen(false)}
                aria-label="Cerrar modal"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomExercise} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs text-zinc-300">
                  Nombre del ejercicio *
                </label>
                <input
                  type="text"
                  required
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Ej. Sentadilla Hack Profunda"
                  className="w-full rounded-xl border border-white/15 bg-[#060607] px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-300">
                    Grupo muscular
                  </label>
                  <select
                    value={customGroup}
                    onChange={(e) =>
                      setCustomGroup(e.target.value as MuscleGroup)
                    }
                    className="w-full rounded-xl border border-white/15 bg-[#060607] px-2.5 py-2 text-xs text-white"
                  >
                    {MUSCLE_GROUPS.filter((g) => g !== "Todos").map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-300">
                    Variante género
                  </label>
                  <select
                    value={customGenderVariant}
                    onChange={(e) =>
                      setCustomGenderVariant(e.target.value as Gender)
                    }
                    className="w-full rounded-xl border border-white/15 bg-[#060607] px-2.5 py-2 text-xs text-white"
                  >
                    <option value="female">Mujer</option>
                    <option value="male">Hombre</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-300">
                    Velocidad (ms)
                  </label>
                  <input
                    type="number"
                    min={450}
                    max={1100}
                    step={50}
                    value={customInterval}
                    onChange={(e) => setCustomInterval(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#060607] px-2.5 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-300">
                    Músculos principales
                  </label>
                  <input
                    type="text"
                    value={customPrimaryMuscles}
                    onChange={(e) => setCustomPrimaryMuscles(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#060607] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-300">
                    Músculos secundarios
                  </label>
                  <input
                    type="text"
                    value={customSecondaryMuscles}
                    onChange={(e) => setCustomSecondaryMuscles(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#060607] px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-white/[0.08] bg-[#060607] p-3">
                <p className="text-[11px] font-bold text-emerald-400">
                  Secuencia de Fotogramas (URLs de Supabase Storage o local)
                </p>
                <input
                  type="text"
                  value={frame1Url}
                  onChange={(e) => setFrame1Url(e.target.value)}
                  placeholder="Fase 1 (Inicio) — https://..."
                  className="w-full rounded-lg border border-white/[0.08] bg-[#0e0f12] px-3 py-1.5 text-xs text-white"
                />
                <input
                  type="text"
                  value={frame2Url}
                  onChange={(e) => setFrame2Url(e.target.value)}
                  placeholder="Fase 2 (Ejecución) — https://..."
                  className="w-full rounded-lg border border-white/[0.08] bg-[#0e0f12] px-3 py-1.5 text-xs text-white"
                />
                <input
                  type="text"
                  value={frame3Url}
                  onChange={(e) => setFrame3Url(e.target.value)}
                  placeholder="Fase 3 (Contracción máxima) — https://..."
                  className="w-full rounded-lg border border-white/[0.08] bg-[#0e0f12] px-3 py-1.5 text-xs text-white"
                />
                <input
                  type="text"
                  value={frame4Url}
                  onChange={(e) => setFrame4Url(e.target.value)}
                  placeholder="Fase 4 (Retorno - opcional) — https://..."
                  className="w-full rounded-lg border border-white/[0.08] bg-[#0e0f12] px-3 py-1.5 text-xs text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-zinc-300">
                  Equipo e instrucciones técnicas
                </label>
                <textarea
                  rows={2}
                  value={customInstructions}
                  onChange={(e) => setCustomInstructions(e.target.value)}
                  placeholder="Pasos breves de ejecución correcta..."
                  className="w-full rounded-xl border border-white/15 bg-[#060607] p-2.5 text-xs text-white"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-white hover:bg-zinc-200 py-3 text-xs font-bold text-zinc-950"
              >
                Guardar Secuencia en Biblioteca
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
