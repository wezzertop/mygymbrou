"use client";

import React, { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Pencil,
  Plus,
  Search,
  Sparkles,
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
import { Button, ResponsiveModal, UI_INPUT } from "@/components/ui";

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

const PERSONAL_GOALS = [
  "Hipertrofia",
  "Fuerza",
  "Pérdida de grasa",
  "Recomposición corporal",
  "Resistencia / Cardio",
  "Entrenamiento personal",
];

const QUICK_TECHNIQUES = [
  "Dropset última serie",
  "Serie descendente",
  "Superserie",
  "Pausa 2s abajo",
  "Al fallo controlado",
];

interface DraftDay {
  id: string;
  title: string;
  focus_area: string;
  assigned_weekdays: number[];
  exercises: WorkoutExercise[];
}

interface StudentPersonalPlanBuilderModalProps {
  open: boolean;
  onClose: () => void;
  studentId: string;
  gender?: Gender;
  fallbackLibrary: ExerciseLibraryItem[];
  initialPlan?: WorkoutPlan | null;
  onSavePlan: (
    plan: Omit<WorkoutPlan, "id" | "created_at">,
    editingWorkoutId?: string
  ) => void;
}

function createDefaultDays(): DraftDay[] {
  return [
    {
      id: `self-day-${Date.now()}-1`,
      title: "Día 1: Tren Superior",
      focus_area: "General",
      assigned_weekdays: [1, 3, 5],
      exercises: [],
    },
  ];
}

export function StudentPersonalPlanBuilderModal({
  open,
  onClose,
  studentId,
  gender = "female",
  fallbackLibrary,
  initialPlan = null,
  onSavePlan,
}: StudentPersonalPlanBuilderModalProps) {
  const [catalog, setCatalog] = useState<ExerciseLibraryItem[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState<"Todos" | MuscleGroup>("Todos");
  const [visibleCount, setVisibleCount] = useState(24);

  const [title, setTitle] = useState("Mi Rutina Personal");
  const [goal, setGoal] = useState("Hipertrofia");
  const [description, setDescription] = useState("");
  const [level, setLevel] = useState<"principiante" | "intermedio" | "avanzado">(
    "intermedio"
  );
  const [days, setDays] = useState<DraftDay[]>(createDefaultDays);
  const [activeDayIdx, setActiveDayIdx] = useState(0);

  const isEditing = Boolean(initialPlan?.id);

  // Sync form state whenever modal opens or initialPlan changes
  useEffect(() => {
    if (!open) return;
    if (initialPlan) {
      setTitle(initialPlan.title || "Mi Rutina Personal");
      setGoal(initialPlan.goal || "Entrenamiento personal");
      setDescription(initialPlan.description || "");
      setLevel(initialPlan.level || "intermedio");
      const mappedDays: DraftDay[] =
        initialPlan.days && initialPlan.days.length > 0
          ? initialPlan.days.map((d, idx) => ({
              id: d.id || `self-day-edit-${idx + 1}`,
              title: d.title || `Día ${idx + 1}`,
              focus_area: d.focus_area || "General",
              assigned_weekdays:
                Array.isArray(d.assigned_weekdays) && d.assigned_weekdays.length > 0
                  ? [...d.assigned_weekdays]
                  : [1, 3, 5],
              exercises: (d.exercises || []).map((ex) => ({ ...ex })),
            }))
          : createDefaultDays();
      setDays(mappedDays);
      setActiveDayIdx(0);
    } else {
      setTitle("Mi Rutina Personal");
      setGoal("Hipertrofia");
      setDescription("");
      setLevel("intermedio");
      setDays(createDefaultDays());
      setActiveDayIdx(0);
    }
    setSearch("");
    setGroupFilter("Todos");
    setVisibleCount(24);
  }, [open, initialPlan]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoadingCatalog(true);
    loadLiveExerciseCatalog()
      .then((list) => {
        if (active && list.length > 0) setCatalog(list);
      })
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    setVisibleCount(24);
  }, [search, groupFilter]);

  if (!open) return null;

  const baseCatalog = catalog.length > 0 ? catalog : fallbackLibrary;
  const filtered = filterAndRankExercises(baseCatalog, search, groupFilter);
  const visible = filtered.slice(0, visibleCount);
  const activeDay = days[activeDayIdx] || days[0];
  const totalExercises = days.reduce((sum, d) => sum + d.exercises.length, 0);

  const updateActiveDay = (patch: Partial<DraftDay>) => {
    setDays((prev) =>
      prev.map((d, idx) => (idx === activeDayIdx ? { ...d, ...patch } : d))
    );
  };

  const handleAddDay = () => {
    const nextNum = days.length + 1;
    setDays((prev) => [
      ...prev,
      {
        id: `self-day-${Date.now()}-${nextNum}`,
        title: `Día ${nextNum}: Sesión ${nextNum}`,
        focus_area: "General",
        assigned_weekdays: nextNum === 2 ? [2, 4] : [6],
        exercises: [],
      },
    ]);
    setActiveDayIdx(days.length);
  };

  const handleRemoveDay = (idx: number) => {
    if (days.length <= 1) return;
    setDays((prev) => prev.filter((_, i) => i !== idx));
    setActiveDayIdx((prev) => Math.max(0, prev >= idx ? prev - 1 : prev));
  };

  const handleToggleWeekday = (num: number) => {
    const cur = activeDay?.assigned_weekdays || [];
    const next = cur.includes(num)
      ? cur.filter((d) => d !== num)
      : [...cur, num];
    updateActiveDay({ assigned_weekdays: next });
  };

  const handleAddExercise = (item: ExerciseLibraryItem) => {
    const current = activeDay?.exercises || [];
    const nextEx: WorkoutExercise = {
      id: `self-ex-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      workout_day_id: activeDay.id,
      exercise_library_id: item.id,
      sort_order: current.length + 1,
      name: item.name,
      muscle_group: item.muscle_group,
      primary_muscles: item.primary_muscles,
      secondary_muscles: item.secondary_muscles,
      sets: 4,
      reps: "10-12",
      rest_seconds: 90,
      target_weight_or_rpe: "",
      coach_notes: "",
      instructions: item.instructions,
      media_url: item.media_url || item.frames?.female?.[0]?.image_url,
      demo_url: item.frames?.female?.[1]?.image_url || item.media_url,
      media_type: item.media_type,
      frames: item.frames,
      frame_interval_ms: item.frame_interval_ms || 850,
    };
    updateActiveDay({
      exercises: [...current, nextEx],
      focus_area:
        activeDay.focus_area === "General" || !activeDay.focus_area
          ? item.muscle_group
          : activeDay.focus_area,
    });
  };

  const updateExercise = (id: string, patch: Partial<WorkoutExercise>) => {
    updateActiveDay({
      exercises: (activeDay?.exercises || []).map((ex) =>
        ex.id === id ? { ...ex, ...patch } : ex
      ),
    });
  };

  const removeExercise = (id: string) => {
    updateActiveDay({
      exercises: (activeDay?.exercises || []).filter((ex) => ex.id !== id),
    });
  };

  const moveExercise = (idx: number, dir: -1 | 1) => {
    const list = [...(activeDay?.exercises || [])];
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    updateActiveDay({ exercises: list });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nonEmptyDays = days.filter((d) => d.exercises.length > 0);
    if (nonEmptyDays.length === 0) return;

    const ts = Date.now();
    onSavePlan(
      {
        coach_id: studentId,
        student_id: studentId,
        is_template: false,
        title: title.trim() || "Mi Rutina Personal",
        description:
          description.trim() ||
          "Rutina personal armada en MiGymBrou.",
        goal: goal.trim() || "Entrenamiento personal",
        level,
        start_date: initialPlan?.start_date ?? null,
        end_date: initialPlan?.end_date ?? null,
        is_active: true,
        days: nonEmptyDays.map((d, idx) => {
          const dayId = `self-day-${ts}-${idx + 1}`;
          return {
            id: dayId,
            workout_id: initialPlan?.id || "pending",
            day_number: idx + 1,
            title: d.title.trim() || `Día ${idx + 1}`,
            focus_area:
              d.focus_area && d.focus_area !== "General"
                ? d.focus_area
                : d.exercises[0]?.muscle_group || "General",
            assigned_weekdays:
              d.assigned_weekdays.length > 0 ? d.assigned_weekdays : [1, 3, 5],
            estimated_minutes: Math.max(35, d.exercises.length * 10),
            exercises: d.exercises.map((ex, exIdx) => ({
              ...ex,
              workout_day_id: dayId,
              sort_order: exIdx + 1,
            })),
          };
        }),
      },
      initialPlan?.id
    );
    onClose();
  };

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      title={isEditing ? "Editar Mi Rutina" : "Crear Mi Rutina"}
      subtitle={
        isEditing
          ? "Ajusta días, ejercicios, series, descansos y notas de tu rutina personal"
          : "Rutina Personal · Catálogo visual con buscador de gimnasio"
      }
      icon={
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
          {isEditing ? (
            <Pencil className="h-4 w-4" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
        </span>
      }
      maxWidthClass="sm:max-w-5xl"
      footer={
        <Button
          type="submit"
          form="student-personal-plan-form"
          variant="emerald"
          size="lg"
          fullWidth
          disabled={totalExercises === 0}
        >
          {isEditing
            ? `Guardar cambios (${totalExercises} ejercicios)`
            : `Guardar Mi Rutina (${totalExercises} ejercicios)`}
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT: Smart Exercise Search */}
        <div className="space-y-3 lg:col-span-7">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Busca como en el gym (ej. press inclinado, pájaros, copa, predicador, remo t)..."
              className="w-full rounded-xl border border-white/15 bg-[#060607] py-2.5 pl-9 pr-9 text-xs text-white outline-none focus:border-emerald-500/60"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
            {MUSCLE_GROUPS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroupFilter(g)}
                className={`h-8 shrink-0 rounded-lg px-3 text-xs font-medium transition ${
                  groupFilter === g
                    ? "bg-emerald-500 font-semibold text-zinc-950"
                    : "border border-white/10 bg-[#060607] text-zinc-400 hover:text-white"
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          {loadingCatalog && (
            <p className="flex items-center gap-1.5 text-[11px] text-emerald-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Cargando catálogo visual...
            </p>
          )}

          <div className="grid max-h-[420px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
            {visible.map((item) => {
              const countInDay = (activeDay?.exercises || []).filter(
                (e) =>
                  e.exercise_library_id === item.id ||
                  e.name.toLowerCase() === item.name.toLowerCase()
              ).length;
              return (
                <div
                  key={item.id}
                  className={`flex flex-col justify-between gap-2.5 rounded-xl border bg-[#060607] p-3 ${
                    countInDay > 0
                      ? "border-emerald-500/40"
                      : "border-white/[0.08]"
                  }`}
                >
                  <div className="flex gap-2.5">
                    <ExerciseVisualDemo
                      name={item.name}
                      gender={gender}
                      frames={item.frames}
                      mediaUrl={item.media_url}
                      mediaType={item.media_type}
                      primaryMuscles={item.primary_muscles}
                      secondaryMuscles={item.secondary_muscles}
                      instructions={item.instructions}
                      compact
                    />
                    <div className="min-w-0 flex-1">
                      <span className="rounded bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-medium text-emerald-400">
                        {item.muscle_group}
                      </span>
                      <h3 className="mt-1 text-xs font-semibold text-white">
                        {item.name}
                      </h3>
                      <p className="mt-0.5 text-[10px] text-zinc-400">
                        {item.equipment}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddExercise(item)}
                    className={`inline-flex h-8 w-full items-center justify-center gap-1 rounded-lg text-[11px] font-semibold transition ${
                      countInDay > 0
                        ? "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                        : "border border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-emerald-500 hover:text-zinc-950"
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {countInDay > 0
                      ? `En Día ${activeDayIdx + 1} (${countInDay})`
                      : `Agregar al Día ${activeDayIdx + 1}`}
                  </button>
                </div>
              );
            })}
            {filtered.length === 0 && (
              <div className="col-span-full rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-xs text-zinc-400">
                No se encontraron ejercicios con &ldquo;{search}&rdquo;. Prueba con otro término o grupo muscular.
              </div>
            )}
            {filtered.length > visible.length && (
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 24)}
                className="col-span-full rounded-xl border border-white/15 bg-white/[0.04] py-2.5 text-xs font-semibold text-white hover:border-emerald-500/40"
              >
                Ver más ejercicios ({filtered.length - visible.length} restantes)
              </button>
            )}
          </div>
        </div>

        {/* RIGHT: Plan Days & Exercises */}
        <form
          id="student-personal-plan-form"
          onSubmit={handleSubmit}
          className="flex flex-col justify-between space-y-4 sm:rounded-xl sm:border sm:border-white/[0.08] sm:bg-[#060607] sm:p-4 lg:col-span-5"
        >
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                Nombre de tu rutina
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Push Pull Legs Personal"
                className="w-full rounded-xl border border-white/15 bg-[#0e0f12] px-3 py-2 text-xs text-white outline-none focus:border-emerald-500/60"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                  Objetivo
                </label>
                <select
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#0e0f12] px-2.5 py-2 text-xs text-white outline-none focus:border-emerald-500/60"
                >
                  {PERSONAL_GOALS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                  Nivel
                </label>
                <select
                  value={level}
                  onChange={(e) =>
                    setLevel(
                      e.target.value as "principiante" | "intermedio" | "avanzado"
                    )
                  }
                  className="w-full rounded-xl border border-white/15 bg-[#0e0f12] px-2.5 py-2 text-xs text-white outline-none focus:border-emerald-500/60"
                >
                  <option value="principiante">Principiante</option>
                  <option value="intermedio">Intermedio</option>
                  <option value="avanzado">Avanzado</option>
                </select>
              </div>
            </div>

            {/* Days strip */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-zinc-300">
                  Días de tu rutina ({days.length})
                </span>
                <button
                  type="button"
                  onClick={handleAddDay}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/25"
                >
                  <Plus className="h-3 w-3" />
                  Agregar día
                </button>
              </div>
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                {days.map((d, idx) => (
                  <div key={d.id} className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setActiveDayIdx(idx)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                        idx === activeDayIdx
                          ? "bg-emerald-500 text-zinc-950"
                          : "border border-white/10 bg-[#0e0f12] text-zinc-400"
                      }`}
                    >
                      Día {idx + 1} ({d.exercises.length})
                    </button>
                    {days.length > 1 && idx === activeDayIdx && (
                      <button
                        type="button"
                        onClick={() => handleRemoveDay(idx)}
                        aria-label="Eliminar día"
                        className="p-1 text-zinc-500 hover:text-rose-400"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <input
                type="text"
                value={activeDay?.title || ""}
                onChange={(e) => updateActiveDay({ title: e.target.value })}
                placeholder="Ej. Día 1: Pecho y Tríceps"
                className="w-full rounded-lg border border-white/10 bg-[#0e0f12] px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-500/60"
              />
              <div className="grid grid-cols-7 gap-1">
                {WEEKDAYS.map((wd) => {
                  const active = (activeDay?.assigned_weekdays || []).includes(
                    wd.num
                  );
                  return (
                    <button
                      key={wd.num}
                      type="button"
                      onClick={() => handleToggleWeekday(wd.num)}
                      className={`rounded-lg py-1.5 text-[10px] font-bold transition ${
                        active
                          ? "bg-emerald-500 text-zinc-950"
                          : "border border-white/10 bg-[#0e0f12] text-zinc-400 hover:text-white"
                      }`}
                    >
                      {wd.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Exercises in active day */}
            <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
              {(activeDay?.exercises || []).map((ex, idx) => (
                <div
                  key={ex.id}
                  className="space-y-2 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-bold text-white">
                      {idx + 1}. {ex.name}
                    </p>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveExercise(idx, -1)}
                        aria-label="Subir ejercicio"
                        className="flex h-6 w-6 items-center justify-center rounded text-zinc-500 hover:bg-white/[0.06] hover:text-white disabled:opacity-30"
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === (activeDay?.exercises.length || 1) - 1}
                        onClick={() => moveExercise(idx, 1)}
                        aria-label="Bajar ejercicio"
                        className="flex h-6 w-6 items-center justify-center rounded text-zinc-500 hover:bg-white/[0.06] hover:text-white disabled:opacity-30"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeExercise(ex.id)}
                        aria-label="Quitar ejercicio"
                        className="flex h-6 w-6 items-center justify-center rounded text-zinc-500 hover:bg-rose-500/10 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    <div>
                      <label className="block text-[9px] text-zinc-500">
                        Series
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={ex.sets}
                        onChange={(e) =>
                          updateExercise(ex.id, {
                            sets: Math.max(1, Number(e.target.value) || 3),
                          })
                        }
                        className="w-full rounded-md border border-white/10 bg-[#060607] px-2 py-1 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] text-zinc-500">
                        Reps / Tiempo
                      </label>
                      <input
                        type="text"
                        value={ex.reps}
                        onChange={(e) =>
                          updateExercise(ex.id, { reps: e.target.value })
                        }
                        placeholder="10-12"
                        className="w-full rounded-md border border-white/10 bg-[#060607] px-2 py-1 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] text-zinc-500">
                        Desc. (s)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={300}
                        value={ex.rest_seconds}
                        onChange={(e) => {
                          const parsed = Number(e.target.value);
                          updateExercise(ex.id, {
                            rest_seconds: Number.isFinite(parsed)
                              ? Math.max(0, parsed)
                              : 0,
                          });
                        }}
                        className="w-full rounded-md border border-white/10 bg-[#060607] px-2 py-1 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] text-zinc-500">
                        Peso / RPE
                      </label>
                      <input
                        type="text"
                        value={ex.target_weight_or_rpe || ""}
                        onChange={(e) =>
                          updateExercise(ex.id, {
                            target_weight_or_rpe: e.target.value,
                          })
                        }
                        placeholder="Ej. RPE 8"
                        className="w-full rounded-md border border-white/10 bg-[#060607] px-2 py-1 text-xs text-white placeholder:text-zinc-600"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <input
                      type="text"
                      value={ex.coach_notes || ""}
                      onChange={(e) =>
                        updateExercise(ex.id, { coach_notes: e.target.value })
                      }
                      placeholder="Nota técnica personal (ej. dropset, tempo 3-1-1...)"
                      className="w-full rounded-md border border-white/10 bg-[#060607] px-2 py-1 text-[11px] text-zinc-200 placeholder:text-zinc-500"
                    />
                    <div className="no-scrollbar flex gap-1 overflow-x-auto pb-0.5">
                      {QUICK_TECHNIQUES.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() =>
                            updateExercise(ex.id, {
                              coach_notes: ex.coach_notes
                                ? `${ex.coach_notes} · ${t}`
                                : t,
                            })
                          }
                          className="shrink-0 rounded border border-white/10 bg-[#060607] px-1.5 py-0.5 text-[9px] text-zinc-400 hover:border-emerald-500/40 hover:text-emerald-300"
                        >
                          + {t}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
              {(activeDay?.exercises || []).length === 0 && (
                <div className="rounded-xl border border-dashed border-white/10 px-3 py-6 text-center text-xs text-zinc-500">
                  Agrega ejercicios del catálogo al Día {activeDayIdx + 1}.
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                Indicaciones generales / Calentamiento / Cardio (opcional)
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ej. Calentar 8 min, cardio 15 min al finalizar..."
                className={UI_INPUT.textarea}
              />
            </div>
          </div>
        </form>
      </div>
    </ResponsiveModal>
  );
}
