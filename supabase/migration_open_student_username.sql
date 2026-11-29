-- ============================================================================
-- Migración: Registro Libre de Alumnos (Independiente / con Coach) + @username
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username TEXT,
  ADD COLUMN IF NOT EXISTS student_mode TEXT DEFAULT 'with_coach';

-- Índice único case-insensitive para nombres de usuario (@usuario)
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username_unique
  ON public.profiles (lower(username))
  WHERE username IS NOT NULL AND length(trim(username)) > 0;

-- Índice para búsquedas rápidas de alumnos por correo o usuario
CREATE INDEX IF NOT EXISTS idx_profiles_role_username
  ON public.profiles (role, lower(username));

-- Comentarios de documentación
COMMENT ON COLUMN public.profiles.username IS 'Nombre de usuario único y normalizado (sin @) para búsqueda y vinculación Coach <-> Alumno.';
COMMENT ON COLUMN public.profiles.student_mode IS 'Modo elegido por el alumno: independent (entrenamiento libre) o with_coach (vinculado con coach).';
