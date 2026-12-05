-- ============================================================================
-- MiGymBrou — Migración de Persistencia Real de Rutinas, Series, Comidas y
-- Notificaciones Alumno -> Coach
-- Ejecutar en Supabase SQL Editor (100% idempotente)
-- ============================================================================

-- 1. Ampliar public.workout_logs para guardar tanto sesiones concluidas como
--    progreso detallado por ejercicio (series S1/S2..., peso usado, notas y totales).
ALTER TABLE public.workout_logs
  ADD COLUMN IF NOT EXISTS workout_id uuid REFERENCES public.workouts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS workout_title text,
  ADD COLUMN IF NOT EXISTS workout_day_title text,
  ADD COLUMN IF NOT EXISTS total_exercises int,
  ADD COLUMN IF NOT EXISTS completed_sets_list int[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS is_completed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_workout_logs_student_day_date
  ON public.workout_logs(student_id, workout_day_id, completed_date DESC);

CREATE INDEX IF NOT EXISTS idx_workout_logs_student_exercise_date
  ON public.workout_logs(student_id, workout_exercise_id, completed_date DESC)
  WHERE workout_exercise_id IS NOT NULL;

-- 2. Garantizar políticas RLS completas en workout_logs
ALTER TABLE public.workout_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students manage own workout logs" ON public.workout_logs;
CREATE POLICY "Students manage own workout logs"
  ON public.workout_logs
  FOR ALL
  TO authenticated
  USING (auth.uid() = student_id)
  WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Coaches view students workout logs" ON public.workout_logs;
CREATE POLICY "Coaches view students workout logs"
  ON public.workout_logs
  FOR SELECT
  TO authenticated
  USING (public.is_coach_of(student_id));

-- 3. Garantizar políticas RLS completas en meal_logs
ALTER TABLE public.meal_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students manage own meal logs" ON public.meal_logs;
CREATE POLICY "Students manage own meal logs"
  ON public.meal_logs
  FOR ALL
  TO authenticated
  USING (auth.uid() = student_id)
  WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Coaches view students meal logs" ON public.meal_logs;
CREATE POLICY "Coaches view students meal logs"
  ON public.meal_logs
  FOR SELECT
  TO authenticated
  USING (public.is_coach_of(student_id));

-- 4. Garantizar que alumnos puedan registrar sus propios check-ins en body_assessments
--    (incluso en modo independiente cuando coach_id = auth.uid()).
DROP POLICY IF EXISTS "Students insert own assessments" ON public.body_assessments;
CREATE POLICY "Students insert own assessments"
  ON public.body_assessments
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = student_id);

-- 5. Garantizar que alumnos puedan notificar a su Coach activo (ej. rutina concluida)
--    y que la tabla notifications soporte action_url y metadata.
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS action_url text,
  ADD COLUMN IF NOT EXISTS metadata jsonb;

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
