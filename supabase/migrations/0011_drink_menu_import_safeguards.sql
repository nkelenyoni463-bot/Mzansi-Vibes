create table if not exists public.drink_menu_import_rate_limits (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count between 1 and 6)
);

alter table public.drink_menu_import_rate_limits enable row level security;
revoke all on public.drink_menu_import_rate_limits from anon, authenticated;

create or replace function public.consume_drink_menu_import_rate_limit()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_owner_id uuid := auth.uid();
  v_now timestamptz := clock_timestamp();
  v_window_started_at timestamptz;
  v_request_count integer;
begin
  if v_owner_id is null or not exists (
    select 1
    from public.profiles p
    join public.clubs c on c.owner_id = p.id
    where p.id = v_owner_id and p.role = 'club_owner'
  ) then
    raise exception 'Not authorized to import a venue menu.' using errcode = '42501';
  end if;

  insert into public.drink_menu_import_rate_limits as current_limit
    (owner_id, window_started_at, request_count)
  values (v_owner_id, v_now, 1)
  on conflict (owner_id) do update
  set
    window_started_at = case
      when current_limit.window_started_at <= v_now - interval '10 minutes' then v_now
      else current_limit.window_started_at
    end,
    request_count = case
      when current_limit.window_started_at <= v_now - interval '10 minutes' then 1
      else least(current_limit.request_count + 1, 6)
    end
  returning window_started_at, request_count
  into v_window_started_at, v_request_count;

  return jsonb_build_object(
    'allowed', v_request_count <= 5,
    'retry_after_seconds', case
      when v_request_count <= 5 then 0
      else greatest(1, ceil(extract(epoch from (
        v_window_started_at + interval '10 minutes' - v_now
      )))::integer)
    end
  );
end;
$$;

revoke all on function public.consume_drink_menu_import_rate_limit() from public, anon;
grant execute on function public.consume_drink_menu_import_rate_limit() to authenticated;

create or replace function public.approve_drink_menu_import(
  p_items jsonb,
  p_confirm_duplicates boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  v_owner_id uuid := auth.uid();
  v_club_id uuid;
  v_item jsonb;
  v_item_index integer := 0;
  v_name text;
  v_brand text;
  v_category text;
  v_package_size text;
  v_volume_ml integer;
  v_volume_number numeric;
  v_price numeric;
  v_description text;
  v_availability boolean;
  v_confirm_duplicates boolean := coalesce(p_confirm_duplicates, false);
  v_duplicates jsonb := '[]'::jsonb;
  v_duplicate boolean;
  v_inserted integer := 0;
begin
  if v_owner_id is null then
    raise exception 'Not authorized to import a venue menu.' using errcode = '42501';
  end if;

  select c.id into v_club_id
  from public.clubs c
  join public.profiles p on p.id = c.owner_id
  where c.owner_id = v_owner_id and p.role = 'club_owner'
  order by c.created_at
  limit 1;

  if v_club_id is null then
    raise exception 'No authorized venue was found.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Select between 1 and 500 menu items.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 500 then
    raise exception 'Select between 1 and 500 menu items.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_club_id::text, 1743));

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_item_index := v_item_index + 1;
    if jsonb_typeof(v_item) <> 'object' then
      raise exception 'Menu item % is invalid.', v_item_index using errcode = '22023';
    end if;

    v_name := nullif(btrim(v_item->>'name'), '');
    v_brand := btrim(coalesce(v_item->>'brand', ''));
    v_category := v_item->>'category';
    v_package_size := nullif(btrim(v_item->>'package_size'), '');
    v_description := nullif(left(btrim(coalesce(v_item->>'description', '')), 500), '');
    if jsonb_typeof(v_item->'name') is distinct from 'string'
      or jsonb_typeof(v_item->'category') is distinct from 'string'
      or jsonb_typeof(v_item->'package_size') is distinct from 'string'
      or (v_item->'brand' is not null and jsonb_typeof(v_item->'brand') not in ('string', 'null'))
      or (v_item->'description' is not null and jsonb_typeof(v_item->'description') not in ('string', 'null')) then
      raise exception 'Menu item % has invalid text fields.', v_item_index using errcode = '22023';
    end if;
    if v_item->'availability' is not null
      and jsonb_typeof(v_item->'availability') not in ('boolean', 'null') then
      raise exception 'Menu item % has invalid availability.', v_item_index using errcode = '22023';
    end if;
    if v_item->'incomplete_approved' is not null
      and jsonb_typeof(v_item->'incomplete_approved') not in ('boolean', 'null') then
      raise exception 'Menu item % has invalid confirmation.', v_item_index using errcode = '22023';
    end if;
    v_availability := coalesce((v_item->>'availability')::boolean, true);

    if v_name is null or length(v_name) > 120
      or length(v_brand) > 100
      or v_package_size is null or length(v_package_size) > 80
      or v_category is null or v_category not in (
        'Beer', 'Cider', 'Wine', 'Champagne and sparkling wine', 'Whisky',
        'Vodka', 'Gin', 'Rum', 'Brandy', 'Tequila', 'Other spirits',
        'Cocktails', 'Shooters', 'Soft drinks', 'Water', 'Energy drinks',
        'Juices', 'Mixers', 'Non-alcoholic drinks', 'Other',
        'Ready-to-drink beverages', 'Cognac', 'Champagne',
        'Soft Drinks and Mixers', 'Non-alcoholic beverages'
      )
      or jsonb_typeof(v_item->'price') is distinct from 'number' then
      raise exception 'Menu item % has invalid required details.', v_item_index using errcode = '22023';
    end if;

    v_price := (v_item->>'price')::numeric;
    if v_price <= 0 or v_price > 1000000 then
      raise exception 'Menu item % has an invalid price.', v_item_index using errcode = '22023';
    end if;

    if v_item->'volume_ml' is null or jsonb_typeof(v_item->'volume_ml') = 'null' then
      v_volume_ml := null;
      if coalesce((v_item->>'incomplete_approved')::boolean, false) is not true then
        raise exception 'Confirm the missing or unclear volume for menu item %.', v_item_index using errcode = '22023';
      end if;
    else
      if jsonb_typeof(v_item->'volume_ml') <> 'number' then
        raise exception 'Menu item % has an invalid volume.', v_item_index using errcode = '22023';
      end if;
      v_volume_number := (v_item->>'volume_ml')::numeric;
      if v_volume_number < 1 or v_volume_number > 20000 or trunc(v_volume_number) <> v_volume_number then
        raise exception 'Menu item % has an invalid volume.', v_item_index using errcode = '22023';
      end if;
      v_volume_ml := v_volume_number::integer;
    end if;

    v_duplicate := exists (
      select 1
      from public.venue_drinks d
      where d.club_id = v_club_id
        and lower(btrim(d.name)) = lower(v_name)
        and lower(btrim(coalesce(d.brand, ''))) = lower(v_brand)
        and lower(btrim(d.package_size)) = lower(v_package_size)
        and d.volume_ml is not distinct from v_volume_ml
    );

    if not v_duplicate and not v_confirm_duplicates then
      v_duplicate := exists (
        select 1
        from jsonb_array_elements(p_items) with ordinality earlier(value, item_number)
        where earlier.item_number < v_item_index
          and lower(btrim(earlier.value->>'name')) = lower(v_name)
          and lower(btrim(coalesce(earlier.value->>'brand', ''))) = lower(v_brand)
          and lower(btrim(earlier.value->>'package_size')) = lower(v_package_size)
          and case
            when earlier.value->'volume_ml' is null or jsonb_typeof(earlier.value->'volume_ml') = 'null'
              then null::integer
            else (earlier.value->>'volume_ml')::integer
          end is not distinct from v_volume_ml
      );
    end if;

    if v_duplicate then
      v_duplicates := v_duplicates || jsonb_build_array(jsonb_build_object(
        'item_index', v_item_index,
        'name', v_name,
        'brand', v_brand,
        'package_size', v_package_size,
        'volume_ml', v_volume_ml
      ));
      continue;
    end if;

    if v_confirm_duplicates then
      insert into public.venue_drinks (
        club_id, brand, name, category, package_size, volume_ml,
        description, price, availability
      ) values (
        v_club_id, v_brand, v_name, v_category, v_package_size, v_volume_ml,
        v_description, v_price, v_availability
      );
      v_inserted := v_inserted + 1;
    end if;
  end loop;

  if jsonb_array_length(v_duplicates) > 0 and not v_confirm_duplicates then
    return jsonb_build_object(
      'inserted', 0,
      'duplicates', v_duplicates,
      'requires_confirmation', true
    );
  end if;

  if not v_confirm_duplicates then
    for v_item in select value from jsonb_array_elements(p_items)
    loop
      insert into public.venue_drinks (
        club_id, brand, name, category, package_size, volume_ml,
        description, price, availability
      ) values (
        v_club_id,
        btrim(coalesce(v_item->>'brand', '')),
        btrim(v_item->>'name'),
        v_item->>'category',
        btrim(v_item->>'package_size'),
        case when v_item->'volume_ml' is null or jsonb_typeof(v_item->'volume_ml') = 'null'
          then null else (v_item->>'volume_ml')::integer end,
        nullif(left(btrim(coalesce(v_item->>'description', '')), 500), ''),
        (v_item->>'price')::numeric,
        coalesce((v_item->>'availability')::boolean, true)
      );
      v_inserted := v_inserted + 1;
    end loop;
  end if;

  return jsonb_build_object(
    'inserted', v_inserted,
    'duplicates', v_duplicates,
    'requires_confirmation', false
  );
end;
$$;

revoke all on function public.approve_drink_menu_import(jsonb, boolean) from public, anon;
grant execute on function public.approve_drink_menu_import(jsonb, boolean) to authenticated;

notify pgrst, 'reload schema';
