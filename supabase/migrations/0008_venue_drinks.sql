create table if not exists public.venue_drinks (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  brand text not null default '',
  name text not null,
  category text not null,
  package_size text not null,
  volume_ml integer check (volume_ml is null or volume_ml between 1 and 20000),
  description text,
  image_url text,
  price numeric(10, 2) not null check (price > 0 and price <= 1000000),
  availability boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint venue_drinks_name_not_empty check (length(trim(name)) > 0),
  constraint venue_drinks_package_not_empty check (length(trim(package_size)) > 0),
  constraint venue_drinks_category_check check (category in (
    'Beer', 'Cider', 'Ready-to-drink beverages', 'Whisky', 'Cognac',
    'Brandy', 'Vodka', 'Gin', 'Rum', 'Champagne', 'Wine',
    'Soft Drinks and Mixers', 'Non-alcoholic beverages'
  ))
);

alter table public.venue_drinks
  add column if not exists category text;

alter table public.venue_drinks
  add column if not exists brand text not null default '';

alter table public.venue_drinks
  add column if not exists name text;

do $$
begin
  if exists (select 1 from public.venue_drinks where category is null) then
    raise exception 'Set a category for every existing venue_drinks row before applying this migration.';
  end if;

  if exists (
    select 1
    from public.venue_drinks
    where name is null or length(trim(name)) = 0
  ) then
    raise exception 'Set a name for every existing venue_drinks row before applying this migration.';
  end if;

  alter table public.venue_drinks
    alter column category set not null;

  alter table public.venue_drinks
    alter column name set not null;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.venue_drinks'::regclass
      and conname = 'venue_drinks_category_check'
  ) then
    alter table public.venue_drinks
      add constraint venue_drinks_category_check check (category in (
        'Beer', 'Cider', 'Ready-to-drink beverages', 'Whisky', 'Cognac',
        'Brandy', 'Vodka', 'Gin', 'Rum', 'Champagne', 'Wine',
        'Soft Drinks and Mixers', 'Non-alcoholic beverages'
      ));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.venue_drinks'::regclass
      and conname = 'venue_drinks_name_not_empty'
  ) then
    alter table public.venue_drinks
      add constraint venue_drinks_name_not_empty check (length(trim(name)) > 0);
  end if;
end;
$$;

create index if not exists venue_drinks_club_category_idx on public.venue_drinks (club_id, category);
create index if not exists venue_drinks_name_search_idx
  on public.venue_drinks using gin (to_tsvector('simple', brand || ' ' || name));

create or replace function public.set_venue_drinks_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists venue_drinks_updated_at on public.venue_drinks;
create trigger venue_drinks_updated_at before update on public.venue_drinks
for each row execute function public.set_venue_drinks_updated_at();

alter table public.venue_drinks enable row level security;

drop policy if exists "venue_drinks_public_read" on public.venue_drinks;
drop policy if exists "venue_drinks_owner_read" on public.venue_drinks;
drop policy if exists "venue_drinks_owner_write" on public.venue_drinks;

create policy "venue_drinks_public_read" on public.venue_drinks
for select using (
  exists (select 1 from public.clubs c where c.id = club_id and c.status = 'active')
);

create policy "venue_drinks_owner_read" on public.venue_drinks
for select using (public.owns_club(club_id) or public.is_admin());

create policy "venue_drinks_owner_write" on public.venue_drinks
for all using (public.owns_club(club_id) or public.is_admin())
with check (public.owns_club(club_id) or public.is_admin());

drop policy if exists "drink_images_public_read" on storage.objects;
drop policy if exists "drink_images_owner_insert" on storage.objects;
drop policy if exists "drink_images_owner_update" on storage.objects;
drop policy if exists "drink_images_owner_delete" on storage.objects;
drop policy if exists "drink_images_owner_or_admin_insert" on storage.objects;
drop policy if exists "drink_images_owner_or_admin_update" on storage.objects;
drop policy if exists "drink_images_owner_or_admin_delete" on storage.objects;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('drink-images', 'drink-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

create policy "drink_images_public_read" on storage.objects
for select using (bucket_id = 'drink-images');
create policy "drink_images_owner_insert" on storage.objects
for insert with check (
  bucket_id = 'drink-images'
  and auth.role() = 'authenticated'
  and (storage.foldername(name))[1] = auth.uid()::text
);
create policy "drink_images_owner_update" on storage.objects
for update using (
  bucket_id = 'drink-images'
  and auth.role() = 'authenticated'
  and (storage.foldername(name))[1] = auth.uid()::text
);
create policy "drink_images_owner_delete" on storage.objects
for delete using (
  bucket_id = 'drink-images'
  and auth.role() = 'authenticated'
  and (storage.foldername(name))[1] = auth.uid()::text
);
