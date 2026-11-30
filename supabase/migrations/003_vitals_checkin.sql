-- Vitals + 10s check-in (HRV, bedtime, hunger). Idempotent.
-- Resting HR, morning BP, sleep hours, mood/stress, drinks and waist already exist.
-- Keeps the singleton settings row from 002_sports.sql.

alter table public.daily_logs add column if not exists hrv_ms numeric;
alter table public.daily_logs add column if not exists bedtime text;
alter table public.daily_logs add column if not exists hunger integer;

comment on column public.daily_logs.hrv_ms is 'HRV RMSSD in milliseconds';
comment on column public.daily_logs.bedtime is 'Bedtime HH:MM in America/Santo_Domingo';
comment on column public.daily_logs.hunger is 'Hunger 1-5 from the daily check-in';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'daily_logs_hunger_range'
      and conrelid = 'public.daily_logs'::regclass
  ) then
    alter table public.daily_logs
      add constraint daily_logs_hunger_range
      check (hunger is null or hunger between 1 and 5);
  end if;
end $$;

insert into public.settings (id, sport_focus, weekly_session_target)
values ('default', 'gym', 3)
on conflict (id) do nothing;
