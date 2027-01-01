-- Cuentas separadas, paso 1 de 2. Seguro con el código actual: todo lo que existe
-- pasa al usuario 'genesis' (default) y las claves viejas se quedan hasta el paso 2.
create table if not exists public.app_users (
  id text primary key,
  name text not null,
  password_hash text,
  ingest_token_hash text unique,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

insert into public.app_users (id, name, is_admin)
values ('genesis', 'Genesis', true)
on conflict (id) do nothing;

alter table public.daily_logs      add column if not exists user_id text not null default 'genesis';
alter table public.workouts        add column if not exists user_id text not null default 'genesis';
alter table public.meals           add column if not exists user_id text not null default 'genesis';
alter table public.planned_meals   add column if not exists user_id text not null default 'genesis';
alter table public.day_food_plans  add column if not exists user_id text not null default 'genesis';
alter table public.menu_prefs      add column if not exists user_id text not null default 'genesis';
alter table public.shopping_checks add column if not exists user_id text not null default 'genesis';
alter table public.health_samples  add column if not exists user_id text not null default 'genesis';
alter table public.health_imports  add column if not exists user_id text not null default 'genesis';
alter table public.plan_docs       add column if not exists user_id text not null default 'genesis';

-- Claves nuevas por usuario (las usa el código nuevo para "on conflict").
create unique index if not exists daily_logs_user_date_uidx      on public.daily_logs (user_id, date);
create unique index if not exists day_food_plans_user_date_uidx  on public.day_food_plans (user_id, date);
create unique index if not exists menu_prefs_user_item_uidx      on public.menu_prefs (user_id, menu_item_id);
create unique index if not exists shopping_checks_user_key_uidx  on public.shopping_checks (user_id, product_id, range_start, weeks);
create unique index if not exists health_samples_user_key_uidx   on public.health_samples (user_id, metric, start_at, source);
create unique index if not exists plan_docs_user_key_uidx        on public.plan_docs (user_id, key);
create unique index if not exists workouts_user_external_uidx    on public.workouts (user_id, external_id) where external_id is not null;

create index if not exists workouts_user_date_idx       on public.workouts (user_id, date);
create index if not exists meals_user_date_idx          on public.meals (user_id, date);
create index if not exists planned_meals_user_date_idx  on public.planned_meals (user_id, date);
create index if not exists health_samples_user_day_idx  on public.health_samples (user_id, day, metric);

alter table public.app_users enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'bitacora_app') then
    grant select, insert, update, delete on public.app_users to bitacora_app;
  else
    raise notice 'role bitacora_app does not exist; skipped grants';
  end if;
end $$;
