-- "Mi cucharón": size of his own serving ladle, in cups, for the food photo portions. Idempotent.
alter table public.settings add column if not exists ladle_cups numeric not null default 0.75;
