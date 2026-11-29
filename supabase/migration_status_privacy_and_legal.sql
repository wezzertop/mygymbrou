-- ============================================================================
-- MiGymBrou: Control Granular de Privacidad en Estados (24h) +
--            Registro Auditable de Aceptación Legal (legal_acceptances)
-- ============================================================================

-- 1) PRIVACIDAD GRANULAR POR ESTADO (user_statuses.visibility)
-- Valores permitidos:
--   'linked_connections' (por defecto): solo coaches/alumnos con asesoría activa (coach_students)
--   'followers': seguidores aprobados (user_follows) + vínculos activos
--   'private': solo visible para el propio autor
alter table public.user_statuses
  add column if not exists visibility text not null default 'linked_connections';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'user_statuses_visibility_check'
  ) then
    alter table public.user_statuses
      add constraint user_statuses_visibility_check
      check (visibility in ('linked_connections', 'followers', 'private'));
  end if;
end $$;

create index if not exists idx_user_statuses_visibility_expires
  on public.user_statuses (visibility, expires_at desc);

-- Actualizar RLS de SELECT en user_statuses para hacer cumplir visibility en BD
drop policy if exists "user_statuses_select_active_authorized" on public.user_statuses;
create policy "user_statuses_select_active_authorized"
  on public.user_statuses
  for select
  to authenticated
  using (
    expires_at > now()
    and (
      author_id = auth.uid()
      or (
        visibility = 'linked_connections'
        and exists (
          select 1
          from public.coach_students cs
          where cs.invite_status = 'active'
            and (
              (cs.coach_id = auth.uid() and cs.student_id = author_id)
              or (cs.student_id = auth.uid() and cs.coach_id = author_id)
            )
        )
      )
      or (
        visibility = 'followers'
        and (
          exists (
            select 1
            from public.user_follows f
            where f.follower_id = auth.uid()
              and f.following_id = author_id
          )
          or exists (
            select 1
            from public.coach_students cs
            where cs.invite_status = 'active'
              and (
                (cs.coach_id = auth.uid() and cs.student_id = author_id)
                or (cs.student_id = auth.uid() and cs.coach_id = author_id)
              )
          )
        )
      )
    )
  );

-- Permitir al autor actualizar únicamente sus propios estados (ej. cambiar visibilidad)
drop policy if exists "user_statuses_update_own" on public.user_statuses;
create policy "user_statuses_update_own"
  on public.user_statuses
  for update
  to authenticated
  using (auth.uid() = author_id)
  with check (auth.uid() = author_id);

-- Endurecer bucket status-media: privado (lectura vía signed URLs de 24h y RLS por relación)
update storage.buckets
set public = false
where id = 'status-media';

drop policy if exists "status_media_public_read" on storage.objects;
drop policy if exists "status_media_authorized_read" on storage.objects;
create policy "status_media_authorized_read"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'status-media'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1
        from public.coach_students cs
        where cs.invite_status = 'active'
          and (
            (cs.coach_id = auth.uid() and cs.student_id::text = (storage.foldername(name))[1])
            or (cs.student_id = auth.uid() and cs.coach_id::text = (storage.foldername(name))[1])
          )
      )
      or exists (
        select 1
        from public.user_follows f
        where f.follower_id = auth.uid()
          and f.following_id::text = (storage.foldername(name))[1]
      )
    )
  );

-- 2) ACEPTACIÓN / FIRMA ELECTRÓNICA TRAZABLE DE TÉRMINOS Y PRIVACIDAD
alter table public.profiles
  add column if not exists terms_version text,
  add column if not exists privacy_version text,
  add column if not exists privacy_accepted_at timestamptz;

create table if not exists public.legal_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  terms_version text not null,
  privacy_version text not null,
  accepted_at timestamptz not null default now(),
  acceptance_context text not null default 'app_gate',
  ip_address text,
  user_agent text
);

create index if not exists idx_legal_acceptances_user_accepted
  on public.legal_acceptances (user_id, accepted_at desc);

alter table public.legal_acceptances enable row level security;

drop policy if exists "legal_acceptances_select_own" on public.legal_acceptances;
create policy "legal_acceptances_select_own"
  on public.legal_acceptances
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "legal_acceptances_insert_own" on public.legal_acceptances;
create policy "legal_acceptances_insert_own"
  on public.legal_acceptances
  for insert
  to authenticated
  with check (auth.uid() = user_id);
