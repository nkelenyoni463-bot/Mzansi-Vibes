create type public.live_broadcast_type as enum ('VENUE_CAMERA', 'DJ_PERFORMANCE');

create type public.live_broadcast_status as enum (
  'DRAFT', 'SCHEDULED', 'PREPARING', 'READY', 'LIVE',
  'RECONNECTING', 'ENDED', 'FAILED', 'CANCELLED', 'SUSPENDED'
);

create table if not exists public.live_broadcasts (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  created_by uuid not null references public.profiles(id),
  type public.live_broadcast_type not null,
  title text not null check (char_length(title) between 3 and 120),
  description text check (description is null or char_length(description) <= 2000),
  performer_name text check (performer_name is null or char_length(performer_name) <= 120),
  event_name text check (event_name is null or char_length(event_name) <= 120),
  poster_url text,
  status public.live_broadcast_status not null default 'DRAFT',
  scheduled_start_at timestamptz,
  scheduled_end_at timestamptz,
  started_at timestamptz,
  ended_at timestamptz,
  provider text not null default 'cloudflare',
  provider_input_id text,
  provider_playback_id text,
  failure_reason text,
  rights_acknowledged boolean not null default false,
  privacy_acknowledged boolean not null default false,
  last_provider_sync_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (scheduled_end_at is null or scheduled_start_at is null or scheduled_end_at > scheduled_start_at)
);

create unique index if not exists live_broadcast_one_active_per_club
  on public.live_broadcasts(club_id)
  where status in ('PREPARING', 'READY', 'LIVE', 'RECONNECTING');

create index if not exists live_broadcast_public_idx
  on public.live_broadcasts(status, scheduled_start_at, started_at desc);
create index if not exists live_broadcast_club_idx
  on public.live_broadcasts(club_id, created_at desc);

create table if not exists public.live_broadcast_events (
  id uuid primary key default gen_random_uuid(),
  broadcast_id uuid not null references public.live_broadcasts(id) on delete cascade,
  event_type text not null,
  provider_event_id text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create unique index if not exists live_broadcast_event_provider_id_idx
  on public.live_broadcast_events(provider_event_id)
  where provider_event_id is not null;

create table if not exists public.live_stream_reports (
  id uuid primary key default gen_random_uuid(),
  broadcast_id uuid not null references public.live_broadcasts(id) on delete cascade,
  reporter_id uuid references public.profiles(id) on delete set null,
  reason text not null check (reason in ('privacy', 'copyright', 'harmful', 'inappropriate', 'illegal', 'other')),
  details text check (details is null or char_length(details) <= 2000),
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);

create index if not exists live_stream_reports_status_idx
  on public.live_stream_reports(status, created_at desc);

create table if not exists public.live_moderation_actions (
  id uuid primary key default gen_random_uuid(),
  broadcast_id uuid references public.live_broadcasts(id) on delete cascade,
  club_id uuid references public.clubs(id) on delete cascade,
  admin_id uuid not null references public.profiles(id),
  action text not null check (action in ('hide', 'stop', 'suspend_venue', 'reinstate_venue')),
  reason text not null check (char_length(reason) between 3 and 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.live_venue_privileges (
  club_id uuid primary key references public.clubs(id) on delete cascade,
  suspended boolean not null default false,
  suspended_reason text,
  suspended_at timestamptz,
  suspended_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

create or replace view public.live_public_broadcasts
with (security_barrier = true)
as
select
  b.id,
  b.club_id,
  b.type,
  b.title,
  b.description,
  b.performer_name,
  b.event_name,
  b.poster_url,
  b.status,
  b.scheduled_start_at,
  b.scheduled_end_at,
  b.started_at,
  b.ended_at,
  b.provider_playback_id,
  b.created_at,
  c.company_name as club_name,
  c.city,
  c.province,
  c.address,
  c.cover_image_url as club_cover_image_url,
  c.slug as club_slug
from public.live_broadcasts b
join public.clubs c on c.id = b.club_id
where c.status = 'active'
  and b.status in ('LIVE', 'RECONNECTING', 'SCHEDULED');

grant select on public.live_public_broadcasts to anon, authenticated;

drop trigger if exists live_broadcasts_updated_at on public.live_broadcasts;
create trigger live_broadcasts_updated_at before update on public.live_broadcasts
for each row execute function public.set_updated_at();

alter table public.live_broadcasts enable row level security;
alter table public.live_broadcast_events enable row level security;
alter table public.live_stream_reports enable row level security;
alter table public.live_moderation_actions enable row level security;
alter table public.live_venue_privileges enable row level security;

drop policy if exists "live_public_safe_read" on public.live_broadcasts;
drop policy if exists "live_owner_admin_read" on public.live_broadcasts;
create policy "live_owner_admin_read" on public.live_broadcasts
for select using (
  created_by = auth.uid()
  or public.owns_club(club_id)
  or public.is_admin()
);

revoke all on public.live_broadcasts from anon, authenticated;
revoke all on public.live_broadcast_events from anon, authenticated;
revoke all on public.live_stream_reports from anon, authenticated;
revoke all on public.live_moderation_actions from anon, authenticated;
revoke all on public.live_venue_privileges from anon, authenticated;

drop policy if exists "live_events_owner_admin_read" on public.live_broadcast_events;
create policy "live_events_owner_admin_read" on public.live_broadcast_events
for select using (
  exists (
    select 1 from public.live_broadcasts b
    where b.id = broadcast_id
      and (b.created_by = auth.uid() or public.owns_club(b.club_id) or public.is_admin())
  )
);

drop policy if exists "live_reports_insert_own" on public.live_stream_reports;
create policy "live_reports_insert_own" on public.live_stream_reports
for insert with check (
  reporter_id is null or reporter_id = auth.uid()
);

drop policy if exists "live_reports_admin_read" on public.live_stream_reports;
create policy "live_reports_admin_read" on public.live_stream_reports
for select using (public.is_admin());

drop policy if exists "live_moderation_admin" on public.live_moderation_actions;
create policy "live_moderation_admin" on public.live_moderation_actions
for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "live_privileges_admin" on public.live_venue_privileges;
create policy "live_privileges_admin" on public.live_venue_privileges
for all using (public.is_admin()) with check (public.is_admin());
