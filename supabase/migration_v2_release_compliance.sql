-- ============================================================================
-- MiGymBrou Release v2.0 — Cumplimiento Integral de Planes SaaS & Estudio/Team
-- ============================================================================
-- 1. Marca blanca para Estudio / Team en profiles
-- 2. Tabla studio_members (hasta 5 coaches bajo un mismo estudio/gimnasio) + RLS
-- 3. Triggers defensivos de cumplimiento de límites del plan Inicio / Free:
--    - Máx. 2 plantillas de dieta activas
--    - Máx. 1 evaluación antropométrica al mes por alumno
--    - Máx. 1 paquete de asesoría configurable
--    - Plantillas reutilizables de rutinas bloqueadas en Free
--    - Alumnos ilimitados en todos los planes
-- ============================================================================

-- 1. Columnas de Marca Blanca en profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS studio_name TEXT,
  ADD COLUMN IF NOT EXISTS studio_logo_url TEXT,
  ADD COLUMN IF NOT EXISTS studio_primary_color TEXT DEFAULT '#10b981';

-- Asegurar alumnos ilimitados (NULL) en todos los planes
ALTER TABLE public.profiles
  ALTER COLUMN saas_student_limit DROP NOT NULL;

UPDATE public.profiles
SET saas_student_limit = NULL
WHERE saas_student_limit IS NOT NULL;

-- 2. Tabla de equipo multi-entrenador (Estudio / Team — hasta 5 coaches)
CREATE TABLE IF NOT EXISTS public.studio_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_coach_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  member_coach_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  invited_email TEXT NOT NULL,
  invited_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'coach' CHECK (role IN ('owner', 'coach', 'assistant')),
  status TEXT NOT NULL DEFAULT 'invited' CHECK (status IN ('invited', 'active', 'revoked')),
  assigned_student_ids UUID[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_studio_members_owner
  ON public.studio_members(owner_coach_id);

CREATE INDEX IF NOT EXISTS idx_studio_members_member
  ON public.studio_members(member_coach_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_studio_members_owner_email_active
  ON public.studio_members(owner_coach_id, lower(invited_email))
  WHERE status <> 'revoked';

ALTER TABLE public.studio_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "studio_members_owner_all" ON public.studio_members;
CREATE POLICY "studio_members_owner_all"
  ON public.studio_members
  FOR ALL
  USING (auth.uid() = owner_coach_id)
  WITH CHECK (auth.uid() = owner_coach_id);

DROP POLICY IF EXISTS "studio_members_member_read" ON public.studio_members;
CREATE POLICY "studio_members_member_read"
  ON public.studio_members
  FOR SELECT
  USING (auth.uid() = member_coach_id);

-- Helper: normalizar tier de plan SaaS
CREATE OR REPLACE FUNCTION public.migymbrou_normalized_tier(p_coach_id UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT CASE
    WHEN saas_plan_tier = 'studio' THEN 'studio'
    WHEN saas_plan_tier IN ('pro', 'base') THEN 'pro'
    ELSE 'free'
  END
  FROM public.profiles
  WHERE id = p_coach_id
  LIMIT 1;
$$;

-- Trigger: máximo 5 coaches por estudio (1 titular + hasta 4 invitados/activos)
CREATE OR REPLACE FUNCTION public.enforce_studio_max_coaches()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tier TEXT;
  v_active_members INT;
BEGIN
  IF NEW.status = 'revoked' THEN
    RETURN NEW;
  END IF;

  v_tier := COALESCE(public.migymbrou_normalized_tier(NEW.owner_coach_id), 'free');
  IF v_tier <> 'studio' THEN
    RAISE EXCEPTION 'La gestión multi-entrenador requiere el plan Estudio / Team ($1,199 MXN/mes).';
  END IF;

  SELECT COUNT(*)
    INTO v_active_members
  FROM public.studio_members
  WHERE owner_coach_id = NEW.owner_coach_id
    AND status <> 'revoked'
    AND id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid);

  -- 1 titular + 4 miembros = 5 coaches máximos por estudio
  IF v_active_members >= 4 THEN
    RAISE EXCEPTION 'Tu plan Estudio / Team permite hasta 5 coaches en total (titular + 4 entrenadores vinculados).';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_studio_max_coaches ON public.studio_members;
CREATE TRIGGER trg_enforce_studio_max_coaches
  BEFORE INSERT OR UPDATE ON public.studio_members
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_studio_max_coaches();

-- 3a. Trigger: máximo 1 paquete de asesoría configurable en plan Free
CREATE OR REPLACE FUNCTION public.enforce_free_subscription_package_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tier TEXT;
  v_pkg_count INT;
BEGIN
  IF NEW.is_active IS FALSE THEN
    RETURN NEW;
  END IF;

  v_tier := COALESCE(public.migymbrou_normalized_tier(NEW.coach_id), 'free');
  IF v_tier = 'free' THEN
    SELECT COUNT(*)
      INTO v_pkg_count
    FROM public.coach_subscription_plans
    WHERE coach_id = NEW.coach_id
      AND is_active IS TRUE
      AND id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid);

    IF v_pkg_count >= 1 THEN
      RAISE EXCEPTION 'El plan Inicio / Free permite máximo 1 paquete de asesoría activo. Sube a Coach Pro para paquetes ilimitados.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_free_subscription_package_limit ON public.coach_subscription_plans;
CREATE TRIGGER trg_enforce_free_subscription_package_limit
  BEFORE INSERT ON public.coach_subscription_plans
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_free_subscription_package_limit();

-- 3b. Trigger: máximo 1 evaluación antropométrica al mes por alumno en plan Free
CREATE OR REPLACE FUNCTION public.enforce_free_monthly_assessment_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tier TEXT;
  v_month_count INT;
  v_month_key TEXT;
BEGIN
  v_tier := COALESCE(public.migymbrou_normalized_tier(NEW.coach_id), 'free');
  IF v_tier = 'free' THEN
    v_month_key := substr(COALESCE(NEW.assessment_date::TEXT, to_char(now(), 'YYYY-MM-DD')), 1, 7);
    SELECT COUNT(*)
      INTO v_month_count
    FROM public.body_assessments
    WHERE coach_id = NEW.coach_id
      AND student_id = NEW.student_id
      AND substr(assessment_date::TEXT, 1, 7) = v_month_key;

    IF v_month_count >= 1 THEN
      RAISE EXCEPTION 'El plan Inicio / Free permite máximo 1 evaluación antropométrica al mes por alumno. Sube a Coach Pro para evaluaciones ilimitadas.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_free_monthly_assessment_limit ON public.body_assessments;
CREATE TRIGGER trg_enforce_free_monthly_assessment_limit
  BEFORE INSERT ON public.body_assessments
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_free_monthly_assessment_limit();

-- 3c. Trigger: máximo 2 plantillas de dieta activas en plan Free
CREATE OR REPLACE FUNCTION public.enforce_free_diet_template_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tier TEXT;
  v_tpl_count INT;
BEGIN
  IF NEW.is_template IS NOT TRUE THEN
    RETURN NEW;
  END IF;

  v_tier := COALESCE(public.migymbrou_normalized_tier(NEW.coach_id), 'free');
  IF v_tier = 'free' THEN
    SELECT COUNT(*)
      INTO v_tpl_count
    FROM public.nutrition_plans
    WHERE coach_id = NEW.coach_id
      AND is_template IS TRUE;

    IF v_tpl_count >= 2 THEN
      RAISE EXCEPTION 'El plan Inicio / Free permite máximo 2 plantillas de dieta activas. Sube a Coach Pro para plantillas ilimitadas.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_free_diet_template_limit ON public.nutrition_plans;
CREATE TRIGGER trg_enforce_free_diet_template_limit
  BEFORE INSERT ON public.nutrition_plans
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_free_diet_template_limit();

-- 3d. Trigger: plantillas reutilizables de rutinas bloqueadas en plan Free
CREATE OR REPLACE FUNCTION public.enforce_free_workout_template_block()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tier TEXT;
BEGIN
  IF NEW.is_template IS NOT TRUE THEN
    RETURN NEW;
  END IF;

  v_tier := COALESCE(public.migymbrou_normalized_tier(NEW.coach_id), 'free');
  IF v_tier = 'free' THEN
    RAISE EXCEPTION 'Las plantillas reutilizables de rutinas están disponibles a partir del plan Coach Pro ($599 MXN/mes).';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_free_workout_template_block ON public.workouts;
CREATE TRIGGER trg_enforce_free_workout_template_block
  BEFORE INSERT ON public.workouts
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_free_workout_template_block();
