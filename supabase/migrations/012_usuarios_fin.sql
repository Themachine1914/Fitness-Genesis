-- Cuentas separadas, paso 2 de 2. Correr SOLO cuando el código con cuentas esté en producción.
-- Quita las claves viejas de un solo usuario, para que otra persona pueda tener la misma fecha.
-- Se puede correr dos veces sin daño: si la tabla ya tiene la clave nueva, la deja igual.
begin;

do $$
declare
  t record;
  pk_name text;
  pk_has_user boolean;
begin
  for t in
    select * from (values
      ('daily_logs',      'daily_logs_user_date_uidx'),
      ('day_food_plans',  'day_food_plans_user_date_uidx'),
      ('menu_prefs',      'menu_prefs_user_item_uidx'),
      ('shopping_checks', 'shopping_checks_user_key_uidx'),
      ('health_samples',  'health_samples_user_key_uidx'),
      ('plan_docs',       'plan_docs_user_key_uidx')
    ) as v(tbl, idx)
  loop
    select c.conname,
           exists (
             select 1 from unnest(c.conkey) k
             join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k
             where a.attname = 'user_id'
           )
      into pk_name, pk_has_user
      from pg_constraint c
     where c.conrelid = ('public.' || t.tbl)::regclass and c.contype = 'p';

    if pk_name is not null and pk_has_user then
      continue; -- ya está hecho
    end if;
    if pk_name is not null then
      execute format('alter table public.%I drop constraint %I', t.tbl, pk_name);
    end if;
    execute format('alter table public.%I add primary key using index %I', t.tbl, t.idx);
  end loop;
end $$;

alter table public.workouts drop constraint if exists workouts_external_id_key;
drop index if exists public.workouts_external_id_uidx;

commit;
