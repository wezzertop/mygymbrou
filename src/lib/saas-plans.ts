export type SaasPlanTier = "free" | "base" | "pro" | "studio";
export type ActiveSaasPlanTier = "free" | "pro" | "studio";

export interface SaasPlanConfig {
  id: ActiveSaasPlanTier;
  name: string;
  badge?: string;
  priceMxn: number;
  priceLabel: string;
  period: string;
  maxPriceMxn?: number;
  studentLimit: number | null; // null = alumnos ilimitados en todos los planes
  studentLimitLabel: string;
  coachLimitLabel?: string;
  description: string;
  features: string[];
  excludedFeatures: string[];
  featured: boolean;
  ctaLabel: string;
}

export const SAAS_PLANS_MXN: SaasPlanConfig[] = [
  {
    id: "free",
    name: "Inicio / Free",
    priceMxn: 0,
    priceLabel: "$0",
    period: "MXN / mes",
    studentLimit: null,
    studentLimitLabel: "Alumnos ilimitados",
    description:
      "Empieza gratis sin límite de alumnos. Ideal para digitalizar tu operación y probar la plataforma sin costo fijo.",
    features: [
      "Alumnos ilimitados (App móvil gratuita para alumnos)",
      "Catálogo completo (873+ ejercicios con guía visual en español) y asignación directa de rutinas",
      "Hasta 2 plantillas de dieta activas con imagen",
      "1 evaluación antropométrica al mes por alumno",
      "1 paquete de asesoría configurable",
      "Agenda de citas y calendario operativo básico",
      "Reportes PDF estándar (con marca MiGymBrou)",
    ],
    excludedFeatures: [
      "Incluye bloque discreto de publicidad en panel",
      "Requiere verificación obligatoria de identidad (ID + rostro en 15 días)",
      "Sin plantillas reutilizables de rutinas ni reportes PDF con tu marca",
    ],
    featured: false,
    ctaLabel: "Empezar Gratis",
  },
  {
    id: "pro",
    name: "Coach Pro",
    badge: "Plan Recomendado",
    priceMxn: 599,
    priceLabel: "$599",
    period: "MXN / mes",
    studentLimit: null,
    studentLimitLabel: "Alumnos ilimitados",
    description:
      "Productividad total, 0% anuncios y tu marca personal en cada reporte PDF y en el Directorio Público.",
    features: [
      "Alumnos ilimitados y 0% publicidad en toda la experiencia",
      "Plantillas reutilizables ilimitadas de rutinas y secuencias completas",
      "Plantillas ilimitadas de dietas con fotos, macros y alertas de alergias",
      "Evaluaciones antropométricas ilimitadas con historial comparativo completo",
      "Paquetes de asesoría ilimitados para vender distintos planes a tus alumnos",
      "Reportes PDF personalizados con tu logo y nombre de Coach (Integral, Rutina, Dieta, Progreso)",
      "Posicionamiento destacado en el Directorio Público de Coaches",
      "Elegible para programa de referidos (25% dto. 1er mes al invitado y cola mensual 1 por mes)",
    ],
    excludedFeatures: [
      "1 entrenador (sin gestión de equipo multi-coach ni biblioteca compartida)",
    ],
    featured: true,
    ctaLabel: "Elegir Coach Pro",
  },
  {
    id: "studio",
    name: "Estudio / Team",
    badge: "Multi-Coach",
    priceMxn: 1199,
    priceLabel: "$1,199",
    period: "MXN / mes",
    studentLimit: null,
    studentLimitLabel: "Alumnos ilimitados",
    coachLimitLabel: "Hasta 5 coaches bajo un mismo estudio/gimnasio",
    description:
      "Para estudios de entrenamiento, gimnasios y equipos que comparten biblioteca, marca blanca y analítica.",
    features: [
      "Todo lo incluido en Coach Pro (alumnos ilimitados y 0% publicidad)",
      "Gestión multi-entrenador: hasta 5 coaches vinculados bajo un mismo estudio/gimnasio",
      "Biblioteca compartida de plantillas de rutinas y dietas entre coaches del estudio",
      "Marca blanca en reportes PDF y perfil (logo e identidad del gimnasio/estudio)",
      "Analítica consolidada de cartera, citas y cumplimiento del estudio",
    ],
    excludedFeatures: [],
    featured: false,
    ctaLabel: "Elegir Estudio / Team",
  },
];

export const PRICING_FOOTNOTE_MXN =
  "Precios en Pesos Mexicanos (MXN) con IVA y comisión Stripe incluidos. Alumnos ilimitados en todos los planes; tus alumnos acceden gratis con tu invitación.";

/**
 * Normaliza cualquier tier (incluyendo el tier heredado "base") a uno de los 3 planes vigentes.
 * Los coaches que estaban en el tier legado "base" reciben automáticamente los beneficios de "pro".
 */
export function normalizeSaasPlanTier(
  tier?: SaasPlanTier | string | null
): ActiveSaasPlanTier {
  if (tier === "studio") return "studio";
  if (tier === "pro" || tier === "base") return "pro";
  return "free";
}

export function getSaasPlanById(
  tier?: SaasPlanTier | string | null
): SaasPlanConfig {
  const normalized = normalizeSaasPlanTier(tier);
  const found = SAAS_PLANS_MXN.find((p) => p.id === normalized);
  return found || SAAS_PLANS_MXN[0];
}

/**
 * Alumnos ilimitados en todos los planes: siempre retorna `null` (sin tope).
 */
export function getCoachStudentLimit(
  _tier?: SaasPlanTier | string | null,
  _customLimit?: number | null
): number | null {
  return null;
}

/**
 * Ningún coach es bloqueado al invitar o activar alumnos.
 */
export function canInviteMoreStudents(
  _currentCount: number,
  _tier?: SaasPlanTier | string | null,
  _customLimit?: number | null
): { allowed: boolean; limit: number | null; remaining: number | null } {
  return { allowed: true, limit: null, remaining: null };
}

export function formatMxn(amount: number): string {
  return `$${amount.toLocaleString("es-MX")} MXN`;
}

export interface PlanCapabilities {
  canUseReusableTemplates: boolean;
  canScheduleUnlimitedAppointments: boolean;
  canUseVisualComparisons: boolean;
  canBrandPdfReports: boolean;
  canWhiteLabelStudio: boolean;
  isFeaturedInDirectory: boolean;
  canShareTeamLibrary: boolean;
  hasStudioAnalytics: boolean;
  isEligibleForReferrals: boolean;
  hasPrioritySupport: boolean;
  maxCoaches: number;
  maxActiveAppointments: number | null;
  maxSubscriptionPackages: number | null;
  maxDietTemplates: number | null;
  maxAssessmentsPerStudentPerMonth: number | null;
  hasAds: boolean;
}

export function getPlanCapabilities(
  tier?: SaasPlanTier | string | null
): PlanCapabilities {
  const normalized = normalizeSaasPlanTier(tier);

  if (normalized === "pro") {
    return {
      canUseReusableTemplates: true,
      canScheduleUnlimitedAppointments: true,
      canUseVisualComparisons: true,
      canBrandPdfReports: true,
      canWhiteLabelStudio: false,
      isFeaturedInDirectory: true,
      canShareTeamLibrary: false,
      hasStudioAnalytics: false,
      isEligibleForReferrals: true,
      hasPrioritySupport: true,
      maxCoaches: 1,
      maxActiveAppointments: null,
      maxSubscriptionPackages: null,
      maxDietTemplates: null,
      maxAssessmentsPerStudentPerMonth: null,
      hasAds: false,
    };
  }

  if (normalized === "studio") {
    return {
      canUseReusableTemplates: true,
      canScheduleUnlimitedAppointments: true,
      canUseVisualComparisons: true,
      canBrandPdfReports: true,
      canWhiteLabelStudio: true,
      isFeaturedInDirectory: true,
      canShareTeamLibrary: true,
      hasStudioAnalytics: true,
      isEligibleForReferrals: true,
      hasPrioritySupport: true,
      maxCoaches: 5,
      maxActiveAppointments: null,
      maxSubscriptionPackages: null,
      maxDietTemplates: null,
      maxAssessmentsPerStudentPerMonth: null,
      hasAds: false,
    };
  }

  // Inicio / Free: alumnos ilimitados, catálogo completo, 2 plantillas de dieta,
  // 1 evaluación antropométrica/alumno/mes, 1 paquete de asesoría, agenda operativa básica,
  // PDF estándar MiGymBrou, bloque discreto de anuncios.
  return {
    canUseReusableTemplates: false,
    canScheduleUnlimitedAppointments: true,
    canUseVisualComparisons: false,
    canBrandPdfReports: false,
    canWhiteLabelStudio: false,
    isFeaturedInDirectory: false,
    canShareTeamLibrary: false,
    hasStudioAnalytics: false,
    isEligibleForReferrals: false,
    hasPrioritySupport: false,
    maxCoaches: 1,
    maxActiveAppointments: null,
    maxSubscriptionPackages: 1,
    maxDietTemplates: 2,
    maxAssessmentsPerStudentPerMonth: 1,
    hasAds: true,
  };
}

export const PLAN_RANK: Record<SaasPlanTier, number> = {
  free: 0,
  base: 1,
  pro: 1,
  studio: 2,
};

export interface PlanChangeQuote {
  fromPlan: SaasPlanConfig;
  toPlan: SaasPlanConfig;
  mode: "upgrade" | "downgrade" | "same";
  remainingDays: number;
  dailyRateCurrentMxn: number;
  creditMxn: number;
  netPayableTodayMxn: number;
  effectiveAtIso: string;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Motor transparente de cambio de plan (ciclo base de 30 días):
 * - Upgrade: calcula valor diario del plan actual (precio / 30) * días restantes
 *   y descuenta ese crédito del nuevo plan.
 * - Downgrade: sin devolución en efectivo; se programa para el cierre del corte actual.
 */
export function calculatePlanChangeQuote(params: {
  currentTier?: SaasPlanTier | string | null;
  targetTier: SaasPlanTier;
  periodEndIso?: string | null;
  now?: Date;
}): PlanChangeQuote {
  const now = params.now || new Date();
  const fromPlan = getSaasPlanById(params.currentTier);
  const toPlan = getSaasPlanById(params.targetTier);

  const fromRank = PLAN_RANK[fromPlan.id];
  const toRank = PLAN_RANK[toPlan.id];
  const mode: PlanChangeQuote["mode"] =
    toRank > fromRank ? "upgrade" : toRank < fromRank ? "downgrade" : "same";

  let remainingDays = 0;
  let effectiveCutoffDate = new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000);

  if (fromPlan.priceMxn > 0) {
    if (params.periodEndIso) {
      const end = new Date(params.periodEndIso);
      if (!Number.isNaN(end.getTime())) {
        effectiveCutoffDate = end;
        const diffMs = end.getTime() - now.getTime();
        remainingDays = Math.max(
          0,
          Math.min(30, Math.ceil(diffMs / (1000 * 60 * 60 * 24)))
        );
      } else {
        remainingDays = 15;
      }
    } else {
      remainingDays = 15;
    }
  }

  const dailyRateCurrentMxn = fromPlan.priceMxn / 30;

  if (mode === "upgrade") {
    const creditMxn =
      fromPlan.priceMxn > 0 ? round2(dailyRateCurrentMxn * remainingDays) : 0;
    const netPayableTodayMxn = Math.max(0, round2(toPlan.priceMxn - creditMxn));
    return {
      fromPlan,
      toPlan,
      mode,
      remainingDays,
      dailyRateCurrentMxn,
      creditMxn,
      netPayableTodayMxn,
      effectiveAtIso: now.toISOString(),
    };
  }

  if (mode === "downgrade") {
    return {
      fromPlan,
      toPlan,
      mode,
      remainingDays,
      dailyRateCurrentMxn,
      creditMxn: 0,
      netPayableTodayMxn: 0,
      effectiveAtIso: effectiveCutoffDate.toISOString(),
    };
  }

  return {
    fromPlan,
    toPlan,
    mode: "same",
    remainingDays,
    dailyRateCurrentMxn,
    creditMxn: 0,
    netPayableTodayMxn: 0,
    effectiveAtIso: now.toISOString(),
  };
}
