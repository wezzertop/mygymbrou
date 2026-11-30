"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { ExerciseVisualDemo } from "@/components/ExerciseVisualDemo";
import {
  filterAndRankExercises,
  loadLiveExerciseCatalog,
} from "@/lib/live-exercise-catalog";
import {
  ExerciseLibraryItem,
  Gender,
  MuscleGroup,
  WorkoutExercise,
  WorkoutPlan,
} from "@/types/database";
import {
  Button,
  ResponsiveModal,
  UI_INPUT,
  useHideCoachFab,
} from "@/components/ui";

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

interface StudentRoutineBuilderViewProps {
  studentId: string;
  gender?: Gender;
  fallbackLibrary: ExerciseLibraryItem[];
  initialPlan?: WorkoutPlan | null;
  onCancel: () => void;
  onSavePlan: (
    plan: Omit<WorkoutPlan, "id" | "created_at">,
    editingWorkoutId?: string
  ) => void;
}

export function StudentRoutineBuilderView({
  studentId,
  gender = "female",
  fallbackLibrary,
  initialPlan = null,
  onCancel,
  onSavePlan,
}: StudentRoutineBuilderViewProps) {
  const isEditing = Boolean(initialPlan?.id);

  // Ocultar el FAB global mientras el alumno está armando/editando su rutina
  useHideCoachFab(true);

  const [builderModalOpen, setBuilderModalOpen] = useState(false);

  // Catalog state (identical to Coach Workouts)
  const [groupFilter, setGroupFilter] = useState<"Todos" | MuscleGroup>("Todos");
  const [equipmentFilter, setEquipmentFilter] = useState<string>("Todos");
  const [search, setSearch] = useState("");
  const [previewGender, setPreviewGender] = useState<Gender>(gender);
  const [externalExercises, setExternalExercises] = useState<
    ExerciseLibraryItem[]
  >([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [visibleCount, setVisibleCount] = useState(48);

  // Routine Builder state (Multi-día, igual al Coach)
  const [routineTitle, setRoutineTitle] = useState(
    initialPlan?.title || "Mi Rutina Personalizada"
  );
  const [routineGoal, setRoutineGoal] = useState(
    initialPlan?.goal || "Hipertrofia"
  );
  const [routineLevel, setRoutineLevel] = useState<
    "principiante" | "intermedio" | "avanzado"
  >(initialPlan?.level || "intermedio");
  const [routineDescription, setRoutineDescription] = useState(
    initialPlan?.description || ""
  );
  const [startDate, setStartDate] = useState(() =>
    initialPlan?.start_date !== undefined
      ? initialPlan.start_date || ""
      : toLocalIsoDate(new Date())
  );
  const [endDate, setEndDate] = useState(() =>
    initialPlan?.end_date !== undefined
      ? initialPlan.end_date || ""
      : addDaysToIso(toLocalIsoDate(new Date()), 27)
  );
  const [draftDays, setDraftDays] = useState<DraftDay[]>(() => {
    if (initialPlan?.days && initialPlan.days.length > 0) {
      return initialPlan.days.map((d, idx) => ({
        id: d.id || `self-day-edit-${idx + 1}`,
        title: d.title || `Día ${idx + 1}`,
        focus_area: d.focus_area || "General",
        assigned_weekdays:
          Array.isArray(d.assigned_weekdays) && d.assigned_weekdays.length > 0
            ? [...d.assigned_weekdays]
            : [1, 3, 5],
        exercises: (d.exercises || []).map((ex) => ({ ...ex })),
      }));
    }
    return [
      {
        id: `self-day-${Date.now()}-1`,
        title: "Día 1: Fuerza y Tonificación",
        focus_area: "General",
        assigned_weekdays: [1, 3, 5],
        exercises: [],
      },
    ];
  });
  const [activeDraftDayIdx, setActiveDraftDayIdx] = useState(0);
  const [dateError, setDateError] = useState<string | null>(null);

  useEffect(() => {
    setVisibleCount(48);
  }, [groupFilter, equipmentFilter, search]);

  useEffect(() => {
    let active = true;
    setLoadingCatalog(true);
    loadLiveExerciseCatalog()
      .then((list) => {
        if (active && list.length > 0) setExternalExercises(list);
      })
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const baseCatalog =
    externalExercises.length > 0 ? externalExercises : fallbackLibrary;

  const availableEquipments = Array.from(
    new Set(
      baseCatalog
        .map((e) => (e.equipment || "").trim())
        .filter((eq) => eq.length > 0)
    )
  ).sort((a, b) => a.localeCompare(b, "es"));

  const allFilteredCatalog = filterAndRankExercises(
    baseCatalog,
    search,
    groupFilter
  ).filter((item) =>
    equipmentFilter === "Todos"
      ? true
      : (item.equipment || "").toLowerCase() === equipmentFilter.toLowerCase()
  );
  const filteredCatalog = allFilteredCatalog.slice(0, visibleCount);
  const hasMoreCatalog = allFilteredCatalog.length > visibleCount;

  const activeDraftDay = draftDays[activeDraftDayIdx] || draftDays[0];
  const draftExercises = activeDraftDay?.exercises || [];
  const totalDraftExercises = draftDays.reduce(
    (sum, d) => sum + d.exercises.length,
    0
  );
  const allAssignedWeekdays = Array.from(
    new Set(draftDays.flatMap((d) => d.assigned_weekdays))
  );

  const scheduledSessionsCount =
    startDate && endDate
      ? countSessionsInRange(startDate, endDate, allAssignedWeekdays)
      : null;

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
        id: `self-day-${Date.now()}-${nextNum}`,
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

  const applyDurationPreset = (days: number) => {
    const base = startDate || toLocalIsoDate(new Date());
    setStartDate(base);
    setEndDate(addDaysToIso(base, days));
    setDateError(null);
  };

  const handleAddFromCatalog = (item: ExerciseLibraryItem) => {
    const currentList = activeDraftDay?.exercises || [];
    const next: WorkoutExercise = {
      id: `self-ex-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      workout_day_id: activeDraftDay?.id || "self-day",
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

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setDateError(null);
    const nonEmptyDays = draftDays.filter((d) => d.exercises.length > 0);
    if (nonEmptyDays.length === 0) return;
    if (startDate && endDate && endDate < startDate) {
      setDateError(
        "La fecha de fin debe ser igual o posterior a la fecha de inicio."
      );
      return;
    }

    const baseTs = Date.now();
    onSavePlan(
      {
        coach_id: studentId,
        student_id: studentId,
        is_template: false,
        title: routineTitle.trim() || "Mi Rutina Personalizada",
        description:
          routineDescription.trim() ||
          "Rutina personal estructurada por días con ejercicios, descansos y notas técnicas.",
        goal: routineGoal,
        level: routineLevel,
        start_date: startDate || null,
        end_date: endDate || null,
        is_active: true,
        days: nonEmptyDays.map((d, dayIdx) => {
          const dayId = `self-day-${baseTs}-${dayIdx + 1}`;
          return {
            id: dayId,
            workout_id: initialPlan?.id || "pending",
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
      },
      initialPlan?.id
    );
    setBuilderModalOpen(false);
  };

  const renderBuilderFields = () => (
    <div className="space-y-4">
      {/* 1. Datos de Rutina y Días */}
      <div className="space-y-3 sm:rounded-xl sm:border sm:border-white/[0.06] sm:bg-[#060607]/70 sm:p-3.5">
        <div className="grid grid-cols-1 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Nombre de tu rutina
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
      <div className="space-y-3.5 border-t border-white/[0.08] pt-4 sm:rounded-xl sm:border sm:border-white/[0.06] sm:bg-[#060607]/70 sm:p-3.5">
        <div className="space-y-2.5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
              <CalendarDays className="h-3.5 w-3.5 text-emerald-400" />
              Vigencia en calendario
            </label>
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
              {DURATION_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyDurationPreset(preset.days)}
                  className="h-7 shrink-0 rounded-lg border border-white/10 bg-[#0e0f12] px-2.5 text-[11px] font-medium text-zinc-300 transition hover:border-emerald-500/50 hover:text-emerald-300"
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

        {/* Días de la semana para el día activo */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-zinc-200">
              Días en calendario (Día {activeDraftDayIdx + 1})
            </label>
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() =>
                  updateActiveDraftDay({ assigned_weekdays: [1, 3, 5] })
                }
                className="rounded-md border border-white/10 bg-[#0e0f12] px-2 py-0.5 text-[10px] font-medium text-zinc-400 hover:text-white"
              >
                L-M-V
              </button>
              <button
                type="button"
                onClick={() =>
                  updateActiveDraftDay({ assigned_weekdays: [1, 2, 4, 5] })
                }
                className="rounded-md border border-white/10 bg-[#0e0f12] px-2 py-0.5 text-[10px] font-medium text-zinc-400 hover:text-white"
              >
                L-M-J-V
              </button>
              <button
                type="button"
                onClick={() =>
                  updateActiveDraftDay({ assigned_weekdays: [1, 2, 3, 4, 5] })
                }
                className="rounded-md border border-white/10 bg-[#0e0f12] px-2 py-0.5 text-[10px] font-medium text-zinc-400 hover:text-white"
              >
                Lun-Vie
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAYS.map((wd) => {
              const active = (activeDraftDay?.assigned_weekdays || []).includes(
                wd.num
              );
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
        <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.07] px-3 py-2 text-[11px] text-emerald-200">
          {startDate && endDate ? (
            <span>
              Se iluminará en tu calendario del{" "}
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
      </div>

      {/* 3. Indicaciones generales */}
      <div>
        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
          Indicaciones generales / Cardio / Abdomen (opcional)
        </label>
        <textarea
          rows={3}
          value={routineDescription}
          onChange={(e) => setRoutineDescription(e.target.value)}
          placeholder="Ej. Calentar 8 min, cardio LISS 20 min al terminar, abdomen 3 circuitos..."
          className={UI_INPUT.textarea}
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
                        sets: Math.max(1, Number(e.target.value) || 3),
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
                    onChange={(e) => {
                      const parsed = Number(e.target.value);
                      updateDraftExercise(ex.id, {
                        rest_seconds: Number.isFinite(parsed)
                          ? Math.max(0, parsed)
                          : 0,
                      });
                    }}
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

              {/* Nota técnica estructurada */}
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
              Toca{" "}
              <strong className="text-white">
                &ldquo;Agregar a la Rutina&rdquo;
              </strong>{" "}
              en cualquier ejercicio del catálogo anatómico.
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4 pb-28 sm:space-y-5">
      {/* Top Bar: Back + Title + Quick Configure Button on Mobile */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Volver a mis rutinas"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#0e0f12] text-zinc-300 transition hover:border-white/25 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold tracking-tight text-white sm:text-2xl">
              {isEditing ? "Editar Mi Rutina" : "Crear Mi Rutina"}
            </h1>
            <p className="truncate text-[11px] text-zinc-400">
              Día {activeDraftDayIdx + 1} activo · {totalDraftExercises} ejerc.
              seleccionados
            </p>
          </div>
        </div>

        {/* Mobile quick button to open routine configuration modal directly (helpful when editing) */}
        <button
          type="button"
          onClick={() => setBuilderModalOpen(true)}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25 lg:hidden"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Configurar</span>
          {totalDraftExercises > 0 && (
            <span className="rounded-full bg-emerald-500 px-1.5 py-0.2 text-[10px] font-extrabold text-zinc-950">
              {totalDraftExercises}
            </span>
          )}
        </button>
      </div>

      {/* Discreet Floating Save/Configure Pill (Mobile & Tablet; Desktop uses sticky right sidebar) */}
      {totalDraftExercises > 0 && !builderModalOpen && (
        <button
          type="button"
          onClick={() => setBuilderModalOpen(true)}
          aria-label={`Configurar y guardar rutina con ${totalDraftExercises} ejercicios`}
          className="bottom-above-nav fixed right-4 z-40 inline-flex h-11 items-center gap-2 rounded-full border border-emerald-400/50 bg-[#0e0f12]/95 pl-2.5 pr-4 text-xs font-semibold text-white shadow-[0_8px_24px_rgba(0,0,0,0.6)] backdrop-blur-xl transition hover:border-emerald-400 hover:bg-[#14171c] active:scale-95 lg:hidden"
        >
          <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-emerald-500 px-1.5 text-[11px] font-bold text-zinc-950">
            {totalDraftExercises}
          </span>
          <span>{isEditing ? "Revisar y Guardar" : "Armar y Guardar"}</span>
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
        </button>
      )}

      {/* Mobile Full-Screen Routine Builder Modal (Same as Coach) */}
      <ResponsiveModal
        open={builderModalOpen}
        onClose={() => setBuilderModalOpen(false)}
        title={
          isEditing
            ? `Editar Rutina (${totalDraftExercises} ejerc.)`
            : `Armar Mi Rutina (${totalDraftExercises} ejerc.)`
        }
        subtitle={`${draftDays.length} día(s) · Organiza series, descansos, vigencia y notas técnicas`}
        maxWidthClass="sm:max-w-xl"
        footer={
          <Button
            type="submit"
            form="student-coach-style-builder-modal-form"
            variant="emerald"
            size="lg"
            fullWidth
            disabled={totalDraftExercises === 0}
          >
            {isEditing
              ? `Guardar cambios (${totalDraftExercises} ejercicios)`
              : `Guardar Mi Rutina (${totalDraftExercises} ejercicios)`}
          </Button>
        }
      >
        <form
          id="student-coach-style-builder-modal-form"
          onSubmit={handleSave}
        >
          {renderBuilderFields()}
        </form>
      </ResponsiveModal>

      {/* Main Split Layout (Same as Coach /coach/workouts) */}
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
                    ? "bg-emerald-500 font-semibold text-zinc-950"
                    : "border border-white/10 bg-[#0e0f12] text-zinc-400 hover:border-white/25 hover:text-white"
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          {/* Equipment Filter + Gender Preview Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <label
                htmlFor="student-catalog-equipment-filter"
                className="text-[11px] font-medium text-zinc-400"
              >
                Equipo:
              </label>
              <select
                id="student-catalog-equipment-filter"
                value={equipmentFilter}
                onChange={(e) => setEquipmentFilter(e.target.value)}
                className="h-8 rounded-lg border border-white/10 bg-[#0e0f12] px-2.5 text-xs text-zinc-200 outline-none focus:border-emerald-500/60"
              >
                <option value="Todos">Todos los equipos</option>
                {availableEquipments.map((eq) => (
                  <option key={eq} value={eq}>
                    {eq}
                  </option>
                ))}
              </select>
            </div>

            <div className="inline-flex items-center rounded-lg border border-white/10 bg-[#0e0f12] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setPreviewGender("female")}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  previewGender === "female"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Mujer
              </button>
              <button
                type="button"
                onClick={() => setPreviewGender("male")}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  previewGender === "male"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Hombre
              </button>
            </div>
          </div>

          {loadingCatalog ? (
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Cargando catálogo completo de ejercicios...
            </div>
          ) : (
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>
                Mostrando{" "}
                <strong className="text-white">{filteredCatalog.length}</strong>{" "}
                de{" "}
                <strong className="text-white">
                  {allFilteredCatalog.length}
                </strong>{" "}
                ejercicios
              </span>
              <span className="text-zinc-500">Día {activeDraftDayIdx + 1}</span>
            </div>
          )}

          {/* Exercise Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {filteredCatalog.map((item) => {
              const addedCount = draftExercises.filter(
                (d) =>
                  d.exercise_library_id === item.id ||
                  d.name.toLowerCase() === item.name.toLowerCase()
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
                      {item.primary_muscles &&
                        item.primary_muscles.length > 0 && (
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
                        ? "border-emerald-500/40 bg-emerald-500 font-semibold text-zinc-950 hover:bg-emerald-400"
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
                Cargar más ejercicios (
                {allFilteredCatalog.length - filteredCatalog.length} restantes)
              </button>
            </div>
          )}

          {filteredCatalog.length === 0 && (
            <div className="rounded-xl border border-dashed border-white/[0.08] bg-[#0e0f12]/40 p-8 text-center">
              <p className="text-sm font-bold text-white">
                No encontramos ejercicios con esa búsqueda
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Prueba otro término de gimnasio o cambia el filtro de músculo o
                equipo.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setGroupFilter("Todos");
                  setEquipmentFilter("Todos");
                }}
                className="mt-4 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-bold text-white transition hover:bg-white/[0.12]"
              >
                Ver todo el catálogo
              </button>
            </div>
          )}
        </section>

        {/* RIGHT: Active Routine Builder (Desktop sticky sidebar) */}
        <form
          id="student-routine-builder-desktop"
          onSubmit={handleSave}
          className="hidden h-fit min-w-0 scroll-mt-20 space-y-4 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-4 sm:p-5 lg:sticky lg:top-6 lg:col-span-5 lg:block"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">
              {isEditing ? "Editar Mi Rutina" : "Armar Mi Rutina"}
            </h2>
            <span className="rounded-md bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              {totalDraftExercises} ejerc. · {draftDays.length} día(s)
            </span>
          </div>

          {renderBuilderFields()}

          <Button
            type="submit"
            variant="emerald"
            size="lg"
            fullWidth
            disabled={totalDraftExercises === 0}
          >
            {isEditing
              ? `Guardar cambios (${totalDraftExercises} ejercicios)`
              : `Guardar Mi Rutina (${totalDraftExercises} ejercicios)`}
          </Button>
        </form>
      </div>
    </div>
  );
}
