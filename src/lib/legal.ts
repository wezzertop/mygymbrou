/**
 * Versiones vigentes de los documentos legales de MiGymBrou.
 * Al incrementar cualquiera de estas versiones, los usuarios existentes
 * verán el modal obligatorio de aceptación antes de continuar usando
 * funciones críticas o publicar estados/expedientes.
 */
export const CURRENT_TERMS_VERSION = "2026-11-v2";
export const CURRENT_PRIVACY_VERSION = "2026-11-v2";
export const LEGAL_SUPPORT_EMAIL = "soporte@migymbrou.com";

export function hasAcceptedCurrentLegal(profile?: {
  terms_version?: string | null;
  privacy_version?: string | null;
} | null): boolean {
  if (!profile) return false;
  return (
    profile.terms_version === CURRENT_TERMS_VERSION &&
    profile.privacy_version === CURRENT_PRIVACY_VERSION
  );
}
