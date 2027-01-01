-- Perfil y rutina semanal (y lo que venga del plan) como documentos JSON.
create table if not exists public.plan_docs (
  key text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.plan_docs enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'bitacora_app') then
    grant select, insert, update, delete on public.plan_docs to bitacora_app;
  else
    raise notice 'role bitacora_app does not exist; skipped grants';
  end if;
end $$;
