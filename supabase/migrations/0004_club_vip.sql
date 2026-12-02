alter table public.clubs
  add column if not exists vip_available boolean not null default false,
  add column if not exists vip_price numeric(10, 2);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'clubs_vip_price_nonnegative'
      and conrelid = 'public.clubs'::regclass
  ) then
    alter table public.clubs
      add constraint clubs_vip_price_nonnegative
      check (vip_price is null or vip_price >= 0);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'clubs_vip_price_when_available'
      and conrelid = 'public.clubs'::regclass
  ) then
    alter table public.clubs
      add constraint clubs_vip_price_when_available
      check (not vip_available or vip_price is not null);
  end if;
end
$$;
