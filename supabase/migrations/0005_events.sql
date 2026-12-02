create table if not exists public.club_events (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  description text check (description is null or char_length(description) <= 2000),
  event_date date not null,
  event_time time,
  poster_url text,
  created_at timestamptz not null default now()
);

create index if not exists club_events_club_date_idx
  on public.club_events(club_id, event_date desc, event_time desc);
create index if not exists club_events_date_idx
  on public.club_events(event_date, event_time);

create or replace function public.enforce_club_past_event_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  local_today date := timezone('Africa/Johannesburg', now())::date;
  past_event_count integer;
begin
  if new.event_date < local_today then
    perform pg_advisory_xact_lock(hashtext(new.club_id::text)::bigint);
    select count(*) into past_event_count
    from public.club_events
    where club_id = new.club_id
      and event_date < local_today;

    if past_event_count >= 3 then
      raise exception 'A venue can post at most three past events'
        using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists club_events_past_limit on public.club_events;
create trigger club_events_past_limit
before insert on public.club_events
for each row execute function public.enforce_club_past_event_limit();

alter table public.club_events enable row level security;

drop policy if exists "club_events_read_public_or_owner" on public.club_events;
create policy "club_events_read_public_or_owner" on public.club_events
for select using (
  public.is_admin()
  or public.owns_club(club_id)
  or exists (
    select 1 from public.clubs c
    where c.id = club_id and c.status = 'active'
  )
);

drop policy if exists "club_events_owner_insert" on public.club_events;
create policy "club_events_owner_insert" on public.club_events
for insert to authenticated
with check (public.owns_club(club_id) and created_by = auth.uid());

drop policy if exists "club_events_owner_delete" on public.club_events;
create policy "club_events_owner_delete" on public.club_events
for delete to authenticated
using (public.owns_club(club_id) or public.is_admin());

grant select on public.club_events to anon, authenticated;
grant insert, delete on public.club_events to authenticated;

create or replace view public.public_events
with (security_barrier = true)
as
with event_cutoff as (
  select timezone('Africa/Johannesburg', now())::date as local_today
),
ranked_events as (
  select
    e.id,
    e.club_id,
    e.title,
    e.description,
    e.event_date,
    e.event_time,
    e.poster_url,
    e.created_at,
    c.company_name as venue_name,
    c.city as venue_city,
    c.province as venue_province,
    c.slug as venue_slug,
    e.event_date < cutoff.local_today as is_past,
    row_number() over (
      partition by e.club_id
      order by
        case when e.event_date < cutoff.local_today then 0 else 1 end,
        e.event_date desc,
        e.event_time desc nulls last,
        e.created_at desc
    ) as venue_event_rank
  from public.club_events e
  join public.clubs c on c.id = e.club_id
  cross join event_cutoff cutoff
  where c.status = 'active'
)
select
  id,
  club_id,
  title,
  description,
  event_date,
  event_time,
  poster_url,
  created_at,
  venue_name,
  venue_city,
  venue_province,
  venue_slug
from ranked_events
where not is_past or venue_event_rank <= 3;

grant select on public.public_events to anon, authenticated;
