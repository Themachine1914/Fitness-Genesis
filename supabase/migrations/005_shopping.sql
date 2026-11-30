-- Shopping list check-off, weekly budget, optional alcohol SKUs, and calorie-distribution scenario.
-- Idempotent. Grants to role bitacora_app when that role exists.

alter table public.settings add column if not exists split_scenario text;
alter table public.settings add column if not exists weekly_budget_rd integer;
alter table public.settings add column if not exists alcohol_shopping text[] not null default '{}'::text[];

update public.settings set split_scenario = 'balanceado' where id = 'default' and split_scenario is null;

alter table public.day_food_plans add column if not exists split_scenario text;

create table if not exists public.shopping_checks (
  product_id text not null,
  range_start date not null,
  weeks integer not null default 1,
  bought boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (product_id, range_start, weeks)
);

create index if not exists shopping_checks_range_idx on public.shopping_checks (range_start, weeks);

alter table public.shopping_checks enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'bitacora_app') then
    grant select, insert, update, delete on public.shopping_checks to bitacora_app;
    grant select, update on public.settings to bitacora_app;
    grant select, insert, update, delete on public.day_food_plans to bitacora_app;
  else
    raise notice 'role bitacora_app does not exist; skipped grants';
  end if;
end $$;
