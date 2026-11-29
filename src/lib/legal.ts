/**
 * Versiones vigentes de los documentos legales de MiGymBrou.
 * Al incrementar cualquiera de estas versiones, los usuarios existentes
 * verán el modal obligatorio de aceptación antes de continuar usando
 * funciones críticas o publicar estados/expedientes.
 */
export const CURRENT_TERMS_VERSION = "2026-11-v2";
export const CURRENT_PRIVACY_VERSION = "2026-11-v2";
export const LEGAL_SUPPORT_EMAIL = "soporte@migymbrou.com";

export function getLegalLocalStorageKey(userId: string): string {
  return `migymbrou_legal_accepted_${userId}_${CURRENT_TERMS_VERSION}_${CURRENT_PRIVACY_VERSION}`;
}

export function hasLocalLegalAcceptance(userId?: string | null): boolean {
  if (!userId || typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(getLegalLocalStorageKey(userId)) === "1";
  } catch {
    return false;
  }
}

export function saveLocalLegalAcceptance(userId?: string | null): void {
  if (!userId || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getLegalLocalStorageKey(userId), "1");
  } catch {
    // ignore storage quota errors
  }
}

export function hasAcceptedCurrentLegal(
  profile?: {
    id?: string | null;
    terms_version?: string | null;
    privacy_version?: string | null;
  } | null,
  fallbackUserId?: string | null
): boolean {
  const uid = profile?.id || fallbackUserId;
  if (hasLocalLegalAcceptance(uid)) return true;
  if (!profile) return false;
  return (
    profile.terms_version === CURRENT_TERMS_VERSION &&
    profile.privacy_version === CURRENT_PRIVACY_VERSION
  );
}
