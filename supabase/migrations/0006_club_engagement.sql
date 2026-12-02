create table if not exists public.club_profile_views (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  viewer_key text not null,
  user_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (club_id, viewer_key)
);

create table if not exists public.club_comments (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  author_name text not null,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create index if not exists club_profile_views_club_idx on public.club_profile_views(club_id);
create index if not exists club_comments_club_idx on public.club_comments(club_id, created_at desc);

create table if not exists public.club_shares (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  platform text not null default 'link',
  created_at timestamptz not null default now()
);

create index if not exists club_shares_club_idx on public.club_shares(club_id);

alter table public.club_profile_views enable row level security;
alter table public.club_comments enable row level security;
alter table public.club_shares enable row level security;

drop policy if exists "club_profile_views_public_read" on public.club_profile_views;
create policy "club_profile_views_public_read" on public.club_profile_views
for select using (true);

drop policy if exists "club_profile_views_public_insert" on public.club_profile_views;
create policy "club_profile_views_public_insert" on public.club_profile_views
for insert to anon, authenticated with check (true);

drop policy if exists "club_comments_public_read" on public.club_comments;
create policy "club_comments_public_read" on public.club_comments
for select using (true);

drop policy if exists "club_comments_insert_own" on public.club_comments;
create policy "club_comments_insert_own" on public.club_comments
for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "club_comments_delete_own" on public.club_comments;
create policy "club_comments_delete_own" on public.club_comments
for delete to authenticated using (user_id = auth.uid() or public.owns_club(club_id) or public.is_admin());

drop policy if exists "club_shares_public_read" on public.club_shares;
create policy "club_shares_public_read" on public.club_shares
for select using (true);

drop policy if exists "club_shares_public_insert" on public.club_shares;
create policy "club_shares_public_insert" on public.club_shares
for insert to anon, authenticated with check (true);

drop policy if exists "favorites_public_read" on public.favorites;
create policy "favorites_public_read" on public.favorites
for select using (true);

grant select on public.club_profile_views to anon, authenticated;
grant insert on public.club_profile_views to anon, authenticated;
grant select, insert, delete on public.club_comments to anon, authenticated;
grant select, insert on public.club_shares to anon, authenticated;
