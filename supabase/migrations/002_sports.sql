-- Sport-agnostic workouts + single-user settings

alter table public.workouts add column if not exists sport text;
alter table public.workouts add column if not exists title text;
alter table public.workouts add column if not exists rpe numeric;
alter table public.workouts add column if not exists distance_km numeric;
alter table public.workouts add column if not exists pace_min_per_km numeric;
alter table public.workouts add column if not exists speed_kmh numeric;
alter table public.workouts add column if not exists laps integer;
alter table public.workouts add column if not exists indoor boolean;
alter table public.workouts add column if not exists notes text;

create table if not exists public.settings (
  id text primary key default 'default',
  sport_focus text not null default 'gym',
  weekly_session_target integer not null default 3,
  updated_at timestamptz not null default now()
);

insert into public.settings (id, sport_focus, weekly_session_target)
values ('default', 'gym', 3)
on conflict (id) do nothing;

alter table public.settings enable row level security;
