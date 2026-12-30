-- SIRILA — 0027c: activity, movement goals and hydration (platform-enhancement P1)
-- Run this manually in the Supabase SQL Editor, after 0027b_user_data_deletion.sql.
-- This repo does not run migrations automatically and never uses the service-role key.
--
-- STATUS: approved by the owner to be added to the repo (30 Dec 2026).
-- VERIFIED 30 Dec 2026 on a throwaway local database (supabase/postgres
-- 17.12.0.012) after 0001–0027b; see supabase/MIGRATIONS.md. Applied to the
-- LOCAL development stack ONLY (127.0.0.1:54322) on 30 Dec 2026, owner
-- approval. NOT applied to staging or production (no hosted project).
--
-- Order: depends only on 0001–0027, 0027a and 0027b. It does not depend on,
-- and must not be applied together with, the held 0028–0054. The name sorts
-- after 0027b and before 0028, like 0027a/0027b, and shares their Supabase
-- CLI caveat (the CLI filename pattern does not match it).
--
-- Design: docs/product/platform-enhancement/05-DAILY-ACTIVITY-AND-STEP-TRACKING.md
--   - Daily totals only. No samples, no location, no heart rate.
--   - One row per (user, local date, source). Sources are never summed.
--   - null means "not provided" and must never be shown as 0.
--   - Own-row RLS only. No admin read policy. No anon privileges.
--   - Replaces _purge_user_wellness_data() (from 0027b) with the same body
--     plus the three new tables, so "delete all my wellness data" and account
--     deletion remove activity and hydration too. No held migration redefines
--     that function (checked 30 Dec 2026).
--
-- After applying, the web app also needs: export sections for these tables,
-- the deletion-category entry for "Activity & water", and /activity moved out
-- of the development-only route list.

begin;

-- Prerequisite: 0027b deletion machinery and the profiles trigger function exist.
do $guard$
begin
  if to_regprocedure('public._purge_user_wellness_data(uuid)') is null
     or to_regprocedure('public.set_profiles_updated_at()') is null then
    raise exception '0027c prerequisite check failed: apply 0001–0027, 0027a and 0027b first. Nothing was changed.'
      using errcode = 'P0001';
  end if;
end
$guard$;

create table if not exists public.activity_daily (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  activity_date date not null,                 -- the user's local date
  source text not null,
  steps integer,                               -- null = not provided, never 0
  distance_m integer,
  active_minutes integer,
  timezone text,
  synced_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.activity_daily drop constraint if exists activity_daily_source_check;
alter table public.activity_daily add constraint activity_daily_source_check
  check (source in ('healthkit', 'health_connect', 'manual'));
alter table public.activity_daily drop constraint if exists activity_daily_values_check;
alter table public.activity_daily add constraint activity_daily_values_check
  check ((steps is null or steps between 0 and 200000)
     and (distance_m is null or distance_m between 0 and 500000)
     and (active_minutes is null or active_minutes between 0 and 1440));
alter table public.activity_daily drop constraint if exists activity_daily_has_value_check;
alter table public.activity_daily add constraint activity_daily_has_value_check
  check (steps is not null or distance_m is not null or active_minutes is not null);
-- Local dates can run up to one day ahead of the server's UTC date.
alter table public.activity_daily drop constraint if exists activity_daily_date_check;
alter table public.activity_daily add constraint activity_daily_date_check
  check (activity_date <= current_date + 1);
alter table public.activity_daily drop constraint if exists activity_daily_timezone_length_check;
alter table public.activity_daily add constraint activity_daily_timezone_length_check
  check (timezone is null or char_length(timezone) <= 64);
alter table public.activity_daily drop constraint if exists activity_daily_user_date_source_unique;
alter table public.activity_daily
  add constraint activity_daily_user_date_source_unique unique (user_id, activity_date, source);
create index if not exists activity_daily_user_date_idx on public.activity_daily (user_id, activity_date desc);
alter table public.activity_daily enable row level security;

drop policy if exists "Users can read own activity_daily" on public.activity_daily;
create policy "Users can read own activity_daily" on public.activity_daily for select using (auth.uid() = user_id);
drop policy if exists "Users can insert own activity_daily" on public.activity_daily;
create policy "Users can insert own activity_daily" on public.activity_daily for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update own activity_daily" on public.activity_daily;
create policy "Users can update own activity_daily" on public.activity_daily for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete own activity_daily" on public.activity_daily;
create policy "Users can delete own activity_daily" on public.activity_daily for delete using (auth.uid() = user_id);

-- 0027a lesson: no default privileges for anonymous visitors.
revoke all on public.activity_daily from anon;
grant select, insert, update, delete on public.activity_daily to authenticated;

drop trigger if exists activity_daily_set_updated_at on public.activity_daily;
create trigger activity_daily_set_updated_at before update on public.activity_daily
  for each row execute function public.set_profiles_updated_at();

create table if not exists public.movement_goals (
  user_id uuid primary key references auth.users (id) on delete cascade,
  daily_steps integer,
  daily_active_minutes integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.movement_goals drop constraint if exists movement_goals_values_check;
alter table public.movement_goals add constraint movement_goals_values_check
  check ((daily_steps is null or daily_steps between 500 and 50000)
     and (daily_active_minutes is null or daily_active_minutes between 5 and 600));

alter table public.movement_goals enable row level security;
drop policy if exists "Users can read own movement_goals" on public.movement_goals;
create policy "Users can read own movement_goals" on public.movement_goals for select using (auth.uid() = user_id);
drop policy if exists "Users can insert own movement_goals" on public.movement_goals;
create policy "Users can insert own movement_goals" on public.movement_goals for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update own movement_goals" on public.movement_goals;
create policy "Users can update own movement_goals" on public.movement_goals for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete own movement_goals" on public.movement_goals;
create policy "Users can delete own movement_goals" on public.movement_goals for delete using (auth.uid() = user_id);
revoke all on public.movement_goals from anon;
grant select, insert, update, delete on public.movement_goals to authenticated;
drop trigger if exists movement_goals_set_updated_at on public.movement_goals;
create trigger movement_goals_set_updated_at before update on public.movement_goals
  for each row execute function public.set_profiles_updated_at();

create table if not exists public.hydration_daily (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  entry_date date not null,
  glasses integer not null,
  daily_goal_glasses integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.hydration_daily drop constraint if exists hydration_daily_values_check;
alter table public.hydration_daily add constraint hydration_daily_values_check
  check (glasses between 0 and 40 and (daily_goal_glasses is null or daily_goal_glasses between 1 and 20));
alter table public.hydration_daily drop constraint if exists hydration_daily_date_check;
alter table public.hydration_daily add constraint hydration_daily_date_check
  check (entry_date <= current_date + 1);
alter table public.hydration_daily drop constraint if exists hydration_daily_user_date_unique;
alter table public.hydration_daily add constraint hydration_daily_user_date_unique unique (user_id, entry_date);
create index if not exists hydration_daily_user_date_idx on public.hydration_daily (user_id, entry_date desc);
alter table public.hydration_daily enable row level security;

drop policy if exists "Users can read own hydration_daily" on public.hydration_daily;
create policy "Users can read own hydration_daily" on public.hydration_daily for select using (auth.uid() = user_id);
drop policy if exists "Users can insert own hydration_daily" on public.hydration_daily;
create policy "Users can insert own hydration_daily" on public.hydration_daily for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update own hydration_daily" on public.hydration_daily;
create policy "Users can update own hydration_daily" on public.hydration_daily for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete own hydration_daily" on public.hydration_daily;
create policy "Users can delete own hydration_daily" on public.hydration_daily for delete using (auth.uid() = user_id);

-- 0027a lesson: no default privileges for anonymous visitors.
revoke all on public.hydration_daily from anon;
grant select, insert, update, delete on public.hydration_daily to authenticated;

drop trigger if exists hydration_daily_set_updated_at on public.hydration_daily;
create trigger hydration_daily_set_updated_at before update on public.hydration_daily
  for each row execute function public.set_profiles_updated_at();

-- ----------------------------------------------------------------------------
-- Deletion: extend the shared purge (copied from 0027b, plus three tables).
-- delete_my_wellness_data() and account deletion call this function, so
-- both now remove activity and hydration data too.
-- ----------------------------------------------------------------------------
create or replace function public._purge_user_wellness_data(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_counts jsonb := '{}'::jsonb;
  v_n integer;
begin
  if p_user_id is null then
    raise exception 'user id required' using errcode = '22004';
  end if;

  -- Goals (progress first, although it also cascades from wellness_goals)
  delete from public.goal_progress_entries where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('goal_progress_entries', v_n);
  delete from public.wellness_goals where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('wellness_goals', v_n);
  delete from public.reminder_preferences where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('reminder_preferences', v_n);
  -- Daily wellness, cycle, journal, PCOS/PCOD
  delete from public.daily_checkins where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('daily_checkins', v_n);
  delete from public.period_records where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('period_records', v_n);
  delete from public.journal_entries where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('journal_entries', v_n);
  delete from public.pcos_wellness_entries where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('pcos_wellness_entries', v_n);
  -- Fertility
  delete from public.fertility_entries where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('fertility_entries', v_n);
  -- Pregnancy and baby growth
  delete from public.pregnancy_kick_sessions where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('pregnancy_kick_sessions', v_n);
  delete from public.pregnancy_checklist_items where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('pregnancy_checklist_items', v_n);
  delete from public.pregnancy_milestones where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('pregnancy_milestones', v_n);
  delete from public.pregnancy_appointments where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('pregnancy_appointments', v_n);
  delete from public.pregnancy_entries where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('pregnancy_entries', v_n);
  delete from public.pregnancy_profiles where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('pregnancy_profiles', v_n);
  -- Symptoms / hormone, sleep, nutrition, stress & recovery, screening
  delete from public.symptom_entries where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('symptom_entries', v_n);
  delete from public.sleep_entries where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('sleep_entries', v_n);
  delete from public.nutrition_entries where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('nutrition_entries', v_n);
  delete from public.stress_recovery_entries where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('stress_recovery_entries', v_n);
  delete from public.screening_items where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('screening_items', v_n);
  -- Activity and hydration (P1 draft)
  delete from public.activity_daily where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('activity_daily', v_n);
  delete from public.movement_goals where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('movement_goals', v_n);
  delete from public.hydration_daily where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('hydration_daily', v_n);

  -- D1: reset wellness-related profile fields only. Identity (id, email,
  -- full_name, created_at) and onboarding_completed / onboarding_completed_at
  -- are kept, so onboarding does not restart.
  update public.profiles
     set age_range = null,
         tracking_preferences = '{}',
         pcos_tracking_enabled = false
   where id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('profile_wellness_fields_reset', v_n);

  return v_counts;
end;
$$;

revoke all on function public._purge_user_wellness_data(uuid) from public;
revoke execute on function public._purge_user_wellness_data(uuid) from anon, authenticated, service_role;

-- Post-condition: the new tables exist with RLS enabled.
do $check$
declare v_t text;
begin
  foreach v_t in array array['activity_daily', 'movement_goals', 'hydration_daily'] loop
    if not (select c.relrowsecurity from pg_class c where c.oid = to_regclass('public.' || v_t)) then
      raise exception 'RLS not enabled on public.%', v_t;
    end if;
  end loop;
end
$check$;

commit;
