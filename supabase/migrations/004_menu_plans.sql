-- Planned meals, per-day food target, meal split, and menu preferences.
-- Idempotent. Does not overwrite an existing settings row's sport_focus.

alter table public.settings add column if not exists calorie_target integer;
alter table public.settings add column if not exists protein_target_g integer;
alter table public.settings add column if not exists split_desayuno integer;
alter table public.settings add column if not exists split_almuerzo integer;
alter table public.settings add column if not exists split_cena integer;
alter table public.settings add column if not exists split_merienda integer;

update public.settings set calorie_target = 2200 where id = 'default' and calorie_target is null;
update public.settings set protein_target_g = 180 where id = 'default' and protein_target_g is null;
update public.settings set split_desayuno = 25 where id = 'default' and split_desayuno is null;
update public.settings set split_almuerzo = 40 where id = 'default' and split_almuerzo is null;
update public.settings set split_cena = 25 where id = 'default' and split_cena is null;
update public.settings set split_merienda = 10 where id = 'default' and split_merienda is null;

insert into public.settings (
  id, sport_focus, weekly_session_target, calorie_target, protein_target_g,
  split_desayuno, split_almuerzo, split_cena, split_merienda
)
values ('default', 'gym', 3, 2200, 180, 25, 40, 25, 10)
on conflict (id) do nothing;

create table if not exists public.planned_meals (
  id text primary key,
  date date not null,
  meal_type text not null,
  menu_item_id text not null,
  name text not null,
  portion text,
  calories integer not null,
  protein_g numeric not null,
  scale numeric,
  low_sodium boolean,
  day_style text,
  created_at timestamptz not null default now()
);

alter table public.planned_meals add column if not exists scale numeric;
alter table public.planned_meals add column if not exists low_sodium boolean;
alter table public.planned_meals add column if not exists day_style text;

create index if not exists planned_meals_date_idx on public.planned_meals (date);

alter table public.planned_meals enable row level security;

create table if not exists public.day_food_plans (
  date date primary key,
  calorie_target integer not null,
  chosen_style text,
  updated_at timestamptz not null default now()
);

create index if not exists day_food_plans_updated_idx on public.day_food_plans (updated_at);

alter table public.day_food_plans enable row level security;

create table if not exists public.menu_prefs (
  menu_item_id text primary key,
  picks integer not null default 0,
  swaps_in integer not null default 0,
  swaps_out integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.menu_prefs enable row level security;
