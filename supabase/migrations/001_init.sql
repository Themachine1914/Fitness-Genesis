-- Bitácora Genesis — single-user health log
-- Apply in the SQL editor or: supabase db push / MCP apply_migration

create table if not exists public.daily_logs (
  date date primary key,
  weight_lb numeric,
  waist_in numeric,
  bp_systolic integer,
  bp_diastolic integer,
  pulse integer,
  sleep_hours numeric,
  steps integer,
  active_calories integer,
  resting_hr integer,
  alcohol_drinks numeric,
  calories_manual integer,
  protein_manual_g numeric,
  mood integer,
  stress integer,
  notes text,
  source text,
  updated_at timestamptz not null default now()
);

create table if not exists public.workouts (
  id text primary key,
  date date not null,
  type text not null,
  duration_min integer,
  avg_hr integer,
  start_at text,
  source text not null,
  external_id text unique,
  created_at timestamptz not null default now()
);

create index if not exists workouts_date_idx on public.workouts (date);

create table if not exists public.meals (
  id text primary key,
  date date not null,
  meal_type text not null,
  description text not null default '',
  items jsonb not null default '[]'::jsonb,
  calories integer not null,
  protein_g numeric not null,
  carbs_g numeric not null,
  fat_g numeric not null,
  sodium_mg numeric not null,
  answers jsonb not null default '{}'::jsonb,
  photo_thumb text,
  used_ai boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists meals_date_idx on public.meals (date);

alter table public.daily_logs enable row level security;
alter table public.workouts enable row level security;
alter table public.meals enable row level security;

-- No public policies: the Next.js server uses DATABASE_URL (bypasses RLS).
