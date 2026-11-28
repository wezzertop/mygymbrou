-- ============================================================================
-- MiGymBrou — Migración: Alumnos Ilimitados en Todos los Planes + Planes MXN
-- ============================================================================
-- 1. Elimina cualquier tope numérico por defecto en `profiles.saas_student_limit`
--    (NULL = ilimitado en todos los planes: Inicio / Free, Coach Pro, Estudio / Team).
-- 2. Actualiza perfiles existentes a `saas_student_limit = NULL`.
-- 3. Normaliza cuentas legadas del tier `base` hacia `pro` (Coach Pro $599 MXN)
--    para conservar sus beneficios completos sin interrupciones.
-- ============================================================================

alter table public.profiles
  alter column saas_student_limit drop default;

alter table public.profiles
  alter column saas_student_limit set default null;

update public.profiles
set saas_student_limit = null
where saas_student_limit is not null;

update public.profiles
set saas_plan_tier = 'pro'
where saas_plan_tier = 'base';

-- Actualizar default de locked_plan_price_mxn en referral_reward_queue al nuevo Coach Pro ($599 MXN)
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'referral_reward_queue'
      and column_name = 'locked_plan_price_mxn'
  ) then
    alter table public.referral_reward_queue
      alter column locked_plan_price_mxn set default 599;
  end if;
end $$;
