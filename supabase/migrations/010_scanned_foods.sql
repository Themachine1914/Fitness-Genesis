-- Productos escaneados por código de barras (Open Food Facts, etiqueta leída con IA o corregidos a mano).
create table if not exists public.scanned_foods (
  barcode text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.scanned_foods enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'bitacora_app') then
    grant select, insert, update, delete on public.scanned_foods to bitacora_app;
  else
    raise notice 'role bitacora_app does not exist; skipped grants';
  end if;
end $$;
