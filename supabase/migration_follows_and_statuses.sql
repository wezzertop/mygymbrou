-- ============================================================================
-- MiGymBrou: Sistema de Seguimiento Social (user_follows) y Estados 24h
-- ============================================================================
-- Separa claramente el seguimiento social/informativo (user_follows) de la
-- relación formal de asesoría clínica/deportiva (coach_students).
-- ============================================================================

-- 1) TABLA: user_follows (Seguimiento Coach <-> Alumno)
create table if not exists public.user_follows (
  id uuid primary key default gen_random_uuid(),
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint user_follows_no_self_follow check (follower_id <> following_id),
  constraint user_follows_unique_pair unique (follower_id, following_id)
);

create index if not exists idx_user_follows_follower on public.user_follows (follower_id);
create index if not exists idx_user_follows_following on public.user_follows (following_id);

alter table public.user_follows enable row level security;

drop policy if exists "user_follows_select_authorized" on public.user_follows;
create policy "user_follows_select_authorized"
  on public.user_follows
  for select
  to authenticated
  using (
    auth.uid() = follower_id
    or auth.uid() = following_id
    or exists (
      select 1
      from public.profiles p
      where p.id = following_id
        and p.role = 'coach'
        and coalesce(p.accepting_students, true) = true
    )
  );

drop policy if exists "user_follows_insert_own" on public.user_follows;
create policy "user_follows_insert_own"
  on public.user_follows
  for insert
  to authenticated
  with check (auth.uid() = follower_id);

drop policy if exists "user_follows_delete_own_or_target" on public.user_follows;
create policy "user_follows_delete_own_or_target"
  on public.user_follows
  for delete
  to authenticated
  using (auth.uid() = follower_id or auth.uid() = following_id);

-- 2) TABLA: user_statuses (Estados temporales con vigencia de 24 horas)
create table if not exists public.user_statuses (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  author_role text not null check (author_role in ('coach', 'student')),
  kind text not null default 'text' check (kind in ('image', 'text')),
  media_url text,
  caption text,
  tag text check (tag in ('entreno', 'comida', 'progreso', 'tip', 'aviso') or tag is null),
  bg_style text not null default 'emerald' check (bg_style in ('emerald', 'obsidian', 'carbon', 'amber', 'cyan')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

create index if not exists idx_user_statuses_author_expires
  on public.user_statuses (author_id, expires_at desc);

create index if not exists idx_user_statuses_expires
  on public.user_statuses (expires_at desc);

alter table public.user_statuses enable row level security;

-- Solo usuarios autenticados pueden ver estados VIGENTES (expires_at > now())
-- si son propios, de alguien a quien siguen, o de su relación activa coach_students.
drop policy if exists "user_statuses_select_active_authorized" on public.user_statuses;
create policy "user_statuses_select_active_authorized"
  on public.user_statuses
  for select
  to authenticated
  using (
    expires_at > now()
    and (
      author_id = auth.uid()
      or exists (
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
  );

drop policy if exists "user_statuses_insert_own" on public.user_statuses;
create policy "user_statuses_insert_own"
  on public.user_statuses
  for insert
  to authenticated
  with check (auth.uid() = author_id);

drop policy if exists "user_statuses_delete_own" on public.user_statuses;
create policy "user_statuses_delete_own"
  on public.user_statuses
  for delete
  to authenticated
  using (auth.uid() = author_id);

-- 3) TABLA: user_status_views (Conteo de vistas y estado visto por usuario)
create table if not exists public.user_status_views (
  status_id uuid not null references public.user_statuses(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (status_id, viewer_id)
);

create index if not exists idx_user_status_views_viewer
  on public.user_status_views (viewer_id);

alter table public.user_status_views enable row level security;

drop policy if exists "user_status_views_select_own_or_author" on public.user_status_views;
create policy "user_status_views_select_own_or_author"
  on public.user_status_views
  for select
  to authenticated
  using (
    viewer_id = auth.uid()
    or exists (
      select 1
      from public.user_statuses s
      where s.id = status_id
        and s.author_id = auth.uid()
    )
  );

drop policy if exists "user_status_views_insert_own" on public.user_status_views;
create policy "user_status_views_insert_own"
  on public.user_status_views
  for insert
  to authenticated
  with check (viewer_id = auth.uid());

-- 4) FUNCIÓN DE LIMPIEZA DE ESTADOS EXPIRADOS (puede invocarse vía pg_cron o RPC)
create or replace function public.cleanup_expired_user_statuses()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted_count integer;
begin
  delete from public.user_statuses
  where expires_at <= now();
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

-- 5) STORAGE BUCKET: status-media (fotos de estados 24h)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'status-media',
  'status-media',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists "status_media_public_read" on storage.objects;
create policy "status_media_public_read"
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'status-media');

drop policy if exists "status_media_owner_upload" on storage.objects;
create policy "status_media_owner_upload"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'status-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "status_media_owner_delete" on storage.objects;
create policy "status_media_owner_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'status-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
