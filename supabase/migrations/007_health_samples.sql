-- Health data from Apple Health (Health Auto Export today, the native app later).
-- One generic row per reading: metric + value + unit + time + source. Idempotent.

create table if not exists public.health_samples (
  metric text not null,
  start_at timestamptz not null,
  source text not null default '',
  end_at timestamptz,
  day date not null,
  value numeric,
  unit text not null default '',
  origin text not null default 'health_auto_export',
  extra jsonb,
  received_at timestamptz not null default now(),
  primary key (metric, start_at, source)
);

create index if not exists health_samples_day_idx on public.health_samples (day, metric);

create table if not exists public.health_imports (
  id bigserial primary key,
  received_at timestamptz not null default now(),
  origin text not null,
  samples integer not null default 0,
  workouts integer not null default 0,
  days text[] not null default '{}'::text[],
  warnings text[] not null default '{}'::text[]
);

alter table public.health_samples enable row level security;
alter table public.health_imports enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'bitacora_app') then
    grant select, insert, update, delete on public.health_samples to bitacora_app;
    grant select, insert, update, delete on public.health_imports to bitacora_app;
    grant usage, select on sequence public.health_imports_id_seq to bitacora_app;
  else
    raise notice 'role bitacora_app does not exist; skipped grants';
  end if;
end $$;
