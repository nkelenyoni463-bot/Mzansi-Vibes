alter table public.venue_drinks
  drop constraint if exists venue_drinks_category_check;

alter table public.venue_drinks
  add constraint venue_drinks_category_check check (category in (
    'Beer',
    'Cider',
    'Wine',
    'Champagne and sparkling wine',
    'Whisky',
    'Vodka',
    'Gin',
    'Rum',
    'Brandy',
    'Tequila',
    'Other spirits',
    'Cocktails',
    'Shooters',
    'Soft drinks',
    'Water',
    'Energy drinks',
    'Juices',
    'Mixers',
    'Non-alcoholic drinks',
    'Other',
    'Ready-to-drink beverages',
    'Cognac',
    'Champagne',
    'Soft Drinks and Mixers',
    'Non-alcoholic beverages'
  ));
