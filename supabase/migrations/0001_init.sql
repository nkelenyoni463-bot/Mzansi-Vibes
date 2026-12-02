-- ZIYAWA schema, RLS, storage, and helpers
create extension if not exists "pgcrypto";

do $$ begin
  create type public.user_role as enum ('vibe_seeker', 'club_owner', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.club_status as enum ('pending_payment', 'active', 'suspended', 'canceled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.subscription_status as enum ('active', 'paused', 'canceled', 'lapsed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_status as enum ('pending', 'complete', 'failed', 'refunded');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.sa_province as enum (
    'Eastern Cape',
    'Free State',
    'Gauteng',
    'KwaZulu-Natal',
    'Limpopo',
    'Mpumalanga',
    'Northern Cape',
    'North West',
    'Western Cape'
  );
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'vibe_seeker',
  first_name text,
  last_name text,
  email text not null,
  popia_consent boolean not null default false,
  popia_consented_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.clubs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  company_name text not null,
  slug text unique,
  description text,
  address text not null,
  city text not null,
  province public.sa_province not null,
  phone text,
  email text,
  working_hours jsonb not null default '{}'::jsonb,
  capacity integer,
  dress_code text,
  cover_image_url text,
  social_links jsonb not null default '{}'::jsonb,
  status public.club_status not null default 'pending_payment',
  is_featured boolean not null default false,
  grace_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  payfast_token text,
  status public.subscription_status not null default 'paused',
  amount numeric(10, 2) not null default 200.00,
  next_billing_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  payfast_reference text unique,
  amount numeric(10, 2) not null,
  status public.payment_status not null default 'pending',
  payment_date timestamptz,
  raw_itn_data jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.alcohol_categories (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  name text not null,
  price numeric(10, 2) not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.food_menu_items (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  name text not null,
  description text,
  price numeric(10, 2) not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.club_gallery (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  image_url text not null,
  caption text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  club_id uuid not null references public.clubs (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, club_id)
);

create table if not exists public.breach_notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  status text not null default 'draft' check (status in ('draft', 'notified', 'resolved')),
  notified_at timestamptz,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create index if not exists clubs_status_idx on public.clubs (status);
create index if not exists clubs_city_idx on public.clubs (lower(city));
create index if not exists clubs_province_idx on public.clubs (province);
create index if not exists clubs_name_idx on public.clubs using gin (to_tsvector('simple', company_name));
create index if not exists clubs_featured_idx on public.clubs (is_featured) where is_featured = true;
create index if not exists payments_club_idx on public.payments (club_id, payment_date desc);
create index if not exists subscriptions_club_idx on public.subscriptions (club_id);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists clubs_updated_at on public.clubs;
create trigger clubs_updated_at before update on public.clubs
for each row execute function public.set_updated_at();

drop trigger if exists subscriptions_updated_at on public.subscriptions;
create trigger subscriptions_updated_at before update on public.subscriptions
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta_role text;
  assigned public.user_role;
begin
  meta_role := coalesce(new.raw_user_meta_data ->> 'role', 'vibe_seeker');
  if meta_role = 'club_owner' then
    assigned := 'club_owner';
  elsif meta_role = 'admin' then
    assigned := 'admin';
  else
    assigned := 'vibe_seeker';
  end if;

  insert into public.profiles (id, role, first_name, last_name, email, popia_consent, popia_consented_at)
  values (
    new.id,
    assigned,
    new.raw_user_meta_data ->> 'first_name',
    new.raw_user_meta_data ->> 'last_name',
    new.email,
    coalesce((new.raw_user_meta_data ->> 'popia_consent')::boolean, false),
    case when coalesce((new.raw_user_meta_data ->> 'popia_consent')::boolean, false)
      then now() else null end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.owns_club(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.clubs
    where id = target and owner_id = auth.uid()
  );
$$;

alter table public.profiles enable row level security;
alter table public.clubs enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;
alter table public.alcohol_categories enable row level security;
alter table public.food_menu_items enable row level security;
alter table public.club_gallery enable row level security;
alter table public.favorites enable row level security;
alter table public.breach_notifications enable row level security;

drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
for select using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
for update using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "clubs_public_read_active" on public.clubs;
create policy "clubs_public_read_active" on public.clubs
for select using (
  status = 'active'
  or owner_id = auth.uid()
  or public.is_admin()
);

drop policy if exists "clubs_owner_insert" on public.clubs;
create policy "clubs_owner_insert" on public.clubs
for insert with check (owner_id = auth.uid());

drop policy if exists "clubs_owner_update" on public.clubs;
create policy "clubs_owner_update" on public.clubs
for update using (owner_id = auth.uid() or public.is_admin());

drop policy if exists "clubs_admin_delete" on public.clubs;
create policy "clubs_admin_delete" on public.clubs
for delete using (public.is_admin());

drop policy if exists "subs_owner_read" on public.subscriptions;
create policy "subs_owner_read" on public.subscriptions
for select using (public.owns_club(club_id) or public.is_admin());

drop policy if exists "payments_owner_read" on public.payments;
create policy "payments_owner_read" on public.payments
for select using (public.owns_club(club_id) or public.is_admin());

drop policy if exists "alcohol_public_read" on public.alcohol_categories;
create policy "alcohol_public_read" on public.alcohol_categories
for select using (
  exists (select 1 from public.clubs c where c.id = club_id and (c.status = 'active' or c.owner_id = auth.uid() or public.is_admin()))
);

drop policy if exists "alcohol_owner_write" on public.alcohol_categories;
create policy "alcohol_owner_write" on public.alcohol_categories
for all using (public.owns_club(club_id) or public.is_admin())
with check (public.owns_club(club_id) or public.is_admin());

drop policy if exists "food_public_read" on public.food_menu_items;
create policy "food_public_read" on public.food_menu_items
for select using (
  exists (select 1 from public.clubs c where c.id = club_id and (c.status = 'active' or c.owner_id = auth.uid() or public.is_admin()))
);

drop policy if exists "food_owner_write" on public.food_menu_items;
create policy "food_owner_write" on public.food_menu_items
for all using (public.owns_club(club_id) or public.is_admin())
with check (public.owns_club(club_id) or public.is_admin());

drop policy if exists "gallery_public_read" on public.club_gallery;
create policy "gallery_public_read" on public.club_gallery
for select using (
  exists (select 1 from public.clubs c where c.id = club_id and (c.status = 'active' or c.owner_id = auth.uid() or public.is_admin()))
);

drop policy if exists "gallery_owner_write" on public.club_gallery;
create policy "gallery_owner_write" on public.club_gallery
for all using (public.owns_club(club_id) or public.is_admin())
with check (public.owns_club(club_id) or public.is_admin());

drop policy if exists "favorites_own" on public.favorites;
create policy "favorites_own" on public.favorites
for all using (user_id = auth.uid() or public.is_admin())
with check (user_id = auth.uid());

drop policy if exists "breach_admin" on public.breach_notifications;
create policy "breach_admin" on public.breach_notifications
for all using (public.is_admin()) with check (public.is_admin());

insert into storage.buckets (id, name, public)
values ('club-media', 'club-media', true)
on conflict (id) do nothing;

drop policy if exists "club_media_public_read" on storage.objects;
create policy "club_media_public_read" on storage.objects
for select using (bucket_id = 'club-media');

drop policy if exists "club_media_owner_write" on storage.objects;
create policy "club_media_owner_write" on storage.objects
for insert with check (
  bucket_id = 'club-media'
  and auth.role() = 'authenticated'
);

drop policy if exists "club_media_owner_update" on storage.objects;
create policy "club_media_owner_update" on storage.objects
for update using (bucket_id = 'club-media' and auth.role() = 'authenticated');

drop policy if exists "club_media_owner_delete" on storage.objects;
create policy "club_media_owner_delete" on storage.objects
for delete using (bucket_id = 'club-media' and auth.role() = 'authenticated');
