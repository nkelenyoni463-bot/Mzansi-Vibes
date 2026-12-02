alter table public.clubs
  add column if not exists music_types text[] not null default '{}',
  add column if not exists artist_lineup text;

create table if not exists public.club_ratings (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (club_id, user_id)
);

create index if not exists club_ratings_club_idx
  on public.club_ratings (club_id);

alter table public.club_ratings enable row level security;

drop policy if exists "club_ratings_read_own" on public.club_ratings;
create policy "club_ratings_read_own" on public.club_ratings
for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists "club_ratings_insert_own" on public.club_ratings;
create policy "club_ratings_insert_own" on public.club_ratings
for insert with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.clubs c
    where c.id = club_id and c.status = 'active'
  )
);

drop policy if exists "club_ratings_update_own" on public.club_ratings;
create policy "club_ratings_update_own" on public.club_ratings
for update using (user_id = auth.uid())
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.clubs c
    where c.id = club_id and c.status = 'active'
  )
);

drop trigger if exists club_ratings_updated_at on public.club_ratings;
create trigger club_ratings_updated_at before update on public.club_ratings
for each row execute function public.set_updated_at();

create or replace view public.club_rating_summaries as
select
  club_id,
  round(avg(rating)::numeric, 1) as average_rating,
  count(*)::integer as rating_count
from public.club_ratings
group by club_id;

grant select, insert, update on public.club_ratings to authenticated;
grant select on public.club_rating_summaries to anon, authenticated;
