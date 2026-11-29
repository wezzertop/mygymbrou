/**
 * Normaliza un nombre de usuario a formato limpio sin '@' (minúsculas, a-z, 0-9 y '_').
 */
export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 24);
}

/**
 * Valida que el username normalizado tenga entre 3 y 24 caracteres alfanuméricos o guion bajo.
 */
export function isValidUsername(username: string): boolean {
  return /^[a-z0-9_]{3,24}$/.test(username);
}

/**
 * Formatea el username con '@' para mostrarlo en la interfaz.
 */
export function formatUsernameHandle(username?: string | null): string {
  if (!username) return "";
  const clean = normalizeUsername(username);
  return clean ? `@${clean}` : "";
}
