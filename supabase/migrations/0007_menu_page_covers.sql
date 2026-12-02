alter table public.clubs
  add column if not exists drinks_cover_image_url text,
  add column if not exists food_cover_image_url text;
