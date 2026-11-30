-- Watch ingest: store active kcal + max HR, keep duration as minutes with seconds,
-- and grant the workouts table to bitacora_app. Idempotent.

alter table public.workouts add column if not exists sport text;
alter table public.workouts add column if not exists title text;
alter table public.workouts add column if not exists rpe numeric;
alter table public.workouts add column if not exists distance_km numeric;
alter table public.workouts add column if not exists pace_min_per_km numeric;
alter table public.workouts add column if not exists speed_kmh numeric;
alter table public.workouts add column if not exists laps integer;
alter table public.workouts add column if not exists indoor boolean;
alter table public.workouts add column if not exists notes text;
alter table public.workouts add column if not exists active_kcal numeric;
alter table public.workouts add column if not exists max_hr integer;

alter table public.workouts alter column duration_min type numeric using duration_min::numeric;

create unique index if not exists workouts_external_id_uidx on public.workouts (external_id) where external_id is not null;
create index if not exists workouts_start_at_idx on public.workouts (start_at) where start_at is not null;

alter table public.workouts enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'bitacora_app') then
    grant select, insert, update, delete on public.workouts to bitacora_app;
  else
    raise notice 'role bitacora_app does not exist; skipped grants';
  end if;
end $$;
