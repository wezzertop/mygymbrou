-- ============================================================================
-- MiGymBrou — Migración de Auditoría Funcional Integral (RLS, Trigger y Constraints)
-- Ejecutar en Supabase SQL Editor (100% idempotente)
-- ============================================================================

-- 1. Unificar CHECK constraint de coach_students.invite_status para soportar
--    tanto 'inactive' como 'declined' sin conflictos entre migraciones previas.
ALTER TABLE public.coach_students
  DROP CONSTRAINT IF EXISTS coach_students_invite_status_check;

ALTER TABLE public.coach_students
  ADD CONSTRAINT coach_students_invite_status_check
  CHECK (
    invite_status IN (
      'pending',
      'pending_signup',
      'pending_acceptance',
      'active',
      'inactive',
      'ended',
      'declined'
    )
  );

-- 2. Eliminar política residual que permitía a coaches actualizar columnas no
--    protegidas del perfil de sus alumnos en public.profiles.
DROP POLICY IF EXISTS "Coaches review student verification" ON public.profiles;

-- 3. Unificar handle_new_user() para preservar alumnos ilimitados (saas_student_limit = NULL),
--    brand_name, specialty, username, student_mode y aceptación legal versionada 2026-11-v2.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
  v_is_coach BOOLEAN;
  v_username TEXT;
  v_student_mode TEXT;
  v_terms_version TEXT;
  v_privacy_version TEXT;
BEGIN
  v_role := COALESCE(NEW.raw_user_meta_data->>'role', 'student');
  IF v_role NOT IN ('coach', 'student') THEN
    v_role := 'student';
  END IF;
  v_is_coach := (v_role = 'coach');

  v_username := NULLIF(LOWER(TRIM(COALESCE(NEW.raw_user_meta_data->>'username', ''))), '');
  v_student_mode := CASE
    WHEN NEW.raw_user_meta_data->>'student_mode' IN ('independent', 'with_coach')
      THEN NEW.raw_user_meta_data->>'student_mode'
    ELSE 'with_coach'
  END;
  v_terms_version := NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'terms_version', '')), '');
  v_privacy_version := NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'privacy_version', '')), '');

  INSERT INTO public.profiles (
    id,
    role,
    email,
    full_name,
    brand_name,
    specialty,
    username,
    student_mode,
    saas_plan_tier,
    saas_student_limit,
    terms_accepted_at,
    terms_version,
    privacy_accepted_at,
    privacy_version,
    verification_deadline_at
  )
  VALUES (
    NEW.id,
    v_role,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', SPLIT_PART(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'brand_name',
    NEW.raw_user_meta_data->>'specialty',
    v_username,
    CASE WHEN v_is_coach THEN NULL ELSE v_student_mode END,
    CASE WHEN v_is_coach THEN 'free' ELSE NULL END,
    NULL,
    COALESCE((NEW.raw_user_meta_data->>'terms_accepted_at')::timestamptz, now()),
    v_terms_version,
    CASE WHEN v_privacy_version IS NOT NULL THEN COALESCE((NEW.raw_user_meta_data->>'privacy_accepted_at')::timestamptz, now()) ELSE NULL END,
    v_privacy_version,
    CASE WHEN v_is_coach THEN now() + interval '15 days' ELSE NULL END
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = COALESCE(NULLIF(public.profiles.full_name, ''), EXCLUDED.full_name),
    username = COALESCE(public.profiles.username, EXCLUDED.username),
    terms_version = COALESCE(public.profiles.terms_version, EXCLUDED.terms_version),
    privacy_version = COALESCE(public.profiles.privacy_version, EXCLUDED.privacy_version),
    saas_student_limit = NULL;

  -- Vincular expedientes clínicos pendientes de alumnos invitados por correo
  IF NOT v_is_coach AND NEW.email IS NOT NULL THEN
    UPDATE public.coach_student_records r
    SET student_id = NEW.id, updated_at = now()
    FROM public.coach_students cs
    WHERE r.coach_student_id = cs.id
      AND r.student_id IS NULL
      AND LOWER(cs.invited_email) = LOWER(NEW.email);
  END IF;

  RETURN NEW;
END;
$$;

-- Asegurar alumnos ilimitados en cuentas de coach existentes
UPDATE public.profiles
SET saas_student_limit = NULL
WHERE role = 'coach' AND saas_student_limit IS NOT NULL;

-- 4. Permitir que alumnos registren sus propios check-ins/medidas en body_assessments
DROP POLICY IF EXISTS "Students insert own assessments" ON public.body_assessments;
CREATE POLICY "Students insert own assessments"
  ON public.body_assessments
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = student_id);

-- 5. Permitir que alumnos envíen notificaciones a su Coach activo (ej. solicitud de cambio de plan)
DROP POLICY IF EXISTS "Students notify active coach" ON public.notifications;
CREATE POLICY "Students notify active coach"
  ON public.notifications
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.coach_students cs
      WHERE cs.student_id = auth.uid()
        AND cs.coach_id = notifications.user_id
        AND cs.invite_status = 'active'
    )
  );

-- 6. Permitir UPDATE propio en user_status_views para soportar upsert idempotente
DROP POLICY IF EXISTS "Users update own status views" ON public.user_status_views;
CREATE POLICY "Users update own status views"
  ON public.user_status_views
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = viewer_id)
  WITH CHECK (auth.uid() = viewer_id);

-- 7. Reforzar privacidad en storage.objects (bucket status-media) para que medios de
--    estados privados ('private') o expirados no sean legibles por terceros.
DROP POLICY IF EXISTS "status_media_authorized_read" ON storage.objects;
CREATE POLICY "status_media_authorized_read"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'status-media'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR EXISTS (
        SELECT 1
        FROM public.user_statuses s
        WHERE s.author_id::text = (storage.foldername(name))[1]
          AND s.expires_at > now()
          AND s.visibility <> 'private'
          AND (
            (
              s.visibility IN ('linked_connections', 'followers')
              AND EXISTS (
                SELECT 1 FROM public.coach_students cs
                WHERE cs.invite_status = 'active'
                  AND (
                    (cs.coach_id = auth.uid() AND cs.student_id = s.author_id)
                    OR (cs.student_id = auth.uid() AND cs.coach_id = s.author_id)
                  )
              )
            )
            OR (
              s.visibility = 'followers'
              AND EXISTS (
                SELECT 1 FROM public.user_follows uf
                WHERE uf.follower_id = auth.uid()
                  AND uf.following_id = s.author_id
              )
            )
          )
      )
    )
  );
