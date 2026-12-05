"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Award,
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Dumbbell,
  FileDown,
  Flame,
  Gauge,
  Link2,
  Loader2,
  Lock,
  MessageCircle,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Share2,
  Sparkles,
  Target,
  Timer,
  Trash2,
  Trophy,
  UserCheck,
  Users,
  X,
  Zap,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { NonIntrusiveAdBanner } from "@/components/NonIntrusiveAdBanner";
import { ExerciseVisualDemo } from "@/components/ExerciseVisualDemo";
import { StudentRoutineBuilderView } from "@/components/StudentRoutineBuilderView";
import { loadLiveExerciseCatalog } from "@/lib/live-exercise-catalog";
import { subscribeStudentRoutineBuilder } from "@/lib/status-events";
import { ExerciseLibraryItem, WorkoutPlan } from "@/types/database";
import {
  buildFriendlyShareSummary,
  buildPublicRoutineUrl,
  buildWhatsAppShareUrl,
  exportStudentPdf,
} from "@/lib/pdf-export";
import { Button, IconButton, useHideCoachFab } from "@/components/ui";
import { getTimeZoneIsoDate } from "@/lib/date-utils";

const WEEKDAY_LABELS: Record<number, string> = {
  1: "Lun",
  2: "Mar",
  3: "Mié",
  4: "Jue",
  5: "Vie",
  6: "Sáb",
  0: "Dom",
};

const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

const LEVEL_LABELS: Record<WorkoutPlan["level"], string> = {
  principiante: "Principiante",
  intermedio: "Intermedio",
  avanzado: "Avanzado",
};

function formatCompactEsDate(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  const currentYear = new Date().getFullYear();
  return d.toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    ...(d.getFullYear() !== currentYear ? { year: "2-digit" } : {}),
  });
}

function formatCompactValidity(
  startDate?: string | null,
  endDate?: string | null
): string {
  const start = formatCompactEsDate(startDate);
  const end = formatCompactEsDate(endDate);
  if (start && end) return `${start} – ${end}`;
  if (start) return `Desde ${start}`;
  if (end) return `Hasta ${end}`;
  return "Sin fecha límite";
}

function formatWeekdays(weekdays?: number[]): string[] {
  if (!Array.isArray(weekdays) || weekdays.length === 0) return [];
  const unique = Array.from(new Set(weekdays));
  return unique
    .sort((a, b) => WEEKDAY_ORDER.indexOf(a) - WEEKDAY_ORDER.indexOf(b))
    .map((n) => WEEKDAY_LABELS[n])
    .filter(Boolean);
}

function StudentWorkoutsContent() {
  const searchParams = useSearchParams();
  const dayParamRaw = searchParams.get("day");
  const hasExplicitDayParam = dayParamRaw !== null && !Number.isNaN(Number(dayParamRaw));
  const initialDay = hasExplicitDayParam ? Number(dayParamRaw) : 0;
  const sourceParam = searchParams.get("source");
  const workoutIdParam = searchParams.get("workoutId");
  const shouldOpenCreate = searchParams.get("create") === "1";

  const {
    coachProfile,
    studentProfile,
    students,
    directoryCoaches,
    subscriptionPlans,
    workouts,
    nutritionPlans,
    assessments,
    appointments,
    exerciseLibrary,
    workoutLogs,
    completedExercises,
    completedSetsByExercise,
    exerciseLoads,
    toggleExerciseComplete,
    toggleExerciseSet,
    setExerciseLoad,
    logWorkoutCompleted,
    addWorkoutPlan,
    updateWorkoutPlan,
    deleteWorkoutPlan,
  } = useApp();

  const [exportingPdf, setExportingPdf] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [planBuilderOpen, setPlanBuilderOpen] = useState(false);
  const [editingPersonalPlan, setEditingPersonalPlan] =
    useState<WorkoutPlan | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [mobileActionsOpen, setMobileActionsOpen] = useState(false);
  useHideCoachFab(mobileActionsOpen);
  const [notesExpanded, setNotesExpanded] = useState(false);
  const [liveCatalog, setLiveCatalog] = useState<ExerciseLibraryItem[]>([]);

  // Open personal routine builder from FAB event or ?create=1
  useEffect(() => {
    if (shouldOpenCreate) {
      setEditingPersonalPlan(null);
      setPlanBuilderOpen(true);
    }
  }, [shouldOpenCreate]);

  useEffect(() => {
    return subscribeStudentRoutineBuilder(() => {
      setEditingPersonalPlan(null);
      setPlanBuilderOpen(true);
    });
  }, []);

  useEffect(() => {
    let active = true;
    loadLiveExerciseCatalog().then((list) => {
      if (active && list.length > 0) setLiveCatalog(list);
    });
    return () => {
      active = false;
    };
  }, []);

  const mergedLibrary = useMemo(
    () =>
      liveCatalog.length > 0
        ? [...exerciseLibrary, ...liveCatalog]
        : exerciseLibrary,
    [exerciseLibrary, liveCatalog]
  );

  // Active coach relations for this student
  const studentRelations = useMemo(
    () =>
      students.filter(
        (s) =>
          s.student_id === studentProfile.id &&
          s.invite_status !== "finalizado" &&
          s.invite_status !== "inactive"
      ),
    [students, studentProfile.id]
  );

  const relation = useMemo(
    () =>
      studentRelations.find((s) => s.invite_status === "active") ||
      studentRelations[0],
    [studentRelations]
  );

  const hasLinkedCoach = studentRelations.length > 0;
  const activePlan = subscriptionPlans.find((p) => p.id === relation?.plan_id);
  const coachWorkoutsLockedByPlan = Boolean(
    activePlan && !activePlan.includes_workouts
  );

  // Separate coach-assigned routines from student's own personal routines
  const coachAssignedWorkouts = useMemo(
    () =>
      workouts
        .filter(
          (w) =>
            w.student_id === studentProfile.id &&
            !w.is_template &&
            w.coach_id !== studentProfile.id &&
            w.days &&
            w.days.length > 0
        )
        .sort((a, b) => {
          if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
          return (b.created_at || "").localeCompare(a.created_at || "");
        }),
    [workouts, studentProfile.id]
  );

  const personalWorkouts = useMemo(
    () =>
      workouts
        .filter(
          (w) =>
            w.student_id === studentProfile.id &&
            !w.is_template &&
            w.coach_id === studentProfile.id &&
            w.days &&
            w.days.length > 0
        )
        .sort((a, b) => {
          if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
          return (b.created_at || "").localeCompare(a.created_at || "");
        }),
    [workouts, studentProfile.id]
  );

  const resolveCoachOrigin = (coachId: string) => {
    const relMatch = students.find(
      (s) => s.coach_id === coachId && s.student_id === studentProfile.id
    );
    const dirMatch = directoryCoaches.find((c) => c.id === coachId);
    const profileMatch = coachProfile.id === coachId ? coachProfile : undefined;

    const name =
      relMatch?.coach_name ||
      profileMatch?.full_name ||
      dirMatch?.full_name ||
      "Tu Coach";
    const brand =
      relMatch?.coach_brand ||
      profileMatch?.brand_name ||
      dirMatch?.brand_name ||
      undefined;
    return { name, brand };
  };

  // Source switcher state (respects ?source=coach|personal, else auto-focuses)
  const userToggledSourceRef = useRef(
    sourceParam === "coach" || sourceParam === "personal"
  );
  const [planSource, setPlanSource] = useState<"coach" | "personal">(() => {
    if (sourceParam === "personal") return "personal";
    if (sourceParam === "coach") return "coach";
    if (coachAssignedWorkouts.length > 0) return "coach";
    if (!hasLinkedCoach) return "personal";
    return personalWorkouts.length > 0 ? "personal" : "coach";
  });

  useEffect(() => {
    if (userToggledSourceRef.current) return;
    if (coachAssignedWorkouts.length > 0) {
      setPlanSource("coach");
    } else if (!hasLinkedCoach) {
      setPlanSource("personal");
    } else if (personalWorkouts.length > 0) {
      setPlanSource("personal");
    } else {
      setPlanSource("coach");
    }
  }, [
    coachAssignedWorkouts.length,
    personalWorkouts.length,
    hasLinkedCoach,
  ]);

  const [selectedCoachWorkoutId, setSelectedCoachWorkoutId] = useState<string>(
    sourceParam !== "personal" && workoutIdParam ? workoutIdParam : ""
  );
  const [selectedPersonalWorkoutId, setSelectedPersonalWorkoutId] =
    useState<string>(
      sourceParam === "personal" && workoutIdParam ? workoutIdParam : ""
    );

  const activeCoachWorkout =
    coachAssignedWorkouts.find((w) => w.id === selectedCoachWorkoutId) ||
    coachAssignedWorkouts[0] ||
    null;

  const activePersonalWorkout =
    personalWorkouts.find((w) => w.id === selectedPersonalWorkoutId) ||
    personalWorkouts[0] ||
    null;

  const activeWorkout =
    planSource === "coach" ? activeCoachWorkout : activePersonalWorkout;

  const [selectedDayIdx, setSelectedDayIdx] = useState(
    isNaN(initialDay) ? 0 : initialDay
  );
  const [openInstructions, setOpenInstructions] = useState<
    Record<string, boolean>
  >({});
  const [savingSession, setSavingSession] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [completedToastMsg, setCompletedToastMsg] = useState<string | null>(null);
  const autoSelectedWorkoutRef = useRef<string | null>(null);

  // Auto-select today's assigned day when switching routines (unless ?day= was explicitly passed)
  useEffect(() => {
    setNotesExpanded(false);
    setSessionError(null);
    if (!activeWorkout) {
      setSelectedDayIdx(0);
      return;
    }
    if (autoSelectedWorkoutRef.current !== activeWorkout.id) {
      autoSelectedWorkoutRef.current = activeWorkout.id;
      if (hasExplicitDayParam && initialDay < activeWorkout.days.length) {
        setSelectedDayIdx(initialDay);
      } else {
        const todayWeekday = new Date().getDay();
        const todayIdx = activeWorkout.days.findIndex((d) =>
          d.assigned_weekdays?.includes(todayWeekday)
        );
        setSelectedDayIdx(todayIdx >= 0 ? todayIdx : 0);
      }
      return;
    }
    if (selectedDayIdx >= activeWorkout.days.length) {
      setSelectedDayIdx(0);
    }
  }, [activeWorkout?.id, hasExplicitDayParam, initialDay, selectedDayIdx]);

  const todayIso = getTimeZoneIsoDate(new Date(), "America/Mexico_City");

  const toggleSetPill = (
    exId: string,
    setNum: number,
    totalSets: number,
    exName: string,
    dayId: string
  ) => {
    toggleExerciseSet(exId, setNum, totalSets, {
      workoutDayId: dayId,
      exerciseName: exName,
      dateIso: todayIso,
    });
  };

  // Integrated Rest Timer
  const [selectedPreset, setSelectedPreset] = useState(90);
  const [secondsLeft, setSecondsLeft] = useState(90);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    if (secondsLeft <= 0) {
      setTimerRunning(false);
      return;
    }
    const id = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, secondsLeft]);

  const startRest = (sec: number) => {
    const safeSec = Math.max(0, sec);
    setSelectedPreset(safeSec);
    setSecondsLeft(safeSec);
    setTimerRunning(safeSec > 0);
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const handleSwitchSource = (next: "coach" | "personal") => {
    userToggledSourceRef.current = true;
    setPlanSource(next);
    setSelectedDayIdx(0);
    setConfirmDeleteId(null);
    setMobileActionsOpen(false);
  };

  const openCreatePersonalModal = () => {
    setMobileActionsOpen(false);
    setEditingPersonalPlan(null);
    setPlanBuilderOpen(true);
  };

  const openEditPersonalModal = (plan: WorkoutPlan) => {
    setMobileActionsOpen(false);
    setEditingPersonalPlan(plan);
    setPlanBuilderOpen(true);
  };

  const handleSavePersonalPlan = (
    plan: Omit<WorkoutPlan, "id" | "created_at">,
    editingWorkoutId?: string
  ) => {
    userToggledSourceRef.current = true;
    if (editingWorkoutId) {
      updateWorkoutPlan(editingWorkoutId, plan);
      setSelectedPersonalWorkoutId(editingWorkoutId);
    } else {
      const created = addWorkoutPlan(plan);
      setSelectedPersonalWorkoutId(created.id);
    }
    setPlanSource("personal");
    setSelectedDayIdx(0);
  };

  const handleDeletePersonalPlan = (workoutId: string) => {
    deleteWorkoutPlan(workoutId);
    setConfirmDeleteId(null);
    setMobileActionsOpen(false);
    setSelectedPersonalWorkoutId("");
    setSelectedDayIdx(0);
  };

  const buildStudentPdfPayload = (workout: WorkoutPlan) => {
    const fallbackRelation = relation || {
      id: studentProfile.id,
      coach_id: coachProfile.id,
      student_id: studentProfile.id,
      plan_id: null,
      gender: studentProfile.gender,
      invited_name: studentProfile.full_name,
      invited_email: studentProfile.email,
      invited_phone: studentProfile.phone,
      invite_token: "",
      invite_status: "active" as const,
      subscription_status: "active" as const,
      subscription_plan_name: activePlan?.name || "Plan Activo",
      subscription_price: activePlan?.price || 0,
      subscription_started_at: new Date().toISOString().slice(0, 10),
      expires_at: new Date().toISOString().slice(0, 10),
      next_billing_date: new Date().toISOString().slice(0, 10),
      fitness_goal: studentProfile.fitness_goal,
      created_at: studentProfile.created_at,
    };
    const activeDiet = nutritionPlans.find(
      (n) => n.student_id === studentProfile.id && n.is_active
    );
    const myAssessments = assessments.filter(
      (a) => a.student_id === studentProfile.id
    );
    const myAppointments = appointments.filter(
      (a) => a.student_id === studentProfile.id
    );
    return {
      section: "workout" as const,
      coach: coachProfile,
      student: fallbackRelation,
      workout,
      diet: activeDiet,
      assessments: myAssessments,
      appointments: myAppointments,
      exerciseLibrary: mergedLibrary,
    };
  };

  const handleDownloadWorkoutPdf = async (workout: WorkoutPlan) => {
    setMobileActionsOpen(false);
    setExportingPdf(true);
    try {
      await exportStudentPdf(buildStudentPdfPayload(workout));
    } finally {
      setExportingPdf(false);
    }
  };

  const handleShareWorkoutWhatsApp = (workout: WorkoutPlan) => {
    setMobileActionsOpen(false);
    const payload = buildStudentPdfPayload(workout);
    const summary = buildFriendlyShareSummary(payload);
    window.open(
      buildWhatsAppShareUrl(summary),
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleCopyPublicLink = (workout: WorkoutPlan) => {
    navigator.clipboard?.writeText(buildPublicRoutineUrl(workout.id));
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const currentDay = activeWorkout
    ? activeWorkout.days[selectedDayIdx] || activeWorkout.days[0]
    : null;

  const completedCount = currentDay
    ? currentDay.exercises.filter((e) => completedExercises[e.id]).length
    : 0;
  const progressPct = currentDay
    ? Math.round(
        (completedCount / Math.max(currentDay.exercises.length, 1)) * 100
      )
    : 0;

  const alreadyLoggedToday = currentDay
    ? workoutLogs.some(
        (l) =>
          l.student_id === studentProfile.id &&
          l.workout_day_id === currentDay.id &&
          l.completed_date === todayIso
      )
    : false;

  const totalSetsCompletedInDay = currentDay
    ? currentDay.exercises.reduce(
        (sum, ex) => sum + (completedSetsByExercise[ex.id]?.length || 0),
        0
      )
    : 0;

  const handleFinishSession = async () => {
    if (!currentDay || !activeWorkout || savingSession) return;
    setSavingSession(true);
    setSessionError(null);
    try {
      const result = await logWorkoutCompleted({
        student_id: studentProfile.id,
        workout_id: activeWorkout.id,
        workout_title: activeWorkout.title,
        workout_day_id: currentDay.id,
        workout_day_title: currentDay.title,
        completed_date: todayIso,
        exercises_completed:
          completedCount > 0 ? completedCount : currentDay.exercises.length,
        total_exercises: currentDay.exercises.length,
        completed_sets_total: totalSetsCompletedInDay,
      });

      if (!result.ok) {
        setSessionError(
          result.error ||
            "No se pudo guardar tu rutina en la nube. Intenta de nuevo."
        );
        return;
      }

      setCompletedToastMsg(
        result.coachNotified
          ? "¡Rutina concluida! Guardada en tu calendario, historial de avances y notificada a tu Coach."
          : "¡Rutina concluida! Guardada en tu calendario e historial de avances."
      );
      setTimeout(() => setCompletedToastMsg(null), 5000);
    } finally {
      setSavingSession(false);
    }
  };

  const isPersonalActive =
    Boolean(activeWorkout) && activeWorkout?.coach_id === studentProfile.id;
  const activeCoachOrigin =
    activeWorkout && !isPersonalActive
      ? resolveCoachOrigin(activeWorkout.coach_id)
      : null;

  const descriptionText = activeWorkout?.description?.trim() || "";
  const isLongDescription =
    descriptionText.length > 105 || descriptionText.includes("\n");

  if (planBuilderOpen) {
    return (
      <StudentRoutineBuilderView
        studentId={studentProfile.id}
        gender={studentProfile.gender || "female"}
        fallbackLibrary={mergedLibrary}
        initialPlan={editingPersonalPlan}
        onCancel={() => {
          setPlanBuilderOpen(false);
          setEditingPersonalPlan(null);
        }}
        onSavePlan={(plan, editingWorkoutId) => {
          handleSavePersonalPlan(plan, editingWorkoutId);
          setPlanBuilderOpen(false);
          setEditingPersonalPlan(null);
        }}
      />
    );
  }

  return (
    <div className="space-y-4 pb-28">
      {/* 1. Clean Top Header & Routine Source Switcher */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg font-bold tracking-tight text-white sm:text-2xl">
              Rutinas
            </h1>
            <p className="hidden text-xs text-zinc-400 sm:block">
              {hasLinkedCoach
                ? "Alterna entre las rutinas de tu coach y tus rutinas propias."
                : "Entrena con tus rutinas personales o vincula un coach cuando quieras."}
            </p>
          </div>

          {/* Desktop-only quick create / find coach actions (on mobile lives inside FAB +) */}
          <div className="hidden items-center gap-2 sm:flex">
            <Button
              variant="emerald"
              size="sm"
              onClick={openCreatePersonalModal}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Crear rutina</span>
            </Button>
            {!hasLinkedCoach && (
              <Link
                href="/student/coaches"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3 text-xs font-medium text-zinc-200 transition hover:border-white/30 hover:text-white"
              >
                <Users className="h-3.5 w-3.5 text-emerald-400" />
                <span>Buscar Coach</span>
              </Link>
            )}
          </div>
        </div>

        {/* Clean Segmented Switcher */}
        <div
          role="tablist"
          aria-label="Origen de rutina"
          className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-[#0e0f12] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={planSource === "coach"}
            onClick={() => handleSwitchSource("coach")}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition ${
              planSource === "coach"
                ? "bg-emerald-500 text-zinc-950 shadow-sm"
                : "text-zinc-400 hover:bg-white/[0.04] hover:text-white"
            }`}
          >
            <UserCheck className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Del Coach</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                planSource === "coach"
                  ? "bg-zinc-950/20 text-zinc-950"
                  : "bg-white/10 text-zinc-300"
              }`}
            >
              {coachAssignedWorkouts.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={planSource === "personal"}
            onClick={() => handleSwitchSource("personal")}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition ${
              planSource === "personal"
                ? "bg-emerald-500 text-zinc-950 shadow-sm"
                : "text-zinc-400 hover:bg-white/[0.04] hover:text-white"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Mis Rutinas</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                planSource === "personal"
                  ? "bg-zinc-950/20 text-zinc-950"
                  : "bg-white/10 text-zinc-300"
              }`}
            >
              {personalWorkouts.length}
            </span>
          </button>
        </div>

        {/* Clean, minimal carousel for multiple Coach routines */}
        {planSource === "coach" && coachAssignedWorkouts.length > 1 && (
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
            {coachAssignedWorkouts.map((w) => {
              const selected = activeCoachWorkout?.id === w.id;
              const origin = resolveCoachOrigin(w.coach_id);
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    setSelectedCoachWorkoutId(w.id);
                    setSelectedDayIdx(0);
                  }}
                  className={`flex min-w-[185px] max-w-[230px] shrink-0 flex-col gap-0.5 rounded-xl border px-3 py-2 text-left transition ${
                    selected
                      ? "border-emerald-500/60 bg-emerald-500/10"
                      : "border-white/[0.08] bg-[#0e0f12] hover:border-white/20"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[10px] font-semibold text-emerald-400">
                      {origin.brand || origin.name}
                    </span>
                    {w.is_active && (
                      <span
                        title="Rutina activa"
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400"
                      />
                    )}
                  </div>
                  <p className="truncate text-xs font-bold text-white">
                    {w.title}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {/* Clean, minimal carousel for multiple Personal routines */}
        {planSource === "personal" && personalWorkouts.length > 1 && (
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
            {personalWorkouts.map((w) => {
              const selected = activePersonalWorkout?.id === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    setSelectedPersonalWorkoutId(w.id);
                    setSelectedDayIdx(0);
                    setConfirmDeleteId(null);
                  }}
                  className={`flex min-w-[175px] max-w-[220px] shrink-0 flex-col gap-0.5 rounded-xl border px-3 py-2 text-left transition ${
                    selected
                      ? "border-emerald-500/60 bg-emerald-500/10"
                      : "border-white/[0.08] bg-[#0e0f12] hover:border-white/20"
                  }`}
                >
                  <span className="text-[10px] font-semibold text-zinc-400">
                    {w.days.length} {w.days.length === 1 ? "día" : "días"}
                  </span>
                  <p className="truncate text-xs font-bold text-white">
                    {w.title}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Smart Access Control: only locks Coach routines tab if coach plan excludes workouts */}
      {planSource === "coach" && coachWorkoutsLockedByPlan && activePlan ? (
        <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-6 text-center shadow-2xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
            <Lock className="h-6 w-6" />
          </div>
          <span className="mt-3 inline-block rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-bold text-amber-300">
            Plan actual: {activePlan.name} (Solo Nutrición)
          </span>
          <h2 className="mt-2.5 text-lg font-extrabold text-white">
            Desbloquea Rutinas de tu Coach
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-zinc-400">
            Mientras actualizas tu plan, puedes crear y entrenar tus propias
            rutinas en <strong className="text-white">Mis Rutinas</strong>.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link
              href="/student/subscription"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-emerald-500 px-4 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400"
            >
              Ver Planes
            </Link>
            <Button
              variant="secondary"
              size="md"
              onClick={() => handleSwitchSource("personal")}
            >
              Ir a Mis Rutinas
            </Button>
          </div>
        </div>
      ) : !activeWorkout || !currentDay ? (
        /* Clear Empty States per tab */
        planSource === "coach" ? (
          <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-6 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              {hasLinkedCoach ? (
                <UserCheck className="h-5 w-5" />
              ) : (
                <Users className="h-5 w-5" />
              )}
            </div>
            <h2 className="mt-3 text-base font-bold text-white">
              {hasLinkedCoach
                ? "Tu coach aún no ha asignado una rutina"
                : "Aún no tienes un coach vinculado"}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-zinc-400">
              {hasLinkedCoach
                ? "Cuando tu entrenador publique tu rutina aparecerá aquí con todas sus indicaciones. Mientras tanto puedes armar tu propia rutina."
                : "Entrena a tu ritmo creando tu propia rutina o vincula un coach del directorio cuando lo desees."}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button
                variant="emerald"
                size="md"
                onClick={openCreatePersonalModal}
              >
                <Plus className="h-4 w-4" />
                Crear mi rutina
              </Button>
              {hasLinkedCoach ? (
                <Link
                  href="/student/notifications"
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-4 text-xs font-semibold text-white transition hover:border-white/30"
                >
                  <Bell className="h-3.5 w-3.5 text-emerald-400" />
                  Notificaciones
                </Link>
              ) : (
                <Link
                  href="/student/coaches"
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-4 text-xs font-semibold text-white transition hover:border-white/30"
                >
                  Explorar Coaches
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] p-6 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Dumbbell className="h-5 w-5" />
            </div>
            <h2 className="mt-3 text-base font-bold text-white">
              Crea tu propia rutina personalizada
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-zinc-400">
              Elige ejercicios del catálogo visual, define tus días, series,
              descansos y notas. Se guardan aparte de las rutinas de tu coach.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button
                variant="emerald"
                size="md"
                onClick={openCreatePersonalModal}
              >
                <Plus className="h-4 w-4" />
                Crear mi rutina ahora
              </Button>
              {coachAssignedWorkouts.length > 0 && (
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => handleSwitchSource("coach")}
                >
                  Ver Rutina del Coach
                </Button>
              )}
            </div>
          </div>
        )
      ) : (
        /* Active Routine View */
        <>
          {/* 2. Compact Routine Summary Card (No 4-box clutter, clean single menu on mobile) */}
          <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0e0f12] p-3.5 sm:p-4">
            <div className="flex items-start justify-between gap-2.5">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                      isPersonalActive ? "text-cyan-300" : "text-emerald-400"
                    }`}
                  >
                    {isPersonalActive ? (
                      <>
                        <Sparkles className="h-3 w-3 shrink-0" />
                        Rutina propia
                      </>
                    ) : (
                      <>
                        <Award className="h-3 w-3 shrink-0" />
                        <span className="truncate">
                          {activeCoachOrigin?.name}
                          {activeCoachOrigin?.brand
                            ? ` · ${activeCoachOrigin.brand}`
                            : ""}
                        </span>
                      </>
                    )}
                  </span>
                </div>

                <h2 className="text-base font-extrabold leading-snug tracking-tight text-white sm:text-xl">
                  {activeWorkout.title}
                </h2>
              </div>

              {/* Mobile: Single compact Share / Options button */}
              <div className="flex shrink-0 items-center gap-1.5 sm:hidden">
                <button
                  type="button"
                  onClick={() => setMobileActionsOpen(true)}
                  aria-label="Compartir y opciones de rutina"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] px-2.5 text-xs font-semibold text-zinc-200 transition hover:border-emerald-500/40 hover:text-white active:scale-95"
                >
                  <Share2 className="h-3.5 w-3.5 text-emerald-400" />
                  <MoreHorizontal className="h-3.5 w-3.5 text-zinc-400" />
                </button>
              </div>

              {/* Desktop: Comfortable standardized action buttons */}
              <div className="hidden shrink-0 flex-wrap items-center gap-2 sm:flex">
                {isPersonalActive && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openEditPersonalModal(activeWorkout)}
                  >
                    <Pencil className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Editar</span>
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  disabled={exportingPdf}
                  onClick={() => handleDownloadWorkoutPdf(activeWorkout)}
                >
                  <FileDown className="h-3.5 w-3.5" />
                  <span>{exportingPdf ? "PDF..." : "PDF"}</span>
                </Button>
                <Button
                  variant="emerald"
                  size="sm"
                  onClick={() => handleShareWorkoutWhatsApp(activeWorkout)}
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>WhatsApp</span>
                </Button>
                <IconButton
                  label={
                    copiedLink ? "¡Enlace copiado!" : "Copiar enlace público"
                  }
                  variant="secondary"
                  size="icon"
                  onClick={() => handleCopyPublicLink(activeWorkout)}
                >
                  <Link2 className="h-4 w-4 text-emerald-400" />
                </IconButton>
                {isPersonalActive && (
                  <IconButton
                    label="Eliminar rutina personal"
                    variant="danger"
                    size="icon"
                    onClick={() =>
                      setConfirmDeleteId((prev) =>
                        prev === activeWorkout.id ? null : activeWorkout.id
                      )
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </IconButton>
                )}
              </div>
            </div>

            {/* Inline delete confirmation for personal routine */}
            {isPersonalActive && confirmDeleteId === activeWorkout.id && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                <span>
                  ¿Eliminar{" "}
                  <strong className="text-white">{activeWorkout.title}</strong>?
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setConfirmDeleteId(null)}
                  >
                    Cancelar
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => handleDeletePersonalPlan(activeWorkout.id)}
                  >
                    Eliminar
                  </Button>
                </div>
              </div>
            )}

            {/* Compact 1-2 line Metadata Summary Bar (no ugly truncations, no 4-box grid) */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-white/[0.06] pt-2.5 text-[11px] font-medium text-zinc-300">
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <Target className="h-3 w-3 shrink-0 text-emerald-400" />
                {activeWorkout.goal || "Entrenamiento"}
              </span>
              <span className="text-zinc-600" aria-hidden="true">
                ·
              </span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <Flame className="h-3 w-3 shrink-0 text-amber-400" />
                {LEVEL_LABELS[activeWorkout.level] || "Intermedio"}
              </span>
              <span className="text-zinc-600" aria-hidden="true">
                ·
              </span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <CalendarDays className="h-3 w-3 shrink-0 text-cyan-400" />
                {formatCompactValidity(
                  activeWorkout.start_date,
                  activeWorkout.end_date
                )}
              </span>
              <span className="text-zinc-600" aria-hidden="true">
                ·
              </span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <Clock className="h-3 w-3 shrink-0 text-emerald-400" />
                ~{currentDay.estimated_minutes || 55} min ({currentDay.exercises.length}{" "}
                ej.)
              </span>
            </div>

            {/* Compact, Expandable General Coach Instructions */}
            {descriptionText && (
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                    <ClipboardList className="h-3 w-3 shrink-0" />
                    {isPersonalActive
                      ? "Indicaciones de tu rutina"
                      : "Indicaciones del Coach"}
                  </span>
                  {isLongDescription && (
                    <button
                      type="button"
                      onClick={() => setNotesExpanded((v) => !v)}
                      className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 sm:hidden"
                    >
                      {notesExpanded ? "Ocultar" : "Ver más"}
                      {notesExpanded ? (
                        <ChevronUp className="h-3 w-3" />
                      ) : (
                        <ChevronDown className="h-3 w-3" />
                      )}
                    </button>
                  )}
                </div>
                <p
                  className={`mt-1 whitespace-pre-line text-xs leading-relaxed text-zinc-200 ${
                    !notesExpanded && isLongDescription
                      ? "line-clamp-2 sm:line-clamp-none"
                      : ""
                  }`}
                >
                  {descriptionText}
                </p>
              </div>
            )}
          </div>

          {/* Day Selector */}
          <div className="no-scrollbar flex max-w-full gap-2 overflow-x-auto pb-0.5">
            {activeWorkout.days.map((day, idx) => {
              const dayWeekdays = formatWeekdays(day.assigned_weekdays);
              const isTodayScheduled = day.assigned_weekdays?.includes(
                new Date().getDay()
              );
              const isDayDoneToday = workoutLogs.some(
                (l) =>
                  l.student_id === studentProfile.id &&
                  l.workout_day_id === day.id &&
                  l.completed_date === todayIso
              );
              return (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => setSelectedDayIdx(idx)}
                  className={`shrink-0 rounded-xl px-3.5 py-2 text-left transition ${
                    idx === selectedDayIdx
                      ? "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                      : "border border-white/[0.08] bg-[#0e0f12] text-zinc-300 hover:border-white/20"
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-xs font-bold">
                    <span>
                      Día {day.day_number} · {day.focus_area || "Entreno"}
                    </span>
                    {isDayDoneToday && (
                      <CheckCircle2
                        className={`h-3.5 w-3.5 shrink-0 ${
                          idx === selectedDayIdx
                            ? "text-zinc-950"
                            : "text-emerald-400"
                        }`}
                      />
                    )}
                    {isTodayScheduled && !isDayDoneToday && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${
                          idx === selectedDayIdx
                            ? "bg-zinc-950/20 text-zinc-950"
                            : "bg-emerald-500/20 text-emerald-300"
                        }`}
                      >
                        Hoy
                      </span>
                    )}
                  </span>
                  {dayWeekdays.length > 0 && (
                    <span
                      className={`mt-0.5 block text-[10px] font-medium ${
                        idx === selectedDayIdx
                          ? "text-zinc-900/80"
                          : "text-zinc-500"
                      }`}
                    >
                      {dayWeekdays.join(" · ")}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Integrated Compact Rest Timer Bar */}
          <div className="sticky top-14 z-20 rounded-xl border border-white/[0.08] bg-[#060607]/95 px-3 py-2.5 shadow-xl backdrop-blur-md">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
                  <Timer className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    Descanso
                  </p>
                  <p
                    className={`flex items-center gap-2 font-mono text-xl font-black leading-none ${
                      secondsLeft === 0 ? "text-emerald-400" : "text-white"
                    }`}
                  >
                    {formatTime(secondsLeft)}
                    {secondsLeft === 0 && (
                      <span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 font-sans text-[10px] font-bold text-emerald-300">
                        ¡Listo!
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {[60, 90, 120].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => startRest(preset)}
                    className={`h-8 rounded-lg border px-2 text-[11px] font-bold transition active:scale-95 ${
                      selectedPreset === preset
                        ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                        : "border-white/15 bg-[#0e0f12] text-zinc-200 hover:border-emerald-500/50"
                    }`}
                  >
                    {preset}s
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setTimerRunning((r) => !r)}
                  aria-label={
                    timerRunning
                      ? "Pausar temporizador"
                      : "Iniciar temporizador"
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 text-zinc-950 transition hover:bg-emerald-400 active:scale-95"
                >
                  {timerRunning ? (
                    <Pause className="h-3.5 w-3.5" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setSecondsLeft(selectedPreset);
                  }}
                  aria-label="Reiniciar temporizador"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#0e0f12] text-zinc-300 transition hover:border-slate-500 hover:text-white active:scale-95"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Day Header & Progress */}
          <div className="rounded-xl border border-white/[0.08] bg-[#0e0f12] px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold text-white sm:text-base">
                  {currentDay.title}
                </h3>
                {formatWeekdays(currentDay.assigned_weekdays).length > 0 && (
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    {formatWeekdays(currentDay.assigned_weekdays).join(" · ")}
                  </p>
                )}
              </div>
              <span className="shrink-0 text-xs font-black tabular-nums text-emerald-400 sm:text-sm">
                {completedCount}/{currentDay.exercises.length} ({progressPct}%)
              </span>
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {completedToastMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-3.5 text-xs font-bold text-emerald-300">
              <Trophy className="h-4 w-4 shrink-0" />
              <span>{completedToastMsg}</span>
            </div>
          )}

          {sessionError && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 p-3.5 text-xs font-semibold text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{sessionError}</span>
            </div>
          )}

          {/* Exercises List */}
          <div className="space-y-3.5">
            {currentDay.exercises.map((ex, index) => {
              const done = Boolean(completedExercises[ex.id]);
              const showInstr = Boolean(openInstructions[ex.id]);
              const completedSets = completedSetsByExercise[ex.id] || [];
              const totalSetsCount = Math.max(
                1,
                Math.min(12, Number(ex.sets) || 3)
              );
              const libMatch = mergedLibrary.find(
                (item) =>
                  (ex.exercise_library_id &&
                    item.id === ex.exercise_library_id) ||
                  item.name.toLowerCase() === ex.name.toLowerCase()
              );
              const resolvedFrames = ex.frames || libMatch?.frames;
              const resolvedMediaUrl = ex.media_url || libMatch?.media_url;
              const resolvedMediaType = resolvedFrames
                ? "sequence"
                : ex.media_type || libMatch?.media_type || "sequence";
              const resolvedPrimaryMuscles =
                ex.primary_muscles && ex.primary_muscles.length > 0
                  ? ex.primary_muscles
                  : libMatch?.primary_muscles || [];
              const resolvedSecondaryMuscles =
                ex.secondary_muscles && ex.secondary_muscles.length > 0
                  ? ex.secondary_muscles
                  : libMatch?.secondary_muscles || [];
              const resolvedInstructions =
                ex.instructions || libMatch?.instructions;
              const resolvedEquipment = libMatch?.equipment;

              return (
                <div
                  key={ex.id}
                  className={`overflow-hidden rounded-xl border p-3.5 transition sm:p-4 ${
                    done
                      ? "border-emerald-500/40 bg-emerald-950/20"
                      : "border-white/[0.08] bg-[#0e0f12]/80"
                  }`}
                >
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12 sm:gap-4">
                    {/* Visual Looping Anatomical Sequence */}
                    <div className="min-w-0 sm:col-span-5">
                      <ExerciseVisualDemo
                        name={ex.name}
                        gender={studentProfile.gender || "female"}
                        frames={resolvedFrames}
                        frameIntervalMs={
                          ex.frame_interval_ms || libMatch?.frame_interval_ms
                        }
                        mediaUrl={resolvedMediaUrl}
                        mediaType={resolvedMediaType}
                        primaryMuscles={resolvedPrimaryMuscles}
                        secondaryMuscles={resolvedSecondaryMuscles}
                        instructions={resolvedInstructions}
                      />
                    </div>

                    {/* Details + Structured Coach Parameters + Tactile Check */}
                    <div className="flex min-w-0 flex-col justify-between space-y-3 sm:col-span-7">
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                              #{index + 1} · {ex.muscle_group}
                            </span>
                            {resolvedEquipment && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-zinc-300">
                                <Dumbbell className="h-2.5 w-2.5 text-zinc-400" />
                                {resolvedEquipment}
                              </span>
                            )}
                          </div>

                          <h4
                            className={`text-base font-bold leading-snug ${
                              done ? "text-zinc-400 line-through" : "text-white"
                            }`}
                          >
                            {ex.name}
                          </h4>

                          {/* Primary & Secondary Muscle Tags */}
                          {(resolvedPrimaryMuscles.length > 0 ||
                            resolvedSecondaryMuscles.length > 0) && (
                            <div className="flex flex-wrap items-center gap-1 pt-0.5">
                              {resolvedPrimaryMuscles.map((m) => (
                                <span
                                  key={`pri-${m}`}
                                  className="rounded-md border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300"
                                >
                                  Principal: {m}
                                </span>
                              ))}
                              {resolvedSecondaryMuscles
                                .slice(0, 3)
                                .map((m) => (
                                  <span
                                    key={`sec-${m}`}
                                    className="rounded-md border border-white/10 bg-white/[0.03] px-1.5 py-0.5 text-[10px] font-medium text-zinc-400"
                                  >
                                    Sec: {m}
                                  </span>
                                ))}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            toggleExerciseComplete(ex.id, {
                              workoutDayId: currentDay.id,
                              exerciseName: ex.name,
                              dateIso: todayIso,
                            })
                          }
                          aria-label={`Marcar ${ex.name} completado`}
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 transition active:scale-95 ${
                            done
                              ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                              : "border-slate-600 bg-[#060607] text-transparent hover:border-emerald-400"
                          }`}
                        >
                          <Check className="h-5 w-5 stroke-[3]" />
                        </button>
                      </div>

                      {/* Structured Coach Parameters Grid: Series, Reps/Tiempo, Descanso, Peso/RPE */}
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
                        <div className="rounded-lg border border-white/[0.06] bg-[#060607] px-2.5 py-1.5">
                          <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                            Series
                          </span>
                          <span className="block text-sm font-extrabold text-white">
                            {ex.sets}
                          </span>
                        </div>

                        <div className="rounded-lg border border-white/[0.06] bg-[#060607] px-2.5 py-1.5">
                          <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                            <Repeat className="h-2.5 w-2.5 text-emerald-400" />
                            Reps
                          </span>
                          <span className="block truncate text-sm font-extrabold text-white">
                            {ex.reps}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => startRest(ex.rest_seconds)}
                          title="Toca para iniciar el temporizador con este descanso"
                          className="rounded-lg border border-emerald-500/25 bg-[#060607] px-2.5 py-1.5 text-left transition hover:border-emerald-400/60 hover:bg-emerald-500/10 active:scale-[0.98]"
                        >
                          <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                            <Clock className="h-2.5 w-2.5" />
                            Descanso
                          </span>
                          <span className="block text-sm font-extrabold text-emerald-300">
                            {ex.rest_seconds === 0
                              ? "Sin pausa"
                              : `${ex.rest_seconds}s`}
                          </span>
                        </button>

                        <div className="rounded-lg border border-white/[0.06] bg-[#060607] px-2.5 py-1.5">
                          <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                            <Gauge className="h-2.5 w-2.5 text-amber-400" />
                            Peso / RPE
                          </span>
                          <span
                            className={`block truncate text-sm font-extrabold ${
                              ex.target_weight_or_rpe
                                ? "text-amber-300"
                                : "text-zinc-500"
                            }`}
                          >
                            {ex.target_weight_or_rpe || "A criterio"}
                          </span>
                        </div>
                      </div>

                      {/* Coach Technical Note / Special Technique Callout */}
                      {ex.coach_notes && (
                        <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.08] px-3 py-2">
                          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                            <Zap className="h-3 w-3 shrink-0" />
                            {isPersonalActive
                              ? "Nota técnica personal"
                              : "Nota técnica del Coach"}
                          </div>
                          <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-zinc-100">
                            {ex.coach_notes}
                          </p>
                        </div>
                      )}

                      {/* Interactive Set Pills (S1, S2...) + Weight Used Logger */}
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#060607] p-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                            Series:
                          </span>
                          {Array.from({ length: totalSetsCount }, (_, sIdx) => {
                            const setNum = sIdx + 1;
                            const setDone = completedSets.includes(setNum);
                            return (
                              <button
                                key={setNum}
                                type="button"
                                onClick={() =>
                                  toggleSetPill(
                                    ex.id,
                                    setNum,
                                    totalSetsCount,
                                    ex.name,
                                    currentDay.id
                                  )
                                }
                                className={`flex h-7 min-w-7 items-center justify-center rounded-md px-1.5 text-[11px] font-bold transition active:scale-95 ${
                                  setDone
                                    ? "bg-emerald-500 text-zinc-950"
                                    : "border border-white/10 bg-[#0e0f12] text-zinc-400 hover:border-emerald-500/40 hover:text-white"
                                }`}
                              >
                                S{setNum}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <label
                            htmlFor={`load-${ex.id}`}
                            className="text-[10px] font-semibold text-zinc-400"
                          >
                            Peso:
                          </label>
                          <input
                            id={`load-${ex.id}`}
                            type="text"
                            value={exerciseLoads[ex.id] || ""}
                            onChange={(e) =>
                              setExerciseLoad(ex.id, e.target.value, {
                                workoutDayId: currentDay.id,
                                exerciseName: ex.name,
                                dateIso: todayIso,
                              })
                            }
                            placeholder="40 kg"
                            className="w-20 rounded-lg border border-white/10 bg-[#0e0f12] px-2 py-1 text-xs font-semibold text-white placeholder:text-zinc-500 outline-none focus:border-emerald-500/60"
                          />
                        </div>
                      </div>

                      {/* Expandable Technical Instructions in Spanish */}
                      {resolvedInstructions && (
                        <div>
                          <button
                            type="button"
                            onClick={() =>
                              setOpenInstructions((prev) => ({
                                ...prev,
                                [ex.id]: !prev[ex.id],
                              }))
                            }
                            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
                          >
                            {showInstr
                              ? "Ocultar técnica paso a paso"
                              : "Ver técnica paso a paso"}
                            {showInstr ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </button>
                          {showInstr && (
                            <p className="mt-2 whitespace-pre-line rounded-xl border border-white/[0.08] bg-[#060607] p-3 text-xs leading-relaxed text-zinc-300">
                              {resolvedInstructions}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Complete Workout Button -> Saves to workout_logs, Calendar & Notifies Coach */}
          <button
            type="button"
            disabled={savingSession}
            onClick={handleFinishSession}
            className={`flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-extrabold shadow-xl transition active:scale-[0.99] disabled:opacity-60 ${
              alreadyLoggedToday
                ? "border border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                : "bg-white text-zinc-950 shadow-emerald-500/20 hover:bg-zinc-200"
            }`}
          >
            {savingSession ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <CheckCircle2 className="h-5 w-5" />
            )}
            {savingSession
              ? "Guardando rutina y sincronizando..."
              : alreadyLoggedToday
              ? "Rutina Concluida Hoy (Actualizar registro)"
              : hasLinkedCoach && !isPersonalActive
              ? "Concluir Rutina de Hoy y Notificar al Coach"
              : "Concluir y Guardar Rutina de Hoy"}
          </button>

          {/* Discreet Post-Workout Ad Banner */}
          <NonIntrusiveAdBanner slot="post_workout" />
        </>
      )}

      {/* Mobile Bottom Sheet for Secondary Routine Actions (PDF, WhatsApp, Link, Edit/Delete) */}
      {mobileActionsOpen && activeWorkout && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Opciones de rutina"
          className="fixed inset-0 z-[70] flex items-end justify-center sm:hidden"
        >
          <div
            aria-hidden="true"
            onClick={() => setMobileActionsOpen(false)}
            className="fixed inset-0 bg-black/75 backdrop-blur-[2px]"
          />
          <div className="relative z-10 w-full rounded-t-2xl border-t border-white/10 bg-[#0e0f12] px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/15" />
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">
                  {activeWorkout.title}
                </p>
                <p className="text-[11px] text-zinc-400">
                  Compartir y opciones de rutina
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileActionsOpen(false)}
                aria-label="Cerrar opciones"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <button
                type="button"
                disabled={exportingPdf}
                onClick={() => handleDownloadWorkoutPdf(activeWorkout)}
                className="flex h-11 w-full items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.04] px-3.5 text-left text-xs font-semibold text-white transition hover:bg-white/[0.08] disabled:opacity-50"
              >
                <FileDown className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>
                  {exportingPdf
                    ? "Generando PDF con imágenes..."
                    : "Exportar PDF con imágenes"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleShareWorkoutWhatsApp(activeWorkout)}
                className="flex h-11 w-full items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.04] px-3.5 text-left text-xs font-semibold text-white transition hover:bg-white/[0.08]"
              >
                <MessageCircle className="h-4 w-4 shrink-0 text-[#00FF90]" />
                <span>Enviar por WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => handleCopyPublicLink(activeWorkout)}
                className="flex h-11 w-full items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.04] px-3.5 text-left text-xs font-semibold text-white transition hover:bg-white/[0.08]"
              >
                <Link2 className="h-4 w-4 shrink-0 text-cyan-400" />
                <span>
                  {copiedLink
                    ? "¡Enlace público copiado!"
                    : "Copiar enlace público"}
                </span>
              </button>

              {isPersonalActive && (
                <>
                  <div className="my-2 border-t border-white/[0.06]" />
                  <button
                    type="button"
                    onClick={() => openEditPersonalModal(activeWorkout)}
                    className="flex h-11 w-full items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.04] px-3.5 text-left text-xs font-semibold text-white transition hover:bg-white/[0.08]"
                  >
                    <Pencil className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>Editar mi rutina</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileActionsOpen(false);
                      setConfirmDeleteId(activeWorkout.id);
                    }}
                    className="flex h-11 w-full items-center gap-3 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3.5 text-left text-xs font-semibold text-rose-300 transition hover:bg-rose-500/15"
                  >
                    <Trash2 className="h-4 w-4 shrink-0" />
                    <span>Eliminar mi rutina</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StudentWorkoutsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-10 text-center text-sm text-zinc-400">
          Cargando rutina visual...
        </div>
      }
    >
      <StudentWorkoutsContent />
    </Suspense>
  );
}
