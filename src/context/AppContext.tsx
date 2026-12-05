"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { getLocalIsoDate, getTimeZoneIsoDate } from "@/lib/date-utils";
import {
  AdPlacement,
  AppNotification,
  Appointment,
  AppointmentStatus,
  BodyAssessment,
  CoachCertification,
  CoachInquiry,
  CoachStudentRecord,
  CoachStudentRelation,
  CoachSubscriptionPlan,
  ExerciseLibraryItem,
  ExerciseProgressLog,
  IdentityDocumentType,
  InitialMeasurementsInput,
  InviteStatus,
  NotificationType,
  NutritionPlan,
  Profile,
  PublicCoachProfile,
  ReportCategory,
  ReportStatus,
  SaasPlanTier,
  SanctionType,
  StatusBgStyle,
  StatusTag,
  StatusVisibility,
  StudentGoal,
  SubscriptionStatus,
  UserFollow,
  UserReport,
  UserRole,
  UserSanction,
  UserStatus,
  WorkoutPlan,
  WorkoutSessionLog,
} from "@/types/database";
import { getPlanCapabilities, getSaasPlanById } from "@/lib/saas-plans";
import {
  CURRENT_PRIVACY_VERSION,
  CURRENT_TERMS_VERSION,
  saveLocalLegalAcceptance,
} from "@/lib/legal";
import {
  DEMO_ACTIVE_STUDENT,
  DEMO_ADS,
  DEMO_APPOINTMENTS,
  DEMO_ASSESSMENTS,
  DEMO_COACH,
  DEMO_COACH_CERTIFICATIONS,
  DEMO_COACH_INQUIRIES,
  DEMO_DIRECTORY_COACHES,
  DEMO_EXERCISE_LIBRARY,
  DEMO_NOTIFICATIONS,
  DEMO_NUTRITION_PLANS,
  DEMO_STUDENTS,
  DEMO_STUDENT_GOALS,
  DEMO_SUBSCRIPTION_PLANS,
  DEMO_WORKOUTS,
  DEMO_WORKOUT_LOGS,
} from "@/lib/demo-data";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

const STORAGE_KEY = "migymbrou_demo_state_v8";

export function isDemoModeEnabled(): boolean {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === "false" && isSupabaseConfigured()) {
    return false;
  }
  return !isSupabaseConfigured() || process.env.NEXT_PUBLIC_DEMO_MODE === "true";
}

interface AppState {
  coachProfile: Profile;
  studentProfile: Profile;
  coachCertifications: CoachCertification[];
  directoryCoaches: PublicCoachProfile[];
  coachInquiries: CoachInquiry[];
  students: CoachStudentRelation[];
  studentRecords: CoachStudentRecord[];
  subscriptionPlans: CoachSubscriptionPlan[];
  studentGoals: StudentGoal[];
  exerciseLibrary: ExerciseLibraryItem[];
  assessments: BodyAssessment[];
  workouts: WorkoutPlan[];
  workoutLogs: WorkoutSessionLog[];
  exerciseProgressLogs: ExerciseProgressLog[];
  nutritionPlans: NutritionPlan[];
  appointments: Appointment[];
  notifications: AppNotification[];
  ads: AdPlacement[];
  completedExercises: Record<string, boolean>;
  completedSetsByExercise: Record<string, number[]>;
  completedMeals: Record<string, boolean>;
  exerciseLoads: Record<string, string>;
  userReports: UserReport[];
  userSanctions: UserSanction[];
  follows: UserFollow[];
  statuses: UserStatus[];
}

const DEMO_FOLLOWS: UserFollow[] = [
  {
    id: "fol-demo-1",
    follower_id: "student-1",
    following_id: "coach-1",
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
  },
];

const DEMO_STATUSES: UserStatus[] = [
  {
    id: "st-demo-1",
    author_id: "coach-1",
    author_name: DEMO_COACH.full_name,
    author_avatar: DEMO_COACH.avatar_url,
    author_role: "coach",
    kind: "text",
    caption: "Recuerda hidratarte antes de tu sesión de hoy y registrar tus cargas en tu rutina.",
    tag: "tip",
    bg_style: "emerald",
    visibility: "followers",
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
    expires_at: new Date(Date.now() + 1000 * 60 * 60 * 22).toISOString(),
    viewer_ids: [],
  },
  {
    id: "st-demo-2",
    author_id: "student-1",
    author_name: DEMO_ACTIVE_STUDENT.full_name,
    author_avatar: DEMO_ACTIVE_STUDENT.avatar_url,
    author_role: "student",
    kind: "text",
    caption: "Sesión de tren inferior completada al 100%. ¡Vamos por la semana!",
    tag: "entreno",
    bg_style: "obsidian",
    visibility: "linked_connections",
    created_at: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    expires_at: new Date(Date.now() + 1000 * 60 * 60 * 23).toISOString(),
    viewer_ids: [],
  },
];

const DEMO_REPORTS: UserReport[] = [
  {
    id: "rep-1",
    reporter_id: "student-1",
    reported_user_id: "coach-1",
    reporter_name: "Sofía Ramírez",
    reported_user_name: "Carlos Mendoza",
    reported_role: "coach",
    category: "seguimiento",
    description: "Solicitud de aclaración sobre horario de cita presencial de evaluación mensual.",
    status: "pendiente",
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
  },
];

const DEMO_SANCTIONS: UserSanction[] = [];

const demoInitialState: AppState = {
  coachProfile: { ...DEMO_COACH, saas_plan_tier: "pro", saas_student_limit: null, has_completed_onboarding: false, onboarding_completed: false, account_status: "active" },
  studentProfile: { ...DEMO_ACTIVE_STUDENT, has_completed_onboarding: false, onboarding_completed: false, account_status: "active" },
  coachCertifications: DEMO_COACH_CERTIFICATIONS,
  directoryCoaches: DEMO_DIRECTORY_COACHES,
  coachInquiries: DEMO_COACH_INQUIRIES,
  students: DEMO_STUDENTS,
  studentRecords: [
    {
      id: "rec-demo-1",
      coach_student_id: "rel-1",
      coach_id: "coach-1",
      student_id: "student-1",
      invited_email: "sofia.ramirez@email.com",
      phone: "+52 55 1234 5678",
      goals: ["Recomposición corporal", "Hipertrofia / Ganancia muscular"],
      has_injuries: false,
      has_chronic_conditions: false,
      takes_medications: false,
      allergies: "Lactosa leve",
      current_supplements: "Proteína aislada, Creatina 5g",
      gym_experience: "1 a 3 años",
      available_days_per_week: 4,
      session_duration_hours: "1.5 horas",
      initial_coach_notes: "Buena adherencia y técnica base sólida en tren inferior.",
      initial_assessment_materialized: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ],
  subscriptionPlans: DEMO_SUBSCRIPTION_PLANS,
  studentGoals: DEMO_STUDENT_GOALS,
  exerciseLibrary: DEMO_EXERCISE_LIBRARY,
  assessments: DEMO_ASSESSMENTS,
  workouts: DEMO_WORKOUTS,
  workoutLogs: DEMO_WORKOUT_LOGS,
  exerciseProgressLogs: [],
  nutritionPlans: DEMO_NUTRITION_PLANS,
  appointments: DEMO_APPOINTMENTS,
  notifications: DEMO_NOTIFICATIONS,
  ads: DEMO_ADS,
  completedExercises: {},
  completedSetsByExercise: {},
  completedMeals: {},
  exerciseLoads: {},
  userReports: DEMO_REPORTS,
  userSanctions: DEMO_SANCTIONS,
  follows: DEMO_FOLLOWS,
  statuses: DEMO_STATUSES,
};

const emptyRealState: AppState = {
  coachProfile: {
    id: "",
    role: "coach",
    full_name: "Mi Cuenta Coach",
    email: "",
    saas_plan_tier: "free",
    saas_student_limit: null,
    has_completed_onboarding: false,
    onboarding_completed: false,
    account_status: "active",
    terms_accepted_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
  },
  studentProfile: {
    id: "",
    role: "student",
    gender: "female",
    full_name: "Mi Cuenta Alumno",
    email: "",
    has_completed_onboarding: false,
    onboarding_completed: false,
    account_status: "active",
    terms_accepted_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
  },
  coachCertifications: [],
  directoryCoaches: [],
  coachInquiries: [],
  students: [],
  studentRecords: [],
  subscriptionPlans: [],
  studentGoals: [],
  exerciseLibrary: DEMO_EXERCISE_LIBRARY,
  assessments: [],
  workouts: [],
  workoutLogs: [],
  exerciseProgressLogs: [],
  nutritionPlans: [],
  appointments: [],
  notifications: [],
  ads: DEMO_ADS,
  completedExercises: {},
  completedSetsByExercise: {},
  completedMeals: {},
  exerciseLoads: {},
  userReports: [],
  userSanctions: [],
  follows: [],
  statuses: [],
};

interface AppContextValue extends AppState {
  hydrated: boolean;
  isDemoMode: boolean;
  authUserId: string | null;
  authUserRole: UserRole | null;
  manualTourTrigger: { role: "coach" | "student"; nonce: number } | null;
  completeOnboarding: (role: "coach" | "student", skipped?: boolean) => void;
  resetOnboarding: (role: "coach" | "student") => void;
  updateCoachSaasPlan: (tier: SaasPlanTier) => void;
  setExerciseLoad: (
    exerciseId: string,
    load: string,
    meta?: { workoutDayId?: string; exerciseName?: string; dateIso?: string }
  ) => void;
  toggleExerciseSet: (
    exerciseId: string,
    setNum: number,
    totalSets: number,
    meta?: { workoutDayId?: string; exerciseName?: string; dateIso?: string }
  ) => void;
  submitUserReport: (input: {
    reported_user_id?: string;
    reported_user_name: string;
    reported_role: "coach" | "student";
    category: ReportCategory;
    description: string;
  }) => Promise<boolean>;
  updateReportStatus: (
    reportId: string,
    status: ReportStatus,
    adminNotes?: string
  ) => void;
  issueSanction: (input: {
    user_id: string;
    user_name: string;
    user_role: "coach" | "student";
    sanction_type: SanctionType;
    reason: string;
    duration_days?: number;
  }) => void;
  liftSanction: (sanctionId: string) => void;
  refreshData: () => Promise<void>;
  inviteStudent: (input: {
    name: string;
    email: string;
    phone?: string;
    planId?: string;
    planName: string;
    price: number;
    durationDays?: number;
    goal?: string;
    goals?: string[];
    status?: InviteStatus;
    record?: Partial<
      Omit<
        CoachStudentRecord,
        "id" | "coach_student_id" | "coach_id" | "student_id" | "invited_email" | "created_at" | "updated_at"
      >
    >;
    initialMeasurements?: InitialMeasurementsInput | null;
    skipDbInsert?: boolean;
  }) => CoachStudentRelation;
  updateStudentRecord: (
    coachStudentId: string,
    patch: Partial<
      Omit<
        CoachStudentRecord,
        "id" | "coach_student_id" | "coach_id" | "created_at" | "updated_at"
      >
    >
  ) => void;
  acceptCoachInvite: (relationIdOrToken: string) => Promise<boolean>;
  declineCoachInvite: (relationIdOrToken: string) => Promise<boolean>;
  activateInvitedStudent: (token: string, fullName?: string) => boolean;
  updateStudentSubscription: (
    relationId: string,
    updates: {
      plan_id?: string | null;
      subscription_status: SubscriptionStatus;
      subscription_plan_name: string;
      subscription_price: number;
      subscription_started_at?: string;
      expires_at?: string;
      next_billing_date: string;
    }
  ) => void;
  assignSubscriptionPlanToStudent: (
    relationId: string,
    planId: string,
    startDate?: string
  ) => void;
  addSubscriptionPlan: (
    plan: Omit<CoachSubscriptionPlan, "id" | "created_at">
  ) => CoachSubscriptionPlan;
  updateSubscriptionPlan: (
    planId: string,
    patch: Partial<Omit<CoachSubscriptionPlan, "id" | "coach_id" | "created_at">>
  ) => void;
  deleteSubscriptionPlan: (planId: string) => void;
  endStudentCoaching: (relationId: string, reason?: string) => void;
  requestPlanUpgrade: (studentId: string, targetPlan: CoachSubscriptionPlan) => void;
  updateStudentGoal: (goal: Omit<StudentGoal, "updated_at">) => void;
  addExerciseToLibrary: (
    exercise: Omit<ExerciseLibraryItem, "id">
  ) => ExerciseLibraryItem;
  addAssessment: (
    assessment: Omit<BodyAssessment, "id" | "created_at">,
    notifyStudent?: boolean
  ) => BodyAssessment;
  addWorkoutPlan: (plan: Omit<WorkoutPlan, "id" | "created_at">) => WorkoutPlan;
  updateWorkoutPlan: (
    workoutId: string,
    plan: Omit<WorkoutPlan, "id" | "created_at">
  ) => void;
  deleteWorkoutPlan: (workoutId: string) => void;
  assignWorkoutToStudent: (templateId: string, studentId: string) => void;
  logWorkoutCompleted: (input: {
    student_id: string;
    workout_id?: string;
    workout_title?: string;
    workout_day_id: string;
    workout_day_title: string;
    completed_date?: string;
    exercises_completed: number;
    total_exercises: number;
    completed_sets_total?: number;
  }) => Promise<{
    ok: boolean;
    log: WorkoutSessionLog;
    coachNotified?: boolean;
    error?: string;
  }>;
  addNutritionPlan: (plan: Omit<NutritionPlan, "id" | "created_at">) => NutritionPlan;
  assignNutritionToStudent: (templateId: string, studentId: string) => void;
  addAppointment: (apt: Omit<Appointment, "id" | "created_at">) => Appointment;
  updateAppointmentStatus: (id: string, status: AppointmentStatus) => void;
  pushNotification: (input: {
    user_id: string;
    title: string;
    message: string;
    type: NotificationType;
  }) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (userId: string) => void;
  toggleExerciseComplete: (
    exerciseId: string,
    meta?: { workoutDayId?: string; exerciseName?: string; dateIso?: string }
  ) => void;
  toggleMealComplete: (mealId: string) => void;
  updateCoachProfile: (updates: Partial<Profile>) => void;
  updateStudentProfile: (updates: Partial<Profile>) => void;
  addCoachCertification: (
    cert: Omit<CoachCertification, "id" | "uploaded_at" | "is_verified">
  ) => CoachCertification;
  deleteCoachCertification: (certId: string) => void;
  submitIdentityVerification: (input: {
    role: "coach" | "student";
    documentType: IdentityDocumentType;
    documentUrl: string;
    documentName: string;
    autoApproveDemo?: boolean;
  }) => void;
  reviewStudentVerification: (
    studentId: string,
    decision: "verified" | "rejected",
    notes?: string
  ) => void;
  sendCoachInquiry: (input: {
    coach_id: string;
    student_id?: string;
    student_name: string;
    student_email: string;
    student_is_verified: boolean;
    goal: string;
    preferred_plan_name?: string;
    message: string;
  }) => CoachInquiry;
  respondToCoachInquiry: (
    inquiryId: string,
    decision: "accepted" | "declined"
  ) => void;
  toggleFollow: (targetUserId: string, actorRole?: "coach" | "student") => void;
  isFollowing: (targetUserId: string, viewerId?: string) => boolean;
  getFollowerCount: (userId: string) => number;
  getFollowingCount: (userId: string) => number;
  createStatus: (input: {
    kind: "image" | "text";
    media_url?: string;
    caption?: string;
    tag?: StatusTag;
    bg_style?: StatusBgStyle;
    visibility?: StatusVisibility;
    role: "coach" | "student";
  }) => UserStatus;
  updateStatusVisibility: (
    statusId: string,
    visibility: StatusVisibility
  ) => void;
  deleteStatus: (statusId: string) => void;
  markStatusViewed: (statusId: string, viewerId?: string) => void;
  acceptCurrentLegalTerms: (
    role: "coach" | "student",
    context?: string
  ) => Promise<boolean>;
  resetDemoData: () => void;
  signOut: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function addDaysToDate(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

export function getDaysRemaining(expiresAt?: string): number {
  if (!expiresAt) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(`${expiresAt}T00:00:00`);
  const diffMs = exp.getTime() - today.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const isDemoMode = isDemoModeEnabled();
  const [state, setState] = useState<AppState>(
    isDemoMode ? demoInitialState : emptyRealState
  );
  const [hydrated, setHydrated] = useState(false);
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [authUserRole, setAuthUserRole] = useState<UserRole | null>(null);
  const [manualTourTrigger, setManualTourTrigger] = useState<{
    role: "coach" | "student";
    nonce: number;
  } | null>(null);
  const loadDebounceTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const stateRef = useRef(state);
  stateRef.current = state;

  // Load real data from Supabase for the currently authenticated user (strictly isolated by RLS)
  const loadRealUserData = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setAuthUserId(null);
      setAuthUserRole(null);
      setState(emptyRealState);
      setHydrated(true);
      return;
    }

    setAuthUserId(user.id);
    const todayMxIso = getTimeZoneIsoDate(new Date(), "America/Mexico_City");

    const [
      profileRes,
      studentsRes,
      recordsRes,
      plansRes,
      goalsRes,
      assessmentsRes,
      appointmentsRes,
      notificationsRes,
      logsRes,
      certsRes,
      inquiriesRes,
      publicCoachesRes,
      workoutsApiData,
      nutritionApiData,
      workoutLogsApiData,
      followsRes,
      statusesRes,
      statusViewsRes,
    ] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase
        .from("coach_students")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("coach_student_records")
        .select("*")
        .order("updated_at", { ascending: false }),
      supabase
        .from("coach_subscription_plans")
        .select("*")
        .order("price", { ascending: true }),
      supabase.from("student_goals").select("*"),
      supabase
        .from("body_assessments")
        .select("*")
        .order("assessment_date", { ascending: false }),
      supabase
        .from("appointments")
        .select("*")
        .order("scheduled_at", { ascending: true }),
      supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("workout_logs")
        .select("*")
        .order("completed_date", { ascending: false }),
      supabase
        .from("coach_certifications")
        .select("*")
        .order("uploaded_at", { ascending: false }),
      supabase
        .from("coach_inquiries")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("profiles")
        .select("*")
        .eq("role", "coach")
        .eq("accepting_students", true),
      fetch("/api/workouts")
        .then((r) => (r.ok ? r.json() : { workouts: [] }))
        .catch(() => ({ workouts: [] })),
      fetch("/api/nutrition")
        .then((r) => (r.ok ? r.json() : { nutritionPlans: [] }))
        .catch(() => ({ nutritionPlans: [] })),
      fetch(`/api/workout-logs?date=${encodeURIComponent(todayMxIso)}`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      Promise.resolve(
        supabase
          .from("user_follows")
          .select("*")
          .order("created_at", { ascending: false })
      ).catch(() => ({ data: [] })),
      Promise.resolve(
        supabase
          .from("user_statuses")
          .select("*")
          .gt("expires_at", new Date().toISOString())
          .order("created_at", { ascending: false })
      ).catch(() => ({ data: [] })),
      Promise.resolve(
        supabase.from("user_status_views").select("status_id, viewer_id")
      ).catch(() => ({ data: [] })),
    ]);

    const userRole =
      (profileRes.data?.role as Profile["role"]) ||
      (user.user_metadata?.role as Profile["role"]) ||
      "coach";
    setAuthUserRole(userRole);

    const saasTier =
      (profileRes.data?.saas_plan_tier as SaasPlanTier) ||
      (user.user_metadata?.saas_plan_tier as SaasPlanTier) ||
      "free";
    const planConfig = getSaasPlanById(saasTier);

    const builtProfile: Profile = {
      id: user.id,
      role: userRole,
      gender: profileRes.data?.gender || "female",
      full_name:
        profileRes.data?.full_name ||
        (user.user_metadata?.full_name as string) ||
        user.email?.split("@")[0] ||
        "Usuario",
      email: profileRes.data?.email || user.email || "",
      avatar_url: profileRes.data?.avatar_url || undefined,
      phone: profileRes.data?.phone || undefined,
      brand_name:
        profileRes.data?.brand_name ||
        (user.user_metadata?.brand_name as string) ||
        undefined,
      specialty:
        profileRes.data?.specialty ||
        (user.user_metadata?.specialty as string) ||
        undefined,
      bio: profileRes.data?.bio || undefined,
      city: profileRes.data?.city || undefined,
      years_experience: profileRes.data?.years_experience ?? undefined,
      accepting_students: profileRes.data?.accepting_students ?? true,
      fitness_goal: profileRes.data?.fitness_goal || undefined,
      is_verified_identity: Boolean(profileRes.data?.is_verified_identity),
      verification_status: profileRes.data?.verification_status || "unverified",
      verified_at: profileRes.data?.verified_at || undefined,
      verification_deadline_at:
        profileRes.data?.verification_deadline_at || undefined,
      identity_document_url: profileRes.data?.identity_document_url || undefined,
      identity_document_name: profileRes.data?.identity_document_name || undefined,
      identity_document_type: profileRes.data?.identity_document_type || undefined,
      identity_back_url: profileRes.data?.identity_back_url || undefined,
      face_verification_url: profileRes.data?.face_verification_url || undefined,
      face_verification_name: profileRes.data?.face_verification_name || undefined,
      liveness_left_url: profileRes.data?.liveness_left_url || undefined,
      liveness_right_url: profileRes.data?.liveness_right_url || undefined,
      verification_confidence_score:
        profileRes.data?.verification_confidence_score ?? undefined,
      verification_checks: profileRes.data?.verification_checks || undefined,
      verification_notes: profileRes.data?.verification_notes || undefined,
      saas_subscription_status:
        profileRes.data?.saas_subscription_status || undefined,
      saas_period_start: profileRes.data?.saas_period_start || undefined,
      saas_period_end: profileRes.data?.saas_period_end || undefined,
      scheduled_downgrade_plan_tier:
        profileRes.data?.scheduled_downgrade_plan_tier ?? null,
      stripe_customer_id: profileRes.data?.stripe_customer_id || undefined,
      stripe_subscription_id:
        profileRes.data?.stripe_subscription_id || undefined,
      has_completed_onboarding: Boolean(
        profileRes.data?.onboarding_completed ||
          profileRes.data?.has_completed_onboarding
      ),
      onboarding_completed: Boolean(
        profileRes.data?.onboarding_completed ||
          profileRes.data?.has_completed_onboarding
      ),
      onboarding_completed_at:
        profileRes.data?.onboarding_completed_at || undefined,
      onboarding_skipped: Boolean(profileRes.data?.onboarding_skipped),
      cover_url: profileRes.data?.cover_url || undefined,
      cover_type: profileRes.data?.cover_type || undefined,
      custom_motivational_quote:
        profileRes.data?.custom_motivational_quote || undefined,
      selected_quote_id: profileRes.data?.selected_quote_id || undefined,
      account_status: profileRes.data?.account_status || "active",
      suspension_reason: profileRes.data?.suspension_reason || undefined,
      suspended_until: profileRes.data?.suspended_until || undefined,
      saas_plan_tier: saasTier,
      saas_student_limit: null,
      username: profileRes.data?.username || undefined,
      student_mode: profileRes.data?.student_mode || undefined,
      studio_name: profileRes.data?.studio_name || undefined,
      studio_logo_url: profileRes.data?.studio_logo_url || undefined,
      studio_primary_color: profileRes.data?.studio_primary_color || undefined,
      referral_code: profileRes.data?.referral_code || undefined,
      referred_by_code: profileRes.data?.referred_by_code || undefined,
      terms_accepted_at:
        profileRes.data?.terms_accepted_at ||
        (user.user_metadata?.terms_accepted_at as string) ||
        new Date().toISOString(),
      terms_version:
        profileRes.data?.terms_version ||
        (user.user_metadata?.terms_version as string) ||
        undefined,
      privacy_version:
        profileRes.data?.privacy_version ||
        (user.user_metadata?.privacy_version as string) ||
        undefined,
      privacy_accepted_at:
        profileRes.data?.privacy_accepted_at ||
        (user.user_metadata?.privacy_accepted_at as string) ||
        undefined,
      created_at: profileRes.data?.created_at || new Date().toISOString(),
    };

    // Si es coach, enriquecer alumnos con datos públicos/verificación de profiles
    const studentProfileIds =
      userRole === "coach"
        ? (studentsRes.data || [])
            .map((r) => r.student_id as string | null)
            .filter((id): id is string => Boolean(id))
        : [];
    const studentProfilesMap = new Map<string, Record<string, unknown>>();
    if (studentProfileIds.length > 0) {
      const { data: stProfRows } = await supabase
        .from("profiles")
        .select(
          "id, avatar_url, gender, fitness_goal, is_verified_identity, verification_status, verified_at, identity_document_url, verification_notes"
        )
        .in("id", studentProfileIds);
      for (const row of stProfRows || []) {
        studentProfilesMap.set(String(row.id), row as Record<string, unknown>);
      }
    }

    const studentsList: CoachStudentRelation[] = (studentsRes.data || []).map(
      (row) => {
        const goalsArr = Array.isArray(row.initial_goals)
          ? (row.initial_goals as string[])
          : [];
        const prof = row.student_id
          ? studentProfilesMap.get(String(row.student_id))
          : undefined;
        return {
          id: row.id,
          coach_id: row.coach_id,
          student_id: row.student_id,
          plan_id: row.plan_id,
          invited_name: row.invited_name,
          invited_email: row.invited_email,
          invited_phone: row.invited_phone || undefined,
          phone: row.invited_phone || undefined,
          avatar_url: (prof?.avatar_url as string) || undefined,
          gender: (prof?.gender as Profile["gender"]) || undefined,
          is_verified_identity: Boolean(prof?.is_verified_identity),
          verification_status:
            (prof?.verification_status as Profile["verification_status"]) ||
            undefined,
          verified_at: (prof?.verified_at as string) || undefined,
          identity_document_url:
            (prof?.identity_document_url as string) || undefined,
          verification_notes: (prof?.verification_notes as string) || undefined,
          invite_token: row.invite_token || "",
          invite_status:
            row.invite_status === "inactive" ||
            row.invite_status === "finalizado" ||
            Boolean(row.ended_at)
              ? "finalizado"
              : row.invite_status,
          initial_goals: goalsArr,
          fitness_goal:
            goalsArr.length > 0
              ? goalsArr.join(" · ")
              : (prof?.fitness_goal as string) || undefined,
          ended_at: row.ended_at || null,
          end_reason: row.end_reason || null,
          subscription_status: row.subscription_status,
          subscription_plan_name: row.subscription_plan_name,
          subscription_price: Number(row.subscription_price || 0),
          subscription_started_at:
            row.subscription_started_at ||
            new Date().toISOString().split("T")[0],
          expires_at: row.expires_at || row.next_billing_date || "",
          next_billing_date: row.next_billing_date || row.expires_at || "",
          created_at: row.created_at,
        };
      }
    );

    const recordsList: CoachStudentRecord[] = (
      (recordsRes.data || []) as CoachStudentRecord[]
    ).map((r) => ({
      ...r,
      goals: Array.isArray(r.goals) ? r.goals : [],
    }));

    const mappedAppointments: Appointment[] = (appointmentsRes.data || []).map(
      (a) => {
        const st = studentsList.find((s) => s.student_id === a.student_id);
        return {
          id: a.id,
          coach_id: a.coach_id,
          student_id: a.student_id,
          student_name: st?.invited_name || "Alumno",
          title: a.title,
          scheduled_at: a.scheduled_at,
          location_or_link: a.location_or_link || "",
          status: a.status,
          notes: a.notes || undefined,
          created_at: a.created_at,
        };
      }
    );

    const allCerts = (certsRes.data || []) as CoachCertification[];
    const allPlans = (plansRes.data || []) as CoachSubscriptionPlan[];
    const builtDirectoryCoaches: PublicCoachProfile[] = (
      (publicCoachesRes.data || []) as Profile[]
    ).map((c) => ({
      ...c,
      certifications: allCerts.filter((cert) => cert.coach_id === c.id),
      plans: allPlans.filter((p) => p.coach_id === c.id && p.is_active),
      active_students_count: 0,
    }));

    const activeStudentRel =
      userRole === "student"
        ? studentsList.find((s) => s.invite_status === "active") ||
          studentsList[0]
        : undefined;
    const linkedCoachId = activeStudentRel?.coach_id;
    let resolvedCoachProfile: Profile = emptyRealState.coachProfile;
    if (userRole === "coach") {
      resolvedCoachProfile = builtProfile;
    } else if (linkedCoachId) {
      const fromDir = builtDirectoryCoaches.find((c) => c.id === linkedCoachId);
      if (fromDir) {
        resolvedCoachProfile = fromDir;
      } else {
        const { data: linkedCoachRow } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", linkedCoachId)
          .maybeSingle();
        if (linkedCoachRow) {
          resolvedCoachProfile = linkedCoachRow as Profile;
        }
      }
    }

    const loadedWorkouts: WorkoutPlan[] = Array.isArray(workoutsApiData?.workouts)
      ? (workoutsApiData.workouts as WorkoutPlan[])
      : [];
    const loadedNutritionPlans: NutritionPlan[] = Array.isArray(
      nutritionApiData?.nutritionPlans
    )
      ? (nutritionApiData.nutritionPlans as NutritionPlan[])
      : [];

    const loadedFollows: UserFollow[] = Array.isArray(followsRes?.data)
      ? (followsRes.data as UserFollow[])
      : [];
    const viewsByStatus = new Map<string, string[]>();
    if (Array.isArray(statusViewsRes?.data)) {
      for (const v of statusViewsRes.data as { status_id: string; viewer_id: string }[]) {
        const list = viewsByStatus.get(v.status_id) || [];
        if (!list.includes(v.viewer_id)) list.push(v.viewer_id);
        viewsByStatus.set(v.status_id, list);
      }
    }
    const nowIso = new Date().toISOString();
    const loadedStatuses: UserStatus[] = Array.isArray(statusesRes?.data)
      ? (statusesRes.data as Array<{
          id: string;
          author_id: string;
          author_role: "coach" | "student";
          kind: "image" | "text";
          media_url?: string | null;
          caption?: string | null;
          tag?: StatusTag | null;
          bg_style?: StatusBgStyle | null;
          visibility?: StatusVisibility | null;
          created_at: string;
          expires_at: string;
        }>)
          .filter((s) => s.expires_at > nowIso)
          .map((s) => {
            const isSelf = s.author_id === user.id;
            const dirCoach = builtDirectoryCoaches.find((c) => c.id === s.author_id);
            const relStudent = studentsList.find((st) => st.student_id === s.author_id);
            const authorName = isSelf
              ? builtProfile.full_name
              : dirCoach?.full_name ||
                (resolvedCoachProfile.id === s.author_id ? resolvedCoachProfile.full_name : undefined) ||
                relStudent?.invited_name ||
                (s.author_role === "coach" ? "Coach" : "Alumno");
            const authorAvatar = isSelf
              ? builtProfile.avatar_url
              : dirCoach?.avatar_url ||
                (resolvedCoachProfile.id === s.author_id ? resolvedCoachProfile.avatar_url : undefined) ||
                relStudent?.avatar_url;
            return {
              id: s.id,
              author_id: s.author_id,
              author_name: authorName,
              author_avatar: authorAvatar,
              author_role: s.author_role,
              kind: s.kind,
              media_url: s.media_url || undefined,
              caption: s.caption || undefined,
              tag: s.tag || undefined,
              bg_style: s.bg_style || "emerald",
              visibility: s.visibility || "linked_connections",
              created_at: s.created_at,
              expires_at: s.expires_at,
              viewer_ids: viewsByStatus.get(s.id) || [],
            };
          })
      : [];

    setState((prev) => {
      const enrichedWorkouts: WorkoutPlan[] = loadedWorkouts.map((w) => ({
        ...w,
        days: w.days.map((d) => ({
          ...d,
          exercises: d.exercises.map((ex) => {
            const libMatch = prev.exerciseLibrary.find(
              (lib) =>
                (ex.exercise_library_id && lib.id === ex.exercise_library_id) ||
                lib.name.toLowerCase() === ex.name.toLowerCase()
            );
            if (!libMatch) return ex;
            return {
              ...ex,
              instructions: ex.instructions || libMatch.instructions,
              primary_muscles: ex.primary_muscles || libMatch.primary_muscles,
              secondary_muscles:
                ex.secondary_muscles || libMatch.secondary_muscles,
              frames: ex.frames || libMatch.frames,
              frame_interval_ms:
                ex.frame_interval_ms || libMatch.frame_interval_ms,
              animation_key: ex.animation_key || libMatch.animation_key,
              media_type: libMatch.frames
                ? "sequence"
                : ex.media_type || libMatch.media_type,
            };
          }),
        })),
      }));

      return {
        ...emptyRealState,
        exerciseLibrary: prev.exerciseLibrary,
        coachProfile: resolvedCoachProfile,
        studentProfile:
          userRole === "student" ? builtProfile : emptyRealState.studentProfile,
        coachCertifications:
          userRole === "coach"
            ? allCerts.filter((c) => c.coach_id === user.id)
            : allCerts,
        directoryCoaches: builtDirectoryCoaches,
        coachInquiries: (inquiriesRes.data || []) as CoachInquiry[],
        students: studentsList,
        studentRecords: recordsList,
        subscriptionPlans:
          userRole === "coach"
            ? allPlans.filter((p) => p.coach_id === user.id)
            : linkedCoachId
            ? allPlans.filter((p) => p.coach_id === linkedCoachId)
            : [],
        studentGoals: (goalsRes.data || []) as StudentGoal[],
        assessments: (assessmentsRes.data || []) as BodyAssessment[],
        workouts: enrichedWorkouts,
        follows: loadedFollows,
        statuses: loadedStatuses,
        nutritionPlans: loadedNutritionPlans,
        appointments: mappedAppointments,
        notifications: (notificationsRes.data || []) as AppNotification[],
        workoutLogs: Array.isArray(workoutLogsApiData?.sessionLogs)
          ? (workoutLogsApiData.sessionLogs as WorkoutSessionLog[])
          : (logsRes.data || [])
              .filter((l) => !l.workout_exercise_id)
              .map((l) => ({
                id: l.id,
                student_id: l.student_id,
                workout_day_id: l.workout_day_id,
                workout_day_title: l.workout_day_title || l.notes || "Sesión completada",
                completed_date: l.completed_date,
                status: l.status || "completed",
                exercises_completed: l.completed_sets || 1,
                total_exercises: l.total_exercises || l.completed_sets || 1,
                created_at: l.created_at,
              })),
        exerciseProgressLogs: Array.isArray(workoutLogsApiData?.exerciseLogs)
          ? (workoutLogsApiData.exerciseLogs as ExerciseProgressLog[])
          : [],
        completedExercises:
          workoutLogsApiData?.todayCompletedExercises &&
          typeof workoutLogsApiData.todayCompletedExercises === "object"
            ? (workoutLogsApiData.todayCompletedExercises as Record<string, boolean>)
            : {},
        completedSetsByExercise:
          workoutLogsApiData?.todayCompletedSets &&
          typeof workoutLogsApiData.todayCompletedSets === "object"
            ? (workoutLogsApiData.todayCompletedSets as Record<string, number[]>)
            : {},
        exerciseLoads:
          workoutLogsApiData?.exerciseLoads &&
          typeof workoutLogsApiData.exerciseLoads === "object"
            ? (workoutLogsApiData.exerciseLoads as Record<string, string>)
            : {},
        completedMeals:
          workoutLogsApiData?.todayCompletedMeals &&
          typeof workoutLogsApiData.todayCompletedMeals === "object"
            ? (workoutLogsApiData.todayCompletedMeals as Record<string, boolean>)
            : {},
      };
    });
    setHydrated(true);

    // Si es alumno y tiene invitaciones pending_signup sin vincular, auto-vincular en segundo plano
    if (
      userRole === "student" &&
      studentsList.some(
        (s) =>
          !s.student_id &&
          (s.invite_status === "pending_signup" || s.invite_status === "pending")
      )
    ) {
      fetch("/api/students/accept-invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ autoLinkByEmail: true }),
      })
        .then((r) => r.json())
        .then((res) => {
          if (res?.autoLinked > 0) {
            loadRealUserData();
          }
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (isDemoMode) {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<AppState>;
          setState((prev) => ({ ...prev, ...parsed }));
        }
      } catch {
        // ignore storage errors
      } finally {
        setHydrated(true);
      }
      return;
    }

    // Real Supabase Mode: never load fake demo students!
    loadRealUserData();
    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadRealUserData();
    });
    return () => subscription.unsubscribe();
  }, [isDemoMode, loadRealUserData]);

  // Only persist to localStorage in Demo Mode
  useEffect(() => {
    if (!hydrated || !isDemoMode) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state, hydrated, isDemoMode]);

  const pushNotification = (input: {
    user_id: string;
    title: string;
    message: string;
    type: NotificationType;
  }) => {
    const notif: AppNotification = {
      id: uid("notif"),
      user_id: input.user_id,
      title: input.title,
      message: input.message,
      type: input.type,
      is_read: false,
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      notifications: [notif, ...prev.notifications],
    }));

    if (!isDemoMode) {
      const supabase = createClient();
      supabase
        .from("notifications")
        .insert({
          user_id: input.user_id,
          title: input.title,
          message: input.message,
          type: input.type,
        })
        .then(({ error }) => {
          if (error) console.error("[pushNotification] error:", error.message);
        });
    }
  };

  const inviteStudent: AppContextValue["inviteStudent"] = ({
    name,
    email,
    phone,
    planId,
    planName,
    price,
    durationDays,
    goal,
    goals,
    status,
    record,
    initialMeasurements,
    skipDbInsert,
  }) => {
    const today = new Date().toISOString().split("T")[0];
    const matchedPlan = state.subscriptionPlans.find((p) => p.id === planId);
    const expires = addDaysToDate(
      today,
      matchedPlan?.duration_days || durationDays || 30
    );
    const coachId = authUserId || state.coachProfile.id;
    const normalizedGoals =
      goals && goals.length > 0
        ? goals
        : goal?.trim()
        ? [goal.trim()]
        : ["Recomposición corporal"];
    const relationId = uid("rel");
    const inviteToken = uid("tok");
    const resolvedStatus: InviteStatus = status || "pending_signup";
    const cleanEmail = email.trim().toLowerCase();

    const relation: CoachStudentRelation = {
      id: relationId,
      coach_id: coachId,
      student_id: null,
      plan_id: matchedPlan?.id || null,
      invited_name: name.trim(),
      invited_email: cleanEmail,
      invited_phone: phone?.trim() || undefined,
      phone: phone?.trim() || undefined,
      invite_token: inviteToken,
      invite_status: resolvedStatus,
      initial_goals: normalizedGoals,
      subscription_status: "trial",
      subscription_plan_name:
        matchedPlan?.name || planName || "Asesoría sin paquete",
      subscription_price: matchedPlan?.price ?? price ?? 0,
      subscription_started_at: today,
      expires_at: expires,
      next_billing_date: expires,
      fitness_goal: normalizedGoals.join(" · "),
      created_at: new Date().toISOString(),
    };

    const nowIso = new Date().toISOString();
    const newRecord: CoachStudentRecord = {
      id: uid("rec"),
      coach_student_id: relationId,
      coach_id: coachId,
      student_id: null,
      invited_email: cleanEmail,
      phone: phone?.trim() || undefined,
      goals: normalizedGoals,
      has_injuries: Boolean(record?.has_injuries),
      injuries_detail: record?.injuries_detail?.trim() || undefined,
      has_chronic_conditions: Boolean(record?.has_chronic_conditions),
      chronic_conditions_detail:
        record?.chronic_conditions_detail?.trim() || undefined,
      takes_medications: Boolean(record?.takes_medications),
      medications_detail: record?.medications_detail?.trim() || undefined,
      allergies: record?.allergies?.trim() || undefined,
      current_supplements: record?.current_supplements?.trim() || undefined,
      gym_experience: record?.gym_experience || undefined,
      available_days_per_week: record?.available_days_per_week || undefined,
      session_duration_hours: record?.session_duration_hours || undefined,
      initial_coach_notes: record?.initial_coach_notes?.trim() || undefined,
      initial_measurements: initialMeasurements || null,
      initial_assessment_materialized: false,
      created_at: nowIso,
      updated_at: nowIso,
    };

    setState((prev) => ({
      ...prev,
      students: [relation, ...prev.students],
      studentRecords: [newRecord, ...prev.studentRecords],
    }));

    if (!isDemoMode && coachId && !skipDbInsert) {
      const supabase = createClient();
      supabase
        .from("coach_students")
        .insert({
          coach_id: coachId,
          plan_id: matchedPlan?.id || null,
          invited_name: relation.invited_name,
          invited_email: cleanEmail,
          invited_phone: phone?.trim() || null,
          invite_token: relation.invite_token,
          invite_status: resolvedStatus,
          initial_goals: normalizedGoals,
          subscription_status: "trial",
          subscription_plan_name: relation.subscription_plan_name,
          subscription_price: relation.subscription_price,
          subscription_started_at: today,
          expires_at: expires,
          next_billing_date: expires,
        })
        .then(() => loadRealUserData());
    }

    return relation;
  };

  const updateStudentRecord: AppContextValue["updateStudentRecord"] = (
    coachStudentId,
    patch
  ) => {
    const nowIso = new Date().toISOString();
    const targetRel = state.students.find((s) => s.id === coachStudentId);
    const coachId = authUserId || state.coachProfile.id;

    setState((prev) => {
      const exists = prev.studentRecords.some(
        (r) => r.coach_student_id === coachStudentId
      );
      const nextRecords = exists
        ? prev.studentRecords.map((r) =>
            r.coach_student_id === coachStudentId
              ? { ...r, ...patch, updated_at: nowIso }
              : r
          )
        : [
            {
              id: uid("rec"),
              coach_student_id: coachStudentId,
              coach_id: coachId,
              student_id: targetRel?.student_id || null,
              invited_email: targetRel?.invited_email || "",
              goals: patch.goals || targetRel?.initial_goals || [],
              has_injuries: Boolean(patch.has_injuries),
              has_chronic_conditions: Boolean(patch.has_chronic_conditions),
              takes_medications: Boolean(patch.takes_medications),
              ...patch,
              created_at: nowIso,
              updated_at: nowIso,
            } as CoachStudentRecord,
            ...prev.studentRecords,
          ];

      const nextStudents = patch.goals
        ? prev.students.map((s) =>
            s.id === coachStudentId
              ? {
                  ...s,
                  initial_goals: patch.goals,
                  fitness_goal: patch.goals?.join(" · ") || s.fitness_goal,
                }
              : s
          )
        : prev.students;

      return {
        ...prev,
        studentRecords: nextRecords,
        students: nextStudents,
      };
    });

    if (!isDemoMode && coachId && targetRel) {
      const existingRec = state.studentRecords.find(
        (r) => r.coach_student_id === coachStudentId
      );
      const merged = { ...existingRec, ...patch };
      const supabase = createClient();
      supabase
        .from("coach_student_records")
        .upsert(
          {
            coach_student_id: coachStudentId,
            coach_id: coachId,
            student_id: targetRel.student_id,
            invited_email: targetRel.invited_email,
            phone: merged.phone ?? targetRel.phone ?? null,
            goals: merged.goals ?? targetRel.initial_goals ?? [],
            has_injuries: Boolean(merged.has_injuries),
            injuries_detail: merged.injuries_detail ?? null,
            has_chronic_conditions: Boolean(merged.has_chronic_conditions),
            chronic_conditions_detail: merged.chronic_conditions_detail ?? null,
            takes_medications: Boolean(merged.takes_medications),
            medications_detail: merged.medications_detail ?? null,
            allergies: merged.allergies ?? null,
            current_supplements: merged.current_supplements ?? null,
            gym_experience: merged.gym_experience ?? null,
            available_days_per_week: merged.available_days_per_week ?? null,
            session_duration_hours: merged.session_duration_hours ?? null,
            initial_coach_notes: merged.initial_coach_notes ?? null,
            updated_at: nowIso,
          },
          { onConflict: "coach_student_id" }
        )
        .then(({ error }) => {
          if (error) console.error("[updateStudentRecord] error:", error.message);
        });

      // Sincronizar también objetivos y teléfono a coach_students para mantener coherencia tras recarga
      const csPatch: Record<string, unknown> = { updated_at: nowIso };
      if (patch.goals !== undefined) csPatch.initial_goals = patch.goals;
      if (patch.phone !== undefined) csPatch.invited_phone = patch.phone || null;
      if (Object.keys(csPatch).length > 1) {
        supabase
          .from("coach_students")
          .update(csPatch)
          .eq("id", coachStudentId)
          .then(({ error }) => {
            if (error)
              console.error("[updateStudentRecord->coach_students] error:", error.message);
          });
      }
    }
  };

  const acceptCoachInvite = async (
    relationIdOrToken: string
  ): Promise<boolean> => {
    if (!isDemoMode) {
      try {
        const isUuid =
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            relationIdOrToken
          );
        const res = await fetch("/api/students/accept-invite", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            isUuid
              ? { relationId: relationIdOrToken, action: "accept" }
              : { token: relationIdOrToken, action: "accept" }
          ),
        });
        if (!res.ok) return false;
        await loadRealUserData();
        return true;
      } catch {
        return false;
      }
    }

    // Demo mode
    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === relationIdOrToken || s.invite_token === relationIdOrToken
          ? {
              ...s,
              student_id: s.student_id || prev.studentProfile.id,
              invite_status: "active",
              subscription_status:
                s.subscription_status === "trial"
                  ? "active"
                  : s.subscription_status,
            }
          : s
      ),
      notifications: prev.notifications.map((n) =>
        n.type === "coach_invite" &&
        (n.metadata?.relation_id === relationIdOrToken ||
          n.metadata?.invite_token === relationIdOrToken)
          ? { ...n, is_read: true }
          : n
      ),
    }));
    return true;
  };

  const declineCoachInvite = async (
    relationIdOrToken: string
  ): Promise<boolean> => {
    if (!isDemoMode) {
      try {
        const isUuid =
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            relationIdOrToken
          );
        const res = await fetch("/api/students/accept-invite", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            isUuid
              ? { relationId: relationIdOrToken, action: "decline" }
              : { token: relationIdOrToken, action: "decline" }
          ),
        });
        if (!res.ok) return false;
        await loadRealUserData();
        return true;
      } catch {
        return false;
      }
    }

    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === relationIdOrToken || s.invite_token === relationIdOrToken
          ? { ...s, invite_status: "inactive", ended_at: new Date().toISOString() }
          : s
      ),
      notifications: prev.notifications.map((n) =>
        n.type === "coach_invite" &&
        (n.metadata?.relation_id === relationIdOrToken ||
          n.metadata?.invite_token === relationIdOrToken)
          ? { ...n, is_read: true }
          : n
      ),
    }));
    return true;
  };

  const activateInvitedStudent = (token: string, fullName?: string) => {
    let found = false;
    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) => {
        if (s.invite_token === token || s.invited_email === token) {
          found = true;
          return {
            ...s,
            student_id: s.student_id || uid("student"),
            invited_name: fullName || s.invited_name,
            invite_status: "active",
            subscription_status:
              s.subscription_status === "trial" ? "active" : s.subscription_status,
          };
        }
        return s;
      }),
    }));
    return found;
  };

  const updateStudentSubscription: AppContextValue["updateStudentSubscription"] = (
    relationId,
    updates
  ) => {
    let targetStudentId: string | null = null;
    setState((prev) => {
      const updated = prev.students.map((s) => {
        if (s.id === relationId) {
          targetStudentId = s.student_id;
          return {
            ...s,
            ...updates,
            expires_at: updates.expires_at || updates.next_billing_date,
          };
        }
        return s;
      });
      return { ...prev, students: updated };
    });

    if (!isDemoMode) {
      const supabase = createClient();
      supabase
        .from("coach_students")
        .update({
          plan_id: updates.plan_id ?? undefined,
          subscription_status: updates.subscription_status,
          subscription_plan_name: updates.subscription_plan_name,
          subscription_price: updates.subscription_price,
          subscription_started_at: updates.subscription_started_at,
          expires_at: updates.expires_at || updates.next_billing_date,
          next_billing_date: updates.next_billing_date,
          updated_at: new Date().toISOString(),
        })
        .eq("id", relationId)
        .then(({ error }) => {
          if (error)
            console.error("[updateStudentSubscription] error:", error.message);
        });
    }

    if (targetStudentId) {
      pushNotification({
        user_id: targetStudentId,
        title: "Suscripción actualizada",
        message: `Tu plan "${updates.subscription_plan_name}" está activo hasta el ${updates.expires_at || updates.next_billing_date}.`,
        type: "subscription",
      });
    }
  };

  const assignSubscriptionPlanToStudent = (
    relationId: string,
    planId: string,
    startDate?: string
  ) => {
    const plan = state.subscriptionPlans.find((p) => p.id === planId);
    if (!plan) return;
    const nowLocal = new Date();
    const localToday = `${nowLocal.getFullYear()}-${String(
      nowLocal.getMonth() + 1
    ).padStart(2, "0")}-${String(nowLocal.getDate()).padStart(2, "0")}`;
    const start = startDate || localToday;
    const expires = addDaysToDate(start, plan.duration_days);

    updateStudentSubscription(relationId, {
      plan_id: plan.id,
      subscription_status: "active",
      subscription_plan_name: plan.name,
      subscription_price: plan.price,
      subscription_started_at: start,
      expires_at: expires,
      next_billing_date: expires,
    });
  };

  const addSubscriptionPlan: AppContextValue["addSubscriptionPlan"] = (plan) => {
    const coachId = authUserId || state.coachProfile.id;
    const caps = getPlanCapabilities(state.coachProfile.saas_plan_tier);
    const activeCount = state.subscriptionPlans.filter((p) => p.is_active).length;
    if (
      caps.maxSubscriptionPackages !== null &&
      activeCount >= caps.maxSubscriptionPackages
    ) {
      return state.subscriptionPlans[0] || {
        ...plan,
        coach_id: coachId,
        id: uid("plan-blocked"),
        created_at: new Date().toISOString(),
      };
    }
    const created: CoachSubscriptionPlan = {
      ...plan,
      coach_id: coachId,
      id: uid("plan"),
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      subscriptionPlans: [...prev.subscriptionPlans, created],
    }));

    if (!isDemoMode && coachId) {
      const supabase = createClient();
      supabase
        .from("coach_subscription_plans")
        .insert({
          coach_id: coachId,
          name: plan.name,
          description: plan.description,
          price: plan.price,
          duration_days: plan.duration_days,
          includes_nutrition: plan.includes_nutrition,
          includes_workouts: plan.includes_workouts,
          coaching_mode: plan.coaching_mode,
          includes_assessments: plan.includes_assessments,
          is_active: true,
        })
        .then(() => loadRealUserData());
    }

    return created;
  };

  const updateSubscriptionPlan: AppContextValue["updateSubscriptionPlan"] = (
    planId,
    patch
  ) => {
    setState((prev) => ({
      ...prev,
      subscriptionPlans: prev.subscriptionPlans.map((p) =>
        p.id === planId ? { ...p, ...patch } : p
      ),
      students: prev.students.map((s) =>
        s.plan_id === planId && s.invite_status !== "finalizado"
          ? {
              ...s,
              ...(patch.name !== undefined
                ? { subscription_plan_name: patch.name }
                : {}),
              ...(patch.price !== undefined
                ? { subscription_price: patch.price }
                : {}),
            }
          : s
      ),
      directoryCoaches: prev.directoryCoaches.map((c) => ({
        ...c,
        plans: c.plans.map((p) => (p.id === planId ? { ...p, ...patch } : p)),
      })),
    }));

    if (!isDemoMode) {
      const supabase = createClient();
      supabase
        .from("coach_subscription_plans")
        .update(patch)
        .eq("id", planId)
        .then(({ error }) => {
          if (error)
            console.error("[updateSubscriptionPlan] error:", error.message);
        });

      // Mantener fuente única de verdad en alumnos activos vinculados a este paquete
      if (patch.name !== undefined || patch.price !== undefined) {
        const studentSync: Record<string, unknown> = {
          updated_at: new Date().toISOString(),
        };
        if (patch.name !== undefined)
          studentSync.subscription_plan_name = patch.name;
        if (patch.price !== undefined)
          studentSync.subscription_price = patch.price;
        supabase
          .from("coach_students")
          .update(studentSync)
          .eq("plan_id", planId)
          .neq("invite_status", "finalizado")
          .then(({ error }) => {
            if (error)
              console.error(
                "[updateSubscriptionPlan->coach_students] error:",
                error.message
              );
          });
      }
    }
  };

  const deleteSubscriptionPlan = (planId: string) => {
    setState((prev) => ({
      ...prev,
      subscriptionPlans: prev.subscriptionPlans.filter((p) => p.id !== planId),
    }));
    if (!isDemoMode) {
      const supabase = createClient();
      supabase
        .from("coach_subscription_plans")
        .delete()
        .eq("id", planId)
        .then(({ error }) => {
          if (error) console.error("[deleteSubscriptionPlan] error:", error.message);
        });
    }
  };

  const endStudentCoaching: AppContextValue["endStudentCoaching"] = (
    relationId,
    reason
  ) => {
    const endedAt = new Date().toISOString();
    const trimmedReason = reason?.trim() || null;
    const target = state.students.find((s) => s.id === relationId);

    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === relationId
          ? {
              ...s,
              invite_status: "finalizado",
              subscription_status: "expired",
              ended_at: endedAt,
              end_reason: trimmedReason,
            }
          : s
      ),
    }));

    if (target?.student_id) {
      pushNotification({
        user_id: target.student_id,
        title: "Asesoramiento finalizado",
        message:
          "Tu Coach cerró el seguimiento activo. Tu cuenta y todo tu historial de medidas y progreso siguen intactos en tu perfil.",
        type: "subscription",
      });
    }

    if (!isDemoMode) {
      const supabase = createClient();
      supabase
        .from("coach_students")
        .update({
          invite_status: "finalizado",
          subscription_status: "expired",
          ended_at: endedAt,
          end_reason: trimmedReason,
        })
        .eq("id", relationId)
        .then(({ error }) => {
          if (error) {
            // Fallback si la migración SQL de 'finalizado'/ended_at aún no se ejecuta
            supabase
              .from("coach_students")
              .update({
                invite_status: "inactive",
                subscription_status: "expired",
              })
              .eq("id", relationId)
              .then(() => {});
          }
        });
    }
  };

  const requestPlanUpgrade = (
    studentId: string,
    targetPlan: CoachSubscriptionPlan
  ) => {
    const targetCoachId = targetPlan.coach_id || state.coachProfile.id;
    const studentName = state.studentProfile.full_name || "Un alumno";
    if (targetCoachId) {
      pushNotification({
        user_id: targetCoachId,
        title: `Solicitud de cambio a ${targetPlan.name}`,
        message: `${studentName} solicitó actualizar su paquete a ${targetPlan.name} ($${targetPlan.price} / ${targetPlan.duration_days} días).`,
        type: "subscription",
      });
    }
    pushNotification({
      user_id: studentId,
      title: `Solicitud enviada: ${targetPlan.name}`,
      message: `Enviamos tu solicitud a tu Coach para actualizar a ${targetPlan.name} ($${targetPlan.price} / ${targetPlan.duration_days} días).`,
      type: "subscription",
    });
  };

  const updateStudentGoal: AppContextValue["updateStudentGoal"] = (goal) => {
    const updated: StudentGoal = {
      ...goal,
      updated_at: new Date().toISOString(),
    };
    setState((prev) => {
      const exists = prev.studentGoals.some(
        (g) => g.student_id === goal.student_id
      );
      return {
        ...prev,
        studentGoals: exists
          ? prev.studentGoals.map((g) =>
              g.student_id === goal.student_id ? updated : g
            )
          : [...prev.studentGoals, updated],
        studentProfile:
          prev.studentProfile.id === goal.student_id
            ? { ...prev.studentProfile, fitness_goal: goal.primary_goal }
            : prev.studentProfile,
        students: prev.students.map((s) =>
          s.student_id === goal.student_id
            ? { ...s, fitness_goal: goal.primary_goal }
            : s
        ),
      };
    });

    if (!isDemoMode && goal.student_id) {
      const supabase = createClient();
      supabase
        .from("student_goals")
        .upsert(
          {
            student_id: goal.student_id,
            primary_goal: goal.primary_goal,
            priority_zones: goal.priority_zones,
            target_weight_kg: goal.target_weight_kg ?? null,
            days_per_week: goal.days_per_week,
            limitations_or_injuries: goal.limitations_or_injuries ?? null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "student_id" }
        )
        .then(({ error }) => {
          if (error) console.error("[updateStudentGoal] error:", error.message);
        });
    }
  };

  const addExerciseToLibrary: AppContextValue["addExerciseToLibrary"] = (ex) => {
    const created: ExerciseLibraryItem = {
      ...ex,
      id: uid("lib"),
    };
    setState((prev) => ({
      ...prev,
      exerciseLibrary: [created, ...prev.exerciseLibrary],
    }));
    if (typeof window !== "undefined") {
      try {
        const key = "migymbrou_custom_exercises_v1";
        const existingRaw = window.localStorage.getItem(key);
        const existing: ExerciseLibraryItem[] = existingRaw
          ? JSON.parse(existingRaw)
          : [];
        window.localStorage.setItem(
          key,
          JSON.stringify([created, ...existing.filter((e) => e.id !== created.id)].slice(0, 80))
        );
      } catch {
        // Ignore storage quota errors
      }
    }
    return created;
  };

  const addAssessment: AppContextValue["addAssessment"] = (
    assessment,
    notifyStudent = true
  ) => {
    // Si el alumno registra su propio avance, conservar el coach_id del coach asignado (nunca pisarlo con el ID del alumno)
    const activeRelForStudent =
      authUserRole === "student"
        ? state.students.find(
            (s) =>
              s.student_id === assessment.student_id &&
              s.invite_status === "active"
          ) || state.students.find((s) => s.student_id === assessment.student_id)
        : undefined;
    const coachId =
      authUserRole === "student"
        ? assessment.coach_id ||
          activeRelForStudent?.coach_id ||
          state.coachProfile.id ||
          assessment.student_id
        : authUserId || assessment.coach_id;

    // Defensa en profundidad: máximo 1 evaluación antropométrica al mes por alumno en Plan Free
    if (authUserRole !== "student") {
      const caps = getPlanCapabilities(state.coachProfile.saas_plan_tier);
      if (caps.maxAssessmentsPerStudentPerMonth !== null) {
        const monthKey = (
          assessment.assessment_date || getLocalIsoDate()
        ).slice(0, 7);
        const existingThisMonthList = state.assessments.filter(
          (a) =>
            a.student_id === assessment.student_id &&
            (!coachId || a.coach_id === coachId) &&
            a.assessment_date.slice(0, 7) === monthKey
        );
        if (existingThisMonthList.length >= caps.maxAssessmentsPerStudentPerMonth) {
          return existingThisMonthList[0] || {
            ...assessment,
            coach_id: coachId,
            id: uid("assess-blocked"),
            created_at: new Date().toISOString(),
          };
        }
      }
    }

    const newAssess: BodyAssessment = {
      ...assessment,
      coach_id: coachId,
      id: uid("assess"),
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      assessments: [...prev.assessments, newAssess],
    }));

    if (!isDemoMode && coachId) {
      const supabase = createClient();
      supabase
        .from("body_assessments")
        .insert({
          student_id: assessment.student_id,
          coach_id: coachId,
          assessment_date: assessment.assessment_date,
          weight_kg: assessment.weight_kg,
          height_cm: assessment.height_cm,
          body_fat_percentage: assessment.body_fat_percentage,
          muscle_mass_kg: assessment.muscle_mass_kg,
          chest_cm: assessment.chest_cm,
          back_width_cm: assessment.back_width_cm,
          waist_cm: assessment.waist_cm,
          abdomen_cm: assessment.abdomen_cm,
          hip_cm: assessment.hip_cm,
          bicep_left_cm: assessment.bicep_left_cm,
          bicep_right_cm: assessment.bicep_right_cm,
          thigh_left_cm: assessment.thigh_left_cm,
          thigh_right_cm: assessment.thigh_right_cm,
          calf_cm: assessment.calf_cm,
          coach_analysis_notes: assessment.coach_analysis_notes,
          goal_tag: assessment.goal_tag,
          progress_photos: assessment.progress_photos || [],
        })
        .select("id")
        .single()
        .then(({ data, error }) => {
          if (error) {
            console.error("[addAssessment] error:", error.message);
          } else if (data?.id) {
            setState((prev) => ({
              ...prev,
              assessments: prev.assessments.map((a) =>
                a.id === newAssess.id ? { ...a, id: data.id } : a
              ),
            }));
          }
        });
    }

    if (notifyStudent) {
      pushNotification({
        user_id: assessment.student_id,
        title: "Nueva evaluación física y análisis",
        message: `Tu coach registró nuevas medidas (${assessment.weight_kg} kg) y comentarios personalizados.`,
        type: "assessment",
      });
    }
    return newAssess;
  };

  const addWorkoutPlan: AppContextValue["addWorkoutPlan"] = (plan) => {
    const coachId = authUserId || plan.coach_id;
    const tempId = uid("workout");
    const created: WorkoutPlan = {
      ...plan,
      coach_id: coachId,
      id: tempId,
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      workouts: [
        created,
        ...prev.workouts.map((w) =>
          plan.student_id &&
          w.student_id === plan.student_id &&
          w.coach_id === coachId
            ? { ...w, is_active: false }
            : w
        ),
      ],
    }));

    if (!isDemoMode) {
      fetch("/api/workouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: created.title,
          description: created.description,
          goal: created.goal,
          level: created.level,
          start_date: created.start_date ?? null,
          end_date: created.end_date ?? null,
          student_id: created.student_id,
          is_template: created.is_template,
          is_active: created.is_active,
          days: created.days,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((res) => {
          if (res?.workout?.id) {
            const persisted = res.workout as WorkoutPlan;
            setState((prev) => ({
              ...prev,
              workouts: prev.workouts.map((w) =>
                w.id === tempId
                  ? {
                      ...persisted,
                      days: persisted.days.map((d, dIdx) => ({
                        ...d,
                        exercises: d.exercises.map((ex, eIdx) => {
                          const orig = created.days[dIdx]?.exercises[eIdx];
                          return orig
                            ? {
                                ...orig,
                                id: ex.id,
                                workout_day_id: ex.workout_day_id,
                              }
                            : ex;
                        }),
                      })),
                    }
                  : w
              ),
            }));
          }
        })
        .catch((err) => console.error("[addWorkoutPlan] error:", err));
    } else if (plan.student_id) {
      pushNotification({
        user_id: plan.student_id,
        title: "Nueva rutina visual asignada",
        message: `Ya tienes disponible "${plan.title}" en tu app.`,
        type: "workout",
      });
    }
    return created;
  };

  const updateWorkoutPlan: AppContextValue["updateWorkoutPlan"] = (
    workoutId,
    plan
  ) => {
    setState((prev) => ({
      ...prev,
      workouts: prev.workouts.map((w) =>
        w.id === workoutId
          ? {
              ...w,
              ...plan,
              id: workoutId,
              created_at: w.created_at,
            }
          : w
      ),
    }));

    if (!isDemoMode) {
      fetch("/api/workouts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: workoutId,
          title: plan.title,
          description: plan.description,
          goal: plan.goal,
          level: plan.level,
          start_date: plan.start_date ?? null,
          end_date: plan.end_date ?? null,
          is_active: plan.is_active,
          days: plan.days,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((res) => {
          if (res?.workout?.id) {
            const persisted = res.workout as WorkoutPlan;
            setState((prev) => ({
              ...prev,
              workouts: prev.workouts.map((w) =>
                w.id === workoutId
                  ? {
                      ...persisted,
                      days: persisted.days.map((d, dIdx) => ({
                        ...d,
                        exercises: d.exercises.map((ex, eIdx) => {
                          const orig = plan.days[dIdx]?.exercises[eIdx];
                          return orig
                            ? {
                                ...orig,
                                id: ex.id,
                                workout_day_id: ex.workout_day_id,
                              }
                            : ex;
                        }),
                      })),
                    }
                  : w
              ),
            }));
          }
        })
        .catch((err) => console.error("[updateWorkoutPlan] error:", err));
    }
  };

  const deleteWorkoutPlan: AppContextValue["deleteWorkoutPlan"] = (
    workoutId
  ) => {
    setState((prev) => ({
      ...prev,
      workouts: prev.workouts.filter((w) => w.id !== workoutId),
    }));

    if (!isDemoMode) {
      fetch(`/api/workouts?id=${encodeURIComponent(workoutId)}`, {
        method: "DELETE",
      }).catch((err) => console.error("[deleteWorkoutPlan] error:", err));
    }
  };

  const assignWorkoutToStudent = (templateId: string, studentId: string) => {
    const template = state.workouts.find((w) => w.id === templateId);
    if (!template) return;
    const coachId = authUserId || template.coach_id;
    const clonedId = uid("workout");
    const cloned: WorkoutPlan = {
      ...template,
      coach_id: coachId,
      id: clonedId,
      student_id: studentId,
      is_template: false,
      title: template.title.replace(/^Plantilla:\s*/i, ""),
      is_active: true,
      created_at: new Date().toISOString(),
      days: template.days.map((d) => {
        const dayId = uid("day");
        return {
          ...d,
          id: dayId,
          workout_id: clonedId,
          exercises: d.exercises.map((e) => ({
            ...e,
            id: uid("ex"),
            workout_day_id: dayId,
          })),
        };
      }),
    };
    setState((prev) => ({
      ...prev,
      workouts: [
        cloned,
        ...prev.workouts.map((w) =>
          w.student_id === studentId && w.coach_id === coachId
            ? { ...w, is_active: false }
            : w
        ),
      ],
    }));

    if (!isDemoMode) {
      fetch("/api/workouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: cloned.title,
          description: cloned.description,
          goal: cloned.goal,
          level: cloned.level,
          start_date: cloned.start_date ?? null,
          end_date: cloned.end_date ?? null,
          student_id: studentId,
          is_template: false,
          is_active: true,
          days: cloned.days,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((res) => {
          if (res?.workout?.id) {
            const persisted = res.workout as WorkoutPlan;
            setState((prev) => ({
              ...prev,
              workouts: prev.workouts.map((w) =>
                w.id === clonedId
                  ? {
                      ...persisted,
                      days: persisted.days.map((d, dIdx) => ({
                        ...d,
                        exercises: d.exercises.map((ex, eIdx) => {
                          const orig = cloned.days[dIdx]?.exercises[eIdx];
                          return orig
                            ? {
                                ...orig,
                                id: ex.id,
                                workout_day_id: ex.workout_day_id,
                              }
                            : ex;
                        }),
                      })),
                    }
                  : w
              ),
            }));
          }
        })
        .catch((err) => console.error("[assignWorkoutToStudent] error:", err));
    } else {
      pushNotification({
        user_id: studentId,
        title: "Rutina actualizada por tu Coach",
        message: `Se te asignó la rutina "${cloned.title}". ¡A entrenar!`,
        type: "workout",
      });
    }
  };

  const logWorkoutCompleted: AppContextValue["logWorkoutCompleted"] = async (
    input
  ) => {
    const today =
      input.completed_date ||
      getTimeZoneIsoDate(new Date(), "America/Mexico_City");
    const logStatus =
      input.exercises_completed >= Math.max(input.total_exercises, 1)
        ? "completed"
        : "partial";
    const tempId = uid("wlog");
    const optimisticLog: WorkoutSessionLog = {
      id: tempId,
      student_id: input.student_id,
      workout_id: input.workout_id,
      workout_title: input.workout_title,
      workout_day_id: input.workout_day_id,
      workout_day_title: input.workout_day_title,
      completed_date: today,
      status: logStatus,
      exercises_completed: input.exercises_completed,
      total_exercises: Math.max(input.total_exercises, 1),
      completed_sets_total: input.completed_sets_total,
      created_at: new Date().toISOString(),
    };

    setState((prev) => {
      const filtered = prev.workoutLogs.filter(
        (l) =>
          !(
            l.student_id === input.student_id &&
            l.completed_date === today &&
            l.workout_day_id === input.workout_day_id
          )
      );
      return {
        ...prev,
        workoutLogs: [optimisticLog, ...filtered],
      };
    });

    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        input.workout_day_id
      );

    if (isDemoMode || !isUuid) {
      // Demo mode: also create local Coach notification
      const activeRel = stateRef.current.students.find(
        (s) =>
          s.student_id === input.student_id && s.invite_status === "active"
      );
      const targetCoachId = activeRel?.coach_id || stateRef.current.coachProfile.id;
      if (targetCoachId && targetCoachId !== input.student_id) {
        pushNotification({
          user_id: targetCoachId,
          title: `${stateRef.current.studentProfile.full_name || "Tu alumno"} concluyó su rutina`,
          message: `${stateRef.current.studentProfile.full_name || "Tu alumno"} completó "${input.workout_title || "Rutina"} · ${input.workout_day_title}" el ${today} (${input.exercises_completed}/${Math.max(input.total_exercises, 1)} ejercicios).`,
          type: "workout",
        });
      }
      return {
        ok: true,
        log: optimisticLog,
        coachNotified: Boolean(targetCoachId && targetCoachId !== input.student_id),
      };
    }

    try {
      const res = await fetch("/api/workout-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "complete_session",
          completed_date: today,
          workout_id: input.workout_id,
          workout_title: input.workout_title,
          workout_day_id: input.workout_day_id,
          workout_day_title: input.workout_day_title,
          exercises_completed: input.exercises_completed,
          total_exercises: Math.max(input.total_exercises, 1),
          completed_sets_total: input.completed_sets_total,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        log?: WorkoutSessionLog;
        coachNotified?: boolean;
        error?: string;
      };

      if (!res.ok || !payload.ok) {
        const errMsg =
          payload.error || "No se pudo guardar la rutina en el servidor.";
        console.error("[logWorkoutCompleted] server error:", errMsg);
        return { ok: false, log: optimisticLog, error: errMsg };
      }

      const persistedLog = payload.log || optimisticLog;
      setState((prev) => ({
        ...prev,
        workoutLogs: prev.workoutLogs.map((l) =>
          l.id === tempId ? persistedLog : l
        ),
      }));

      return {
        ok: true,
        log: persistedLog,
        coachNotified: Boolean(payload.coachNotified),
      };
    } catch (err) {
      console.error("[logWorkoutCompleted] network error:", err);
      return {
        ok: false,
        log: optimisticLog,
        error: "Error de conexión al guardar la rutina.",
      };
    }
  };

  const addNutritionPlan: AppContextValue["addNutritionPlan"] = (plan) => {
    const coachId = authUserId || plan.coach_id;
    const tempId = uid("diet");
    const created: NutritionPlan = {
      ...plan,
      coach_id: coachId,
      id: tempId,
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      nutritionPlans: [
        created,
        ...prev.nutritionPlans.map((n) =>
          plan.student_id &&
          n.student_id === plan.student_id &&
          n.coach_id === coachId
            ? { ...n, is_active: false }
            : n
        ),
      ],
    }));

    if (!isDemoMode) {
      fetch("/api/nutrition", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: created.title,
          notes: created.notes,
          image_url: created.image_url,
          daily_calories: created.daily_calories,
          protein_g: created.protein_g,
          carbs_g: created.carbs_g,
          fats_g: created.fats_g,
          water_liters: created.water_liters,
          student_id: created.student_id,
          is_template: created.is_template,
          is_active: created.is_active,
          meals: created.meals,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((res) => {
          if (res?.nutritionPlan?.id) {
            const persisted = res.nutritionPlan as NutritionPlan;
            setState((prev) => ({
              ...prev,
              nutritionPlans: prev.nutritionPlans.map((n) =>
                n.id === tempId ? persisted : n
              ),
            }));
          }
        })
        .catch((err) => console.error("[addNutritionPlan] error:", err));
    } else if (plan.student_id) {
      pushNotification({
        user_id: plan.student_id,
        title: "Nuevo plan nutricional",
        message: `Tu coach actualizó tu dieta: "${plan.title}" (${plan.daily_calories} kcal).`,
        type: "diet",
      });
    }
    return created;
  };

  const assignNutritionToStudent = (templateId: string, studentId: string) => {
    const template = state.nutritionPlans.find((n) => n.id === templateId);
    if (!template) return;
    const coachId = authUserId || template.coach_id;
    const clonedId = uid("diet");
    const cloned: NutritionPlan = {
      ...template,
      coach_id: coachId,
      id: clonedId,
      student_id: studentId,
      is_template: false,
      title: template.title.replace(/^Plantilla:\s*/i, ""),
      is_active: true,
      created_at: new Date().toISOString(),
      meals: template.meals.map((m) => ({
        ...m,
        id: uid("meal"),
        nutrition_plan_id: clonedId,
      })),
    };
    setState((prev) => ({
      ...prev,
      nutritionPlans: [
        cloned,
        ...prev.nutritionPlans.map((n) =>
          n.student_id === studentId && n.coach_id === coachId
            ? { ...n, is_active: false }
            : n
        ),
      ],
    }));

    if (!isDemoMode) {
      fetch("/api/nutrition", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: cloned.title,
          notes: cloned.notes,
          image_url: cloned.image_url,
          daily_calories: cloned.daily_calories,
          protein_g: cloned.protein_g,
          carbs_g: cloned.carbs_g,
          fats_g: cloned.fats_g,
          water_liters: cloned.water_liters,
          student_id: studentId,
          is_template: false,
          is_active: true,
          meals: cloned.meals,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((res) => {
          if (res?.nutritionPlan?.id) {
            const persisted = res.nutritionPlan as NutritionPlan;
            setState((prev) => ({
              ...prev,
              nutritionPlans: prev.nutritionPlans.map((n) =>
                n.id === clonedId ? persisted : n
              ),
            }));
          }
        })
        .catch((err) => console.error("[assignNutritionToStudent] error:", err));
    } else {
      pushNotification({
        user_id: studentId,
        title: "Dieta actualizada",
        message: `Se te asignó "${cloned.title}" (${cloned.daily_calories} kcal diarias).`,
        type: "diet",
      });
    }
  };

  const addAppointment: AppContextValue["addAppointment"] = (apt) => {
    const coachId = authUserId || apt.coach_id;
    const created: Appointment = {
      ...apt,
      coach_id: coachId,
      id: uid("apt"),
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      appointments: [created, ...prev.appointments],
    }));

    if (!isDemoMode && coachId) {
      const supabase = createClient();
      supabase
        .from("appointments")
        .insert({
          coach_id: coachId,
          student_id: apt.student_id,
          title: apt.title,
          scheduled_at: apt.scheduled_at,
          location_or_link: apt.location_or_link,
          status: apt.status,
          notes: apt.notes,
        })
        .select("id")
        .single()
        .then(({ data, error }) => {
          if (error) {
            console.error("[addAppointment] error:", error.message);
          } else if (data?.id) {
            setState((prev) => ({
              ...prev,
              appointments: prev.appointments.map((a) =>
                a.id === created.id ? { ...a, id: data.id } : a
              ),
            }));
          }
        });
    }

    pushNotification({
      user_id: apt.student_id,
      title: "Nueva cita agendada",
      message: `${apt.title} — ${new Date(apt.scheduled_at).toLocaleString("es-MX", {
        dateStyle: "medium",
        timeStyle: "short",
      })}.`,
      type: "appointment",
    });
    return created;
  };

  const updateAppointmentStatus = (id: string, status: AppointmentStatus) => {
    setState((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) =>
        a.id === id ? { ...a, status } : a
      ),
    }));
    if (!isDemoMode) {
      const supabase = createClient();
      supabase
        .from("appointments")
        .update({ status })
        .eq("id", id)
        .then(({ error }) => {
          if (error) console.error("[updateAppointmentStatus] error:", error.message);
        });
    }
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id ? { ...n, is_read: true } : n
      ),
    }));
    if (!isDemoMode) {
      const supabase = createClient();
      supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", id)
        .then(({ error }) => {
          if (error) console.error("[markNotificationRead] error:", error.message);
        });
    }
  };

  const markAllNotificationsRead = (userId: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.user_id === userId ? { ...n, is_read: true } : n
      ),
    }));
    if (!isDemoMode) {
      const supabase = createClient();
      supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", userId)
        .then(({ error }) => {
          if (error) console.error("[markAllNotificationsRead] error:", error.message);
        });
    }
  };

  const resolveExerciseMeta = (
    exerciseId: string,
    meta?: { workoutDayId?: string; exerciseName?: string; dateIso?: string }
  ) => {
    let dayId = meta?.workoutDayId;
    let exName = meta?.exerciseName;
    if (!dayId || !exName) {
      for (const w of stateRef.current.workouts) {
        for (const d of w.days) {
          const found = d.exercises.find((e) => e.id === exerciseId);
          if (found) {
            dayId = dayId || d.id;
            exName = exName || found.name;
            break;
          }
        }
        if (dayId && exName) break;
      }
    }
    const dateIso =
      meta?.dateIso || getTimeZoneIsoDate(new Date(), "America/Mexico_City");
    return { workoutDayId: dayId, exerciseName: exName || "Ejercicio", dateIso };
  };

  const syncExerciseProgressToServer = (payload: {
    exerciseId: string;
    workoutDayId?: string;
    exerciseName: string;
    dateIso: string;
    completedSetsList: number[];
    weightUsed: string;
    isCompleted: boolean;
  }) => {
    const studentId = authUserId || stateRef.current.studentProfile.id;
    // Keep exerciseProgressLogs up-to-date in memory for Progress view
    if (studentId && payload.workoutDayId) {
      setState((prev) => {
        const existingIdx = prev.exerciseProgressLogs.findIndex(
          (l) =>
            l.student_id === studentId &&
            l.workout_exercise_id === payload.exerciseId &&
            l.completed_date === payload.dateIso
        );
        const updatedEntry: ExerciseProgressLog = {
          id:
            existingIdx >= 0
              ? prev.exerciseProgressLogs[existingIdx].id
              : uid("exlog"),
          student_id: studentId,
          workout_day_id: payload.workoutDayId!,
          workout_exercise_id: payload.exerciseId,
          exercise_name: payload.exerciseName,
          completed_date: payload.dateIso,
          completed_sets: payload.completedSetsList.length,
          completed_sets_list: payload.completedSetsList,
          weight_used: payload.weightUsed || undefined,
          is_completed: payload.isCompleted,
          created_at: new Date().toISOString(),
        };
        const nextList =
          existingIdx >= 0
            ? prev.exerciseProgressLogs.map((l, i) =>
                i === existingIdx ? updatedEntry : l
              )
            : [updatedEntry, ...prev.exerciseProgressLogs];
        return { ...prev, exerciseProgressLogs: nextList };
      });
    }

    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (
      isDemoMode ||
      !payload.workoutDayId ||
      !uuidRegex.test(payload.workoutDayId) ||
      !uuidRegex.test(payload.exerciseId)
    ) {
      return;
    }

    fetch("/api/workout-logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "upsert_exercise_progress",
        completed_date: payload.dateIso,
        workout_day_id: payload.workoutDayId,
        workout_exercise_id: payload.exerciseId,
        exercise_name: payload.exerciseName,
        completed_sets_list: payload.completedSetsList,
        weight_used: payload.weightUsed,
        is_completed: payload.isCompleted,
      }),
    })
      .then(async (res) => {
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          console.error(
            "[syncExerciseProgressToServer] error:",
            err?.error || res.statusText
          );
        }
      })
      .catch((err) =>
        console.error("[syncExerciseProgressToServer] network error:", err)
      );
  };

  const toggleExerciseComplete: AppContextValue["toggleExerciseComplete"] = (
    exerciseId,
    meta
  ) => {
    const nextDone = !stateRef.current.completedExercises[exerciseId];
    const currentSets = stateRef.current.completedSetsByExercise[exerciseId] || [];
    const currentWeight = stateRef.current.exerciseLoads[exerciseId] || "";
    const resolved = resolveExerciseMeta(exerciseId, meta);

    setState((prev) => ({
      ...prev,
      completedExercises: {
        ...prev.completedExercises,
        [exerciseId]: nextDone,
      },
    }));

    syncExerciseProgressToServer({
      exerciseId,
      workoutDayId: resolved.workoutDayId,
      exerciseName: resolved.exerciseName,
      dateIso: resolved.dateIso,
      completedSetsList: currentSets,
      weightUsed: currentWeight,
      isCompleted: nextDone,
    });
  };

  const toggleExerciseSet: AppContextValue["toggleExerciseSet"] = (
    exerciseId,
    setNum,
    totalSets,
    meta
  ) => {
    const currentSets =
      stateRef.current.completedSetsByExercise[exerciseId] || [];
    const nextSets = currentSets.includes(setNum)
      ? currentSets.filter((n) => n !== setNum)
      : [...currentSets, setNum].sort((a, b) => a - b);
    const currentDone = Boolean(stateRef.current.completedExercises[exerciseId]);
    const nextDone =
      nextSets.length >= Math.max(1, totalSets) ? true : currentDone;
    const currentWeight = stateRef.current.exerciseLoads[exerciseId] || "";
    const resolved = resolveExerciseMeta(exerciseId, meta);

    setState((prev) => ({
      ...prev,
      completedSetsByExercise: {
        ...prev.completedSetsByExercise,
        [exerciseId]: nextSets,
      },
      completedExercises:
        nextDone !== currentDone
          ? { ...prev.completedExercises, [exerciseId]: nextDone }
          : prev.completedExercises,
    }));

    syncExerciseProgressToServer({
      exerciseId,
      workoutDayId: resolved.workoutDayId,
      exerciseName: resolved.exerciseName,
      dateIso: resolved.dateIso,
      completedSetsList: nextSets,
      weightUsed: currentWeight,
      isCompleted: nextDone,
    });
  };

  const toggleMealComplete = (mealId: string) => {
    const nextCompleted = !stateRef.current.completedMeals[mealId];
    setState((prev) => ({
      ...prev,
      completedMeals: {
        ...prev.completedMeals,
        [mealId]: nextCompleted,
      },
    }));

    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!isDemoMode && uuidRegex.test(mealId)) {
      const todayIso = getTimeZoneIsoDate(new Date(), "America/Mexico_City");
      fetch("/api/workout-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_meal",
          meal_item_id: mealId,
          meal_completed: nextCompleted,
          completed_date: todayIso,
        }),
      })
        .then(async (res) => {
          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            console.error("[toggleMealComplete] error:", err?.error || res.statusText);
          }
        })
        .catch((err) => console.error("[toggleMealComplete] network error:", err));
    }
  };

  const updateCoachProfile = (updates: Partial<Profile>) => {
    setState((prev) => {
      const updatedCoach = { ...prev.coachProfile, ...updates };
      return {
        ...prev,
        coachProfile: updatedCoach,
        directoryCoaches: prev.directoryCoaches.map((c) =>
          c.id === updatedCoach.id ? { ...c, ...updates } : c
        ),
      };
    });
    if (!isDemoMode && authUserId) {
      const supabase = createClient();
      supabase
        .from("profiles")
        .update(updates)
        .eq("id", authUserId)
        .then(({ error }) => {
          if (error) console.error("[updateProfile] error:", error.message);
        });
    }
  };

  const updateStudentProfile = (updates: Partial<Profile>) => {
    setState((prev) => ({
      ...prev,
      studentProfile: { ...prev.studentProfile, ...updates },
      students: prev.students.map((s) =>
        s.student_id === prev.studentProfile.id
          ? {
              ...s,
              invited_name: updates.full_name ?? s.invited_name,
              avatar_url: updates.avatar_url ?? s.avatar_url,
              phone: updates.phone ?? s.phone,
              gender: updates.gender ?? s.gender,
            }
          : s
      ),
    }));
    if (!isDemoMode && authUserId) {
      const supabase = createClient();
      supabase
        .from("profiles")
        .update(updates)
        .eq("id", authUserId)
        .then(({ error }) => {
          if (error) console.error("[updateProfile] error:", error.message);
        });
    }
  };

  const addCoachCertification: AppContextValue["addCoachCertification"] = (
    cert
  ) => {
    const coachId = authUserId || cert.coach_id || state.coachProfile.id;
    const created: CoachCertification = {
      ...cert,
      coach_id: coachId,
      id: uid("cert"),
      is_verified: true,
      uploaded_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      coachCertifications: [created, ...prev.coachCertifications],
      directoryCoaches: prev.directoryCoaches.map((c) =>
        c.id === coachId
          ? { ...c, certifications: [created, ...c.certifications] }
          : c
      ),
    }));
    if (!isDemoMode && coachId) {
      const supabase = createClient();
      supabase
        .from("coach_certifications")
        .insert({
          coach_id: coachId,
          title: created.title,
          institution: created.institution,
          issue_year: created.issue_year,
          credential_id: created.credential_id,
          category: created.category,
          file_name: created.file_name,
          file_url: created.file_url,
          file_type: created.file_type,
          file_size_bytes: created.file_size_bytes,
          is_verified: true,
        })
        .select("id")
        .single()
        .then(({ data, error }) => {
          if (error) {
            console.error("[addCoachCertification] error:", error.message);
          } else if (data?.id) {
            setState((prev) => ({
              ...prev,
              coachCertifications: prev.coachCertifications.map((c) =>
                c.id === created.id ? { ...c, id: data.id } : c
              ),
              directoryCoaches: prev.directoryCoaches.map((coach) =>
                coach.id === coachId
                  ? {
                      ...coach,
                      certifications: coach.certifications.map((c) =>
                        c.id === created.id ? { ...c, id: data.id } : c
                      ),
                    }
                  : coach
              ),
            }));
          }
        });
    }
    return created;
  };

  const deleteCoachCertification = (certId: string) => {
    setState((prev) => ({
      ...prev,
      coachCertifications: prev.coachCertifications.filter(
        (c) => c.id !== certId
      ),
      directoryCoaches: prev.directoryCoaches.map((coach) => ({
        ...coach,
        certifications: coach.certifications.filter((c) => c.id !== certId),
      })),
    }));
    if (!isDemoMode) {
      const supabase = createClient();
      supabase
        .from("coach_certifications")
        .delete()
        .eq("id", certId)
        .then(({ error }) => {
          if (error) console.error("[deleteCoachCertification] error:", error.message);
        });
    }
  };

  const submitIdentityVerification: AppContextValue["submitIdentityVerification"] =
    (input) => {
      const now = new Date().toISOString();
      const approveNow = Boolean(input.autoApproveDemo && isDemoMode);
      const updates: Partial<Profile> = {
        identity_document_type: input.documentType,
        identity_document_url: input.documentUrl,
        identity_document_name: input.documentName,
        verification_status: approveNow ? "verified" : "pending",
        is_verified_identity: approveNow,
        verified_at: approveNow ? now : undefined,
        verification_notes: approveNow
          ? "Identidad validada correctamente como persona real."
          : "Documento enviado y en espera de validación.",
      };

      if (input.role === "coach") {
        updateCoachProfile(updates);
      } else {
        setState((prev) => ({
          ...prev,
          studentProfile: { ...prev.studentProfile, ...updates },
          students: prev.students.map((s) =>
            s.student_id === prev.studentProfile.id
              ? {
                  ...s,
                  identity_document_type: input.documentType,
                  identity_document_url: input.documentUrl,
                  identity_document_name: input.documentName,
                  verification_status: approveNow ? "verified" : "pending",
                  is_verified_identity: approveNow,
                  verified_at: approveNow ? now : undefined,
                  verification_notes: updates.verification_notes,
                }
              : s
          ),
        }));
        if (!isDemoMode && authUserId) {
          const supabase = createClient();
          supabase
            .from("profiles")
            .update(updates)
            .eq("id", authUserId)
            .then(({ error }) => {
              if (error)
                console.error(
                  "[submitIdentityVerification:student] error:",
                  error.message
                );
            });
        }
      }
    };

  const reviewStudentVerification: AppContextValue["reviewStudentVerification"] =
    (studentId, decision, notes) => {
      const now = new Date().toISOString();
      const isVerified = decision === "verified";
      const noteText =
        notes ||
        (isVerified
          ? "Tu identidad como persona real fue verificada por tu Coach."
          : "Necesitamos una foto más clara de tu identificación para completar la verificación.");

      setState((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.student_id === studentId || s.id === studentId
            ? {
                ...s,
                is_verified_identity: isVerified,
                verification_status: decision,
                verified_at: isVerified ? now : undefined,
                verification_notes: noteText,
              }
            : s
        ),
        studentProfile:
          prev.studentProfile.id === studentId
            ? {
                ...prev.studentProfile,
                is_verified_identity: isVerified,
                verification_status: decision,
                verified_at: isVerified ? now : undefined,
                verification_notes: noteText,
              }
            : prev.studentProfile,
      }));

      if (!isDemoMode) {
        const supabase = createClient();
        supabase
          .from("profiles")
          .update({
            is_verified_identity: isVerified,
            verification_status: decision,
            verified_at: isVerified ? now : null,
            verification_notes: noteText,
          })
          .eq("id", studentId)
          .then(({ error }) => {
            if (error) console.error("[reviewStudentVerification] error:", error.message);
          });
      }

      pushNotification({
        user_id: studentId,
        title: isVerified
          ? "¡Identidad Verificada!"
          : "Revisión de Verificación",
        message: noteText,
        type: "verification",
      });
    };

  const sendCoachInquiry: AppContextValue["sendCoachInquiry"] = (input) => {
    const created: CoachInquiry = {
      ...input,
      id: uid("inq"),
      status: "pending",
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      coachInquiries: [created, ...prev.coachInquiries],
    }));

    if (!isDemoMode) {
      const supabase = createClient();
      supabase
        .from("coach_inquiries")
        .insert({
          coach_id: input.coach_id,
          student_id: input.student_id || authUserId || null,
          student_name: input.student_name,
          student_email: input.student_email,
          student_is_verified: input.student_is_verified,
          goal: input.goal,
          preferred_plan_name: input.preferred_plan_name,
          message: input.message,
          status: "pending",
        })
        .then(({ error }) => {
          if (error) console.error("[sendCoachInquiry] error:", error.message);
        });
    }

    pushNotification({
      user_id: input.coach_id,
      title: "Nueva solicitud de alumno",
      message: `${input.student_name}${input.student_is_verified ? " (Persona Verificada)" : ""} solicita entrenar contigo: "${input.goal}".`,
      type: "inquiry",
    });

    return created;
  };

  const respondToCoachInquiry: AppContextValue["respondToCoachInquiry"] = (
    inquiryId,
    decision
  ) => {
    const inquiry = state.coachInquiries.find((i) => i.id === inquiryId);
    setState((prev) => ({
      ...prev,
      coachInquiries: prev.coachInquiries.map((i) =>
        i.id === inquiryId ? { ...i, status: decision } : i
      ),
    }));

    if (!isDemoMode) {
      const supabase = createClient();
      supabase
        .from("coach_inquiries")
        .update({ status: decision })
        .eq("id", inquiryId)
        .then(({ error }) => {
          if (error)
            console.error("[respondToCoachInquiry] error:", error.message);
        });
    }

    if (inquiry && decision === "accepted") {
      const matchedPlan =
        state.subscriptionPlans.find(
          (p) => p.name === inquiry.preferred_plan_name
        ) || state.subscriptionPlans[0];

      const exists = state.students.some(
        (s) =>
          s.invited_email.toLowerCase() === inquiry.student_email.toLowerCase()
      );
      if (!exists) {
        const created = inviteStudent({
          name: inquiry.student_name,
          email: inquiry.student_email,
          planId: matchedPlan?.id,
          planName: matchedPlan?.name || inquiry.preferred_plan_name || "Plan Oro",
          price: matchedPlan?.price ?? 1200,
          goal: inquiry.goal,
        });
        if (inquiry.student_is_verified) {
          setState((prev) => ({
            ...prev,
            students: prev.students.map((s) =>
              s.id === created.id
                ? {
                    ...s,
                    is_verified_identity: true,
                    verification_status: "verified",
                    verified_at: new Date().toISOString(),
                  }
                : s
            ),
          }));
        }
      }
    }
  };

  const resetDemoData = () => {
    if (!isDemoMode) return;
    setState(demoInitialState);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const signOut = async () => {
    if (!isDemoMode) {
      const supabase = createClient();
      await supabase.auth.signOut();
      setAuthUserId(null);
      setAuthUserRole(null);
      setState(emptyRealState);
    }
  };

  const completeOnboarding = (role: "coach" | "student", skipped = false) => {
    const now = new Date().toISOString();
    const userKey = authUserId || (role === "coach" ? state.coachProfile.id : state.studentProfile.id) || "local";
    try {
      localStorage.setItem(
        `migymbrou_onboarding_v2_${role}_${userKey}`,
        JSON.stringify({ completed: true, skipped, completed_at: now })
      );
    } catch {
      // ignore storage errors
    }

    const updates: Partial<Profile> = {
      has_completed_onboarding: true,
      onboarding_completed: true,
      onboarding_completed_at: now,
      onboarding_skipped: skipped,
    };

    if (role === "coach") {
      updateCoachProfile(updates);
    } else {
      updateStudentProfile(updates);
    }
  };

  const resetOnboarding = (role: "coach" | "student") => {
    // Abre el tutorial de forma explícita SIN borrar la persistencia de primera vez
    setManualTourTrigger({ role, nonce: Date.now() });
  };

  const submitUserReport: AppContextValue["submitUserReport"] = async (input) => {
    const reporter =
      authUserRole === "student" ? state.studentProfile : state.coachProfile;
    const created: UserReport = {
      id: uid("rep"),
      reporter_id: authUserId || reporter.id || undefined,
      reported_user_id: input.reported_user_id,
      reporter_name: reporter.full_name || "Usuario",
      reported_user_name: input.reported_user_name,
      reported_role: input.reported_role,
      category: input.category,
      description: input.description,
      status: "pendiente",
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      userReports: [created, ...prev.userReports],
    }));

    if (!isDemoMode) {
      try {
        const res = await fetch("/api/reports", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        return res.ok;
      } catch {
        return false;
      }
    }
    return true;
  };

  const updateReportStatus: AppContextValue["updateReportStatus"] = (
    reportId,
    status,
    adminNotes
  ) => {
    setState((prev) => ({
      ...prev,
      userReports: prev.userReports.map((r) =>
        r.id === reportId
          ? {
              ...r,
              status,
              admin_notes: adminNotes ?? r.admin_notes,
              resolved_at:
                status === "resuelto" || status === "descartado"
                  ? new Date().toISOString()
                  : r.resolved_at,
            }
          : r
      ),
    }));
  };

  const issueSanction: AppContextValue["issueSanction"] = (input) => {
    const expiresAt =
      input.sanction_type === "temporary_suspension" && input.duration_days
        ? new Date(
            Date.now() + input.duration_days * 24 * 60 * 60 * 1000
          ).toISOString()
        : undefined;
    const created: UserSanction = {
      id: uid("sanc"),
      user_id: input.user_id,
      user_name: input.user_name,
      user_role: input.user_role,
      sanction_type: input.sanction_type,
      reason: input.reason,
      duration_days: input.duration_days,
      expires_at: expiresAt,
      is_active: true,
      created_at: new Date().toISOString(),
    };
    const nextAccountStatus =
      input.sanction_type === "warning"
        ? "warned"
        : input.sanction_type === "temporary_suspension"
        ? "suspended"
        : "banned";

    setState((prev) => ({
      ...prev,
      userSanctions: [created, ...prev.userSanctions],
      coachProfile:
        prev.coachProfile.id === input.user_id
          ? {
              ...prev.coachProfile,
              account_status: nextAccountStatus,
              suspension_reason: input.reason,
              suspended_until: expiresAt,
            }
          : prev.coachProfile,
      studentProfile:
        prev.studentProfile.id === input.user_id
          ? {
              ...prev.studentProfile,
              account_status: nextAccountStatus,
              suspension_reason: input.reason,
              suspended_until: expiresAt,
            }
          : prev.studentProfile,
    }));
  };

  const liftSanction: AppContextValue["liftSanction"] = (sanctionId) => {
    const target = state.userSanctions.find((s) => s.id === sanctionId);
    setState((prev) => ({
      ...prev,
      userSanctions: prev.userSanctions.map((s) =>
        s.id === sanctionId
          ? { ...s, is_active: false, lifted_at: new Date().toISOString() }
          : s
      ),
      coachProfile:
        target && prev.coachProfile.id === target.user_id
          ? {
              ...prev.coachProfile,
              account_status: "active",
              suspension_reason: undefined,
              suspended_until: undefined,
            }
          : prev.coachProfile,
      studentProfile:
        target && prev.studentProfile.id === target.user_id
          ? {
              ...prev.studentProfile,
              account_status: "active",
              suspension_reason: undefined,
              suspended_until: undefined,
            }
          : prev.studentProfile,
    }));
  };

  const updateCoachSaasPlan = (tier: SaasPlanTier) => {
    const plan = getSaasPlanById(tier);
    updateCoachProfile({
      saas_plan_tier: tier,
      saas_student_limit: plan.studentLimit,
    });
  };

  const setExerciseLoad: AppContextValue["setExerciseLoad"] = (
    exerciseId,
    load,
    meta
  ) => {
    setState((prev) => ({
      ...prev,
      exerciseLoads: {
        ...prev.exerciseLoads,
        [exerciseId]: load,
      },
    }));

    const existingTimer = loadDebounceTimersRef.current[exerciseId];
    if (existingTimer) clearTimeout(existingTimer);
    loadDebounceTimersRef.current[exerciseId] = setTimeout(() => {
      const resolved = resolveExerciseMeta(exerciseId, meta);
      const currentSets =
        stateRef.current.completedSetsByExercise[exerciseId] || [];
      const currentDone = Boolean(
        stateRef.current.completedExercises[exerciseId]
      );
      syncExerciseProgressToServer({
        exerciseId,
        workoutDayId: resolved.workoutDayId,
        exerciseName: resolved.exerciseName,
        dateIso: resolved.dateIso,
        completedSetsList: currentSets,
        weightUsed: load,
        isCompleted: currentDone,
      });
    }, 550);
  };

  const refreshData = async () => {
    if (!isDemoMode) {
      await loadRealUserData();
    }
  };

  // ============================================================================
  // Social Follow System (Coach <-> Alumno) & 24h Temporary Statuses
  // ============================================================================
  const resolveActorId = (actorRole?: "coach" | "student") => {
    if (!isDemoMode && authUserId) return authUserId;
    if (actorRole === "coach") return state.coachProfile.id || "coach-1";
    if (actorRole === "student") return state.studentProfile.id || "student-1";
    return authUserRole === "coach"
      ? state.coachProfile.id || "coach-1"
      : state.studentProfile.id || "student-1";
  };

  const toggleFollow = (
    targetUserId: string,
    actorRole?: "coach" | "student"
  ) => {
    const followerId = resolveActorId(actorRole);
    if (!followerId || !targetUserId || followerId === targetUserId) return;

    const existing = state.follows.find(
      (f) => f.follower_id === followerId && f.following_id === targetUserId
    );

    if (existing) {
      setState((prev) => ({
        ...prev,
        follows: prev.follows.filter(
          (f) => !(f.follower_id === followerId && f.following_id === targetUserId)
        ),
      }));
      if (!isDemoMode && authUserId) {
        const supabase = createClient();
        supabase
          .from("user_follows")
          .delete()
          .eq("follower_id", authUserId)
          .eq("following_id", targetUserId)
          .then(({ error }) => {
            if (error) console.error("[unfollow] error:", error.message);
          });
      }
      return;
    }

    const created: UserFollow = {
      id: uid("fol"),
      follower_id: followerId,
      following_id: targetUserId,
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      follows: [created, ...prev.follows],
    }));
    if (!isDemoMode && authUserId) {
      const supabase = createClient();
      supabase
        .from("user_follows")
        .insert({
          follower_id: authUserId,
          following_id: targetUserId,
        })
        .then(({ error }) => {
          if (error) console.error("[follow] error:", error.message);
        });
    }
  };

  const isFollowing = (targetUserId: string, viewerId?: string) => {
    const uidCheck = viewerId || resolveActorId();
    if (!uidCheck || !targetUserId) return false;
    return state.follows.some(
      (f) => f.follower_id === uidCheck && f.following_id === targetUserId
    );
  };

  const getFollowerCount = (userId: string) => {
    if (!userId) return 0;
    return state.follows.filter((f) => f.following_id === userId).length;
  };

  const getFollowingCount = (userId: string) => {
    if (!userId) return 0;
    return state.follows.filter((f) => f.follower_id === userId).length;
  };

  const createStatus: AppContextValue["createStatus"] = (input) => {
    const authorProfile =
      input.role === "coach" ? state.coachProfile : state.studentProfile;
    const authorId =
      (!isDemoMode && authUserId) ||
      authorProfile.id ||
      (input.role === "coach" ? "coach-1" : "student-1");
    const now = new Date();
    const expires = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const localId = uid("st");
    const resolvedVisibility: StatusVisibility =
      input.visibility || "linked_connections";
    const created: UserStatus = {
      id: localId,
      author_id: authorId,
      author_name:
        authorProfile.full_name || (input.role === "coach" ? "Coach" : "Alumno"),
      author_avatar: authorProfile.avatar_url,
      author_role: input.role,
      kind: input.kind,
      media_url: input.media_url,
      caption: input.caption?.trim() || undefined,
      tag: input.tag,
      bg_style: input.bg_style || "emerald",
      visibility: resolvedVisibility,
      created_at: now.toISOString(),
      expires_at: expires.toISOString(),
      viewer_ids: [authorId],
    };

    setState((prev) => ({
      ...prev,
      statuses: [
        created,
        ...prev.statuses.filter((s) => s.expires_at > now.toISOString()),
      ],
    }));

    if (!isDemoMode && authUserId) {
      const supabase = createClient();
      supabase
        .from("user_statuses")
        .insert({
          author_id: authUserId,
          author_role: input.role,
          kind: input.kind,
          media_url: input.media_url || null,
          caption: input.caption?.trim() || null,
          tag: input.tag || null,
          bg_style: input.bg_style || "emerald",
          visibility: resolvedVisibility,
          expires_at: expires.toISOString(),
        })
        .select("id")
        .single()
        .then(({ data, error }) => {
          if (error) {
            console.error("[createStatus] error:", error.message);
            return;
          }
          if (data?.id) {
            setState((prev) => ({
              ...prev,
              statuses: prev.statuses.map((s) =>
                s.id === localId ? { ...s, id: data.id } : s
              ),
            }));
          }
        });
    }

    return created;
  };

  const updateStatusVisibility = (
    statusId: string,
    visibility: StatusVisibility
  ) => {
    setState((prev) => ({
      ...prev,
      statuses: prev.statuses.map((s) =>
        s.id === statusId ? { ...s, visibility } : s
      ),
    }));
    if (!isDemoMode && authUserId && !statusId.startsWith("st-")) {
      const supabase = createClient();
      supabase
        .from("user_statuses")
        .update({ visibility })
        .eq("id", statusId)
        .eq("author_id", authUserId)
        .then(({ error }) => {
          if (error) console.error("[updateStatusVisibility] error:", error.message);
        });
    }
  };

  const deleteStatus = (statusId: string) => {
    setState((prev) => ({
      ...prev,
      statuses: prev.statuses.filter((s) => s.id !== statusId),
    }));
    if (!isDemoMode && authUserId && !statusId.startsWith("st-")) {
      const supabase = createClient();
      supabase
        .from("user_statuses")
        .delete()
        .eq("id", statusId)
        .eq("author_id", authUserId)
        .then(({ error }) => {
          if (error) console.error("[deleteStatus] error:", error.message);
        });
    }
  };

  const markStatusViewed = (statusId: string, viewerId?: string) => {
    const uidCheck = viewerId || resolveActorId();
    if (!uidCheck || !statusId) return;
    setState((prev) => ({
      ...prev,
      statuses: prev.statuses.map((s) => {
        if (s.id !== statusId) return s;
        if (s.viewer_ids.includes(uidCheck)) return s;
        return { ...s, viewer_ids: [...s.viewer_ids, uidCheck] };
      }),
    }));
    if (!isDemoMode && authUserId && !statusId.startsWith("st-")) {
      const supabase = createClient();
      supabase
        .from("user_status_views")
        .upsert(
          { status_id: statusId, viewer_id: authUserId },
          { onConflict: "status_id,viewer_id", ignoreDuplicates: true }
        )
        .then(({ error }) => {
          if (error) console.error("[statusView] error:", error.message);
        });
    }
  };

  const acceptCurrentLegalTerms = async (
    role: "coach" | "student",
    context = "app_gate"
  ): Promise<boolean> => {
    const acceptedAt = new Date().toISOString();
    const legalPatch = {
      terms_accepted_at: acceptedAt,
      terms_version: CURRENT_TERMS_VERSION,
      privacy_version: CURRENT_PRIVACY_VERSION,
      privacy_accepted_at: acceptedAt,
    };

    const targetUid =
      authUserId ||
      (role === "coach" ? state.coachProfile.id : state.studentProfile.id);

    if (isDemoMode || !authUserId) {
      saveLocalLegalAcceptance(targetUid);
      setState((prev) => ({
        ...prev,
        coachProfile:
          role === "coach"
            ? { ...prev.coachProfile, ...legalPatch }
            : prev.coachProfile,
        studentProfile:
          role === "student"
            ? { ...prev.studentProfile, ...legalPatch }
            : prev.studentProfile,
      }));
      return true;
    }

    try {
      const res = await fetch("/api/legal/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          terms_version: CURRENT_TERMS_VERSION,
          privacy_version: CURRENT_PRIVACY_VERSION,
          acceptance_context: context,
        }),
      });
      if (!res.ok) return false;
      saveLocalLegalAcceptance(targetUid);
      setState((prev) => ({
        ...prev,
        coachProfile:
          role === "coach"
            ? { ...prev.coachProfile, ...legalPatch }
            : prev.coachProfile,
        studentProfile:
          role === "student"
            ? { ...prev.studentProfile, ...legalPatch }
            : prev.studentProfile,
      }));
      return true;
    } catch {
      return false;
    }
  };

  return (
    <AppContext.Provider
      value={{
        ...state,
        hydrated,
        isDemoMode,
        authUserId,
        authUserRole,
        manualTourTrigger,
        completeOnboarding,
        resetOnboarding,
        updateCoachSaasPlan,
        setExerciseLoad,
        toggleExerciseSet,
        submitUserReport,
        updateReportStatus,
        issueSanction,
        liftSanction,
        refreshData,
        inviteStudent,
        updateStudentRecord,
        acceptCoachInvite,
        declineCoachInvite,
        activateInvitedStudent,
        updateStudentSubscription,
        assignSubscriptionPlanToStudent,
        addSubscriptionPlan,
        updateSubscriptionPlan,
        deleteSubscriptionPlan,
        endStudentCoaching,
        requestPlanUpgrade,
        updateStudentGoal,
        addExerciseToLibrary,
        addAssessment,
        addWorkoutPlan,
        updateWorkoutPlan,
        deleteWorkoutPlan,
        assignWorkoutToStudent,
        logWorkoutCompleted,
        addNutritionPlan,
        assignNutritionToStudent,
        addAppointment,
        updateAppointmentStatus,
        pushNotification,
        markNotificationRead,
        markAllNotificationsRead,
        toggleExerciseComplete,
        toggleMealComplete,
        updateCoachProfile,
        updateStudentProfile,
        addCoachCertification,
        deleteCoachCertification,
        submitIdentityVerification,
        reviewStudentVerification,
        sendCoachInquiry,
        respondToCoachInquiry,
        toggleFollow,
        isFollowing,
        getFollowerCount,
        getFollowingCount,
        createStatus,
        updateStatusVisibility,
        deleteStatus,
        markStatusViewed,
        acceptCurrentLegalTerms,
        resetDemoData,
        signOut,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
