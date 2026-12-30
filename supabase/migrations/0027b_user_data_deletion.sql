-- SIRILA — Phase 2: user-data deletion and account deletion (database half)
--
-- Order: run once, after 0027a_core_hardening.sql and before the held
-- 0028+. Applied manually in the SQL Editor like every other migration
-- (see supabase/MIGRATIONS.md). Safe to re-run: every object is created
-- with IF NOT EXISTS / CREATE OR REPLACE / DROP ... IF EXISTS.
--
-- Contents (approved Phase 2 decisions D1–D6):
--   1. account_deletion_requests — minimal operational deletion log. Holds
--      only a keyed HMAC of the user id (computed server-side by the
--      delete-account Edge Function; the secret never reaches the
--      database), a status, timestamps and a short error code. No raw user
--      id, email, name or wellness content. No foreign key, so it never
--      blocks or is removed by account deletion.
--      Retention (D3, final): every record is deleted at most 30 days after
--      it was created, whatever its status; a completed record expires at
--      the earlier of creation + 30 days and completion + 30 days. The
--      creation time and deadline are pinned by a trigger, so retries and
--      later updates can never extend them.
--   2. _purge_user_wellness_data(uuid) — internal, not callable by any
--      client role. Deletes the 19 wellness tables in one transaction and
--      resets the profile's wellness fields (age range, tracking
--      preferences, PCOS flag). Keeps identity (id, email, full_name,
--      created_at) and onboarding completion (D1). Keeps feedback (D2).
--   3. delete_my_wellness_data() — "Delete wellness data". Caller is
--      identified only by auth.uid(); no user-id argument exists.
--   4. account_deletion_* — service_role only, called by the
--      delete-account Edge Function after it has verified the caller's
--      JWT. Account deletion also removes the user's feedback, including
--      admin notes on it (D2). Administrators are refused (D4).
--   5. Last-administrator protection on admin_roles (D4): no statement —
--      including the ON DELETE CASCADE from auth.users when an account is
--      deleted — may leave admin_roles empty.
--   6. Admin accounts cannot be deleted at all while they hold a role (D4):
--      a BEFORE DELETE trigger on auth.users, on every path (Edge Function,
--      dashboard, SQL). Closes the race where a role is assigned after the
--      Edge Function's admin checks but before Auth deleteUser.
--   7. account_deletion_storage_objects() — service_role only: lists the
--      Storage objects the user owns in any bucket, so the Edge Function
--      never reports success while user-owned objects remain.
--
-- Section 0 refuses to run unless the 0027a security state is actually
-- present in the database (checked from the catalog, not from filenames).
--
-- NOT covered here (D5): AI chat tables (0028–0033) are not in the
-- verified sequence, so they are not referenced. When they are restored,
-- account deletion already removes them through auth.users ON DELETE
-- CASCADE, but _purge_user_wellness_data() and the account-deletion purge
-- must be extended in that restoration migration (see MIGRATIONS.md).
--
-- No payment, AI, clinical or S4 changes.

begin;

-- ----------------------------------------------------------------------------
-- 0. Prerequisite guard: the 0027a security state must be present.
--    Checked from the system catalog. On failure the transaction aborts
--    here, so nothing in this file is created.
-- ----------------------------------------------------------------------------
do $guard$
declare
  v_problems text[] := '{}';
  v_tables text[] := array[
    'profiles', 'admin_roles', 'feedback_submissions',
    'goal_progress_entries', 'wellness_goals', 'reminder_preferences', 'daily_checkins',
    'period_records', 'journal_entries', 'pcos_wellness_entries', 'fertility_entries',
    'pregnancy_kick_sessions', 'pregnancy_checklist_items', 'pregnancy_milestones',
    'pregnancy_appointments', 'pregnancy_entries', 'pregnancy_profiles', 'symptom_entries',
    'sleep_entries', 'nutrition_entries', 'stress_recovery_entries', 'screening_items'];
  v_role text;
  v_col text;
  v_check text;
  v_t text;
begin
  -- Core tables exist, with RLS enabled.
  foreach v_t in array v_tables loop
    if to_regclass('public.' || v_t) is null then
      v_problems := v_problems || ('missing table public.' || v_t);
    elsif not (select c.relrowsecurity from pg_class c where c.oid = to_regclass('public.' || v_t)) then
      v_problems := v_problems || ('RLS not enabled on public.' || v_t);
    end if;
  end loop;
  if not exists (select 1 from pg_roles where rolname = 'anon')
     or not exists (select 1 from pg_roles where rolname = 'authenticated') then
    v_problems := v_problems || 'missing roles anon/authenticated'::text;
  end if;
  if cardinality(v_problems) > 0 then
    raise exception '0027b prerequisite check failed: the core schema (0001–0027) is incomplete. Nothing was changed.'
      using errcode = 'P0001', detail = array_to_string(v_problems, '; '),
            hint = 'Apply 0001–0027 and 0027a_core_hardening.sql first.';
  end if;

  -- Required columns exist (has_column_privilege errors on unknown columns).
  foreach v_col in array array['profiles.email', 'profiles.id', 'profiles.created_at', 'profiles.full_name',
      'profiles.age_range', 'profiles.tracking_preferences', 'profiles.onboarding_completed',
      'profiles.onboarding_completed_at', 'profiles.pcos_tracking_enabled',
      'feedback_submissions.id', 'feedback_submissions.user_id', 'feedback_submissions.type',
      'feedback_submissions.description', 'feedback_submissions.category', 'feedback_submissions.status',
      'feedback_submissions.priority', 'feedback_submissions.admin_notes', 'feedback_submissions.created_at',
      'feedback_submissions.updated_at', 'goal_progress_entries.goal_id'] loop
    if not exists (select 1 from pg_attribute a
                    where a.attrelid = to_regclass('public.' || split_part(v_col, '.', 1))
                      and a.attname = split_part(v_col, '.', 2) and a.attnum > 0 and not a.attisdropped) then
      v_problems := v_problems || ('missing column public.' || v_col);
    end if;
  end loop;
  if cardinality(v_problems) > 0 then
    raise exception '0027b prerequisite check failed: expected columns are missing. Nothing was changed.'
      using errcode = 'P0001', detail = array_to_string(v_problems, '; '),
            hint = 'Apply 0001–0027 and 0027a_core_hardening.sql first.';
  end if;

  -- 0027a D4: profiles.email is nullable.
  if (select a.attnotnull from pg_attribute a
       where a.attrelid = 'public.profiles'::regclass and a.attname = 'email') then
    v_problems := v_problems || '0027a D4: profiles.email is still NOT NULL'::text;
  end if;

  -- 0027a D1: no table-level UPDATE on profiles; column UPDATE only on the app fields.
  foreach v_role in array array['anon', 'authenticated'] loop
    if has_table_privilege(v_role, 'public.profiles', 'UPDATE') then
      v_problems := v_problems || ('0027a D1: ' || v_role || ' has table-level UPDATE on profiles');
    end if;
  end loop;
  foreach v_col in array array['full_name', 'age_range', 'tracking_preferences',
      'onboarding_completed', 'onboarding_completed_at', 'pcos_tracking_enabled'] loop
    if not has_column_privilege('authenticated', 'public.profiles', v_col, 'UPDATE') then
      v_problems := v_problems || ('0027a D1: authenticated lacks UPDATE (' || v_col || ') on profiles');
    end if;
  end loop;
  foreach v_col in array array['id', 'email', 'created_at'] loop
    if has_column_privilege('authenticated', 'public.profiles', v_col, 'UPDATE')
       or has_column_privilege('anon', 'public.profiles', v_col, 'UPDATE') then
      v_problems := v_problems || ('0027a D1: profiles.' || v_col || ' is client-updatable');
    end if;
  end loop;

  -- 0027a D2: feedback INSERT and SELECT are column-level only.
  foreach v_role in array array['anon', 'authenticated'] loop
    if has_table_privilege(v_role, 'public.feedback_submissions', 'INSERT') then
      v_problems := v_problems || ('0027a D2: ' || v_role || ' has table-level INSERT on feedback_submissions');
    end if;
    if has_table_privilege(v_role, 'public.feedback_submissions', 'SELECT') then
      v_problems := v_problems || ('0027a D2: ' || v_role || ' has table-level SELECT on feedback_submissions');
    end if;
  end loop;
  foreach v_col in array array['user_id', 'type', 'description', 'category'] loop
    if not has_column_privilege('authenticated', 'public.feedback_submissions', v_col, 'INSERT') then
      v_problems := v_problems || ('0027a D2: authenticated lacks INSERT (' || v_col || ') on feedback_submissions');
    end if;
  end loop;
  foreach v_col in array array['status', 'priority', 'admin_notes'] loop
    if has_column_privilege('authenticated', 'public.feedback_submissions', v_col, 'INSERT') then
      v_problems := v_problems || ('0027a D2: authenticated can INSERT feedback_submissions.' || v_col);
    end if;
  end loop;
  foreach v_col in array array['id', 'user_id', 'type', 'description', 'category', 'status', 'created_at', 'updated_at'] loop
    if not has_column_privilege('authenticated', 'public.feedback_submissions', v_col, 'SELECT') then
      v_problems := v_problems || ('0027a D2: authenticated lacks SELECT (' || v_col || ') on feedback_submissions');
    end if;
  end loop;
  foreach v_col in array array['priority', 'admin_notes'] loop
    if has_column_privilege('authenticated', 'public.feedback_submissions', v_col, 'SELECT')
       or has_column_privilege('anon', 'public.feedback_submissions', v_col, 'SELECT') then
      v_problems := v_problems || ('0027a D2: feedback_submissions.' || v_col || ' is client-readable');
    end if;
  end loop;

  -- 0027a D3: the goal-progress INSERT policy checks goal ownership, and no
  -- other permissive policy allows INSERT without that check.
  select p.with_check into v_check
    from pg_policies p
   where p.schemaname = 'public' and p.tablename = 'goal_progress_entries'
     and p.policyname = 'Users can insert own goal progress entries' and p.cmd = 'INSERT';
  if v_check is null
     or v_check !~* 'exists'
     or v_check !~ 'wellness_goals'
     or v_check !~ 'goal_id'
     or (length(v_check) - length(replace(v_check, 'auth.uid()', ''))) / length('auth.uid()') < 2 then
    v_problems := v_problems || '0027a D3: goal-progress INSERT policy lacks the wellness_goals ownership check'::text;
  end if;
  if exists (select 1 from pg_policies p
              where p.schemaname = 'public' and p.tablename = 'goal_progress_entries'
                and p.permissive = 'PERMISSIVE' and p.cmd in ('INSERT', 'ALL')
                and coalesce(p.with_check, p.qual, '') !~ 'wellness_goals') then
    v_problems := v_problems || '0027a D3: another permissive policy allows goal-progress INSERT without the ownership check'::text;
  end if;

  if cardinality(v_problems) > 0 then
    raise exception '0027b prerequisite check failed: 0027a_core_hardening.sql is not applied, or its security state was changed. Nothing was changed.'
      using errcode = 'P0001', detail = array_to_string(v_problems, '; '),
            hint = 'Apply 0027a_core_hardening.sql (after 0027), then re-run this file.';
  end if;
end;
$guard$;

-- ----------------------------------------------------------------------------
-- 1. Deletion request log
-- ----------------------------------------------------------------------------
create table if not exists public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  subject_hmac text not null,
  status text not null default 'requested',
  attempt_count integer not null default 1,
  last_error_code text,
  requested_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  data_deleted_at timestamptz,
  completed_at timestamptz,
  -- Retention deadline. Maintained only by the pin trigger below.
  expires_at timestamptz,
  constraint account_deletion_requests_subject_unique unique (subject_hmac),
  -- HMAC-SHA256, lowercase hex. A raw uuid can never satisfy this.
  constraint account_deletion_requests_subject_format check (subject_hmac ~ '^[0-9a-f]{64}$'),
  constraint account_deletion_requests_status_check
    check (status in ('requested', 'data_deleted', 'completed', 'failed')),
  constraint account_deletion_requests_error_code_check
    check (last_error_code is null or last_error_code in (
      'data_delete_failed', 'storage_delete_failed', 'auth_delete_failed'
    )),
  constraint account_deletion_requests_completed_check
    check ((status = 'completed') = (completed_at is not null))
);

comment on table public.account_deletion_requests is
  'Operational account-deletion log (Phase 2). subject_hmac is an HMAC of the '
  'user id keyed by a server-only secret; no raw id, email or wellness content '
  'is ever stored. No client role and no admin UI can read it. Every row is '
  'deleted at expires_at: at most 30 days after creation (requested_at), or 30 '
  'days after completion if earlier (account_deletion_expire_records).';

alter table public.account_deletion_requests enable row level security;
-- No policies, and no table privileges for any API role: the table is only
-- reachable through the SECURITY DEFINER functions below.
revoke all on public.account_deletion_requests from public, anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. Retention (D3, final)
--    expires_at = least(requested_at + 30 days, completed_at + 30 days).
--    requested_at is the original creation time and can never move; the
--    deadline can only ever move earlier. Retries (account_deletion_begin),
--    status changes and direct updates by any role cannot extend it.
-- ----------------------------------------------------------------------------
-- Upgrade path for a database that already had the table without the column
-- (only ever a local verification database; hosted applies this file fresh).
alter table public.account_deletion_requests add column if not exists expires_at timestamptz;

create or replace function public.account_deletion_requests_pin_retention()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    -- Creation time: never in the future, so it cannot lengthen retention.
    new.requested_at := least(coalesce(new.requested_at, now()), now());
    new.expires_at := least(
      new.requested_at + interval '30 days',
      coalesce(new.completed_at + interval '30 days', 'infinity'::timestamptz)
    );
  else
    new.requested_at := old.requested_at;
    new.expires_at := least(
      old.requested_at + interval '30 days',
      coalesce(new.completed_at + interval '30 days', 'infinity'::timestamptz),
      coalesce(old.expires_at, 'infinity'::timestamptz)
    );
  end if;
  return new;
end;
$$;

revoke all on function public.account_deletion_requests_pin_retention() from public;
revoke execute on function public.account_deletion_requests_pin_retention() from anon, authenticated, service_role;

drop trigger if exists account_deletion_requests_pin_retention on public.account_deletion_requests;
create trigger account_deletion_requests_pin_retention
  before insert or update on public.account_deletion_requests
  for each row
  execute function public.account_deletion_requests_pin_retention();

-- Backfill (upgrade path only; the trigger computes the value), then require it.
update public.account_deletion_requests set expires_at = null where expires_at is null;
alter table public.account_deletion_requests alter column expires_at set not null;

create index if not exists account_deletion_requests_expires_at_idx
  on public.account_deletion_requests (expires_at);

-- Deletes every record past its deadline: completed, failed, pending and
-- incomplete alike. The requested_at test is a second, independent guard.
create or replace function public.account_deletion_expire_records()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_n integer;
begin
  delete from public.account_deletion_requests
   where expires_at <= now()
      or requested_at <= now() - interval '30 days';
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

revoke all on function public.account_deletion_expire_records() from public;
revoke execute on function public.account_deletion_expire_records() from anon, authenticated;
grant execute on function public.account_deletion_expire_records() to service_role;

-- ----------------------------------------------------------------------------
-- 3. Internal purge shared by both operations. One transaction; counts only.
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

-- ----------------------------------------------------------------------------
-- 4. A. Delete wellness data (user-facing)
-- ----------------------------------------------------------------------------
create or replace function public.delete_my_wellness_data()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  return public._purge_user_wellness_data(v_uid);
end;
$$;

revoke all on function public.delete_my_wellness_data() from public;
revoke execute on function public.delete_my_wellness_data() from anon, service_role;
grant execute on function public.delete_my_wellness_data() to authenticated;

-- ----------------------------------------------------------------------------
-- 5. B. Delete account — database half (service_role only)
--    Edge Function order: begin -> purge -> storage -> auth.admin.deleteUser
--    -> complete; fail() records a short code on any error. Each step is
--    idempotent, so a retry after any partial failure resumes safely.
-- ----------------------------------------------------------------------------

-- Returns the request status, or 'blocked_admin' (nothing written) when the
-- account holds an admin role (D4). Expired records are removed first, so a
-- request whose 30-day record has expired starts a new record; a retry
-- within the window reuses the record and keeps its original deadline.
create or replace function public.account_deletion_begin(p_user_id uuid, p_subject_hmac text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
begin
  if p_user_id is null or p_subject_hmac is null or p_subject_hmac !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid deletion request' using errcode = '22023';
  end if;

  perform public.account_deletion_expire_records();

  if exists (select 1 from public.admin_roles where user_id = p_user_id) then
    return 'blocked_admin';
  end if;

  insert into public.account_deletion_requests as r (subject_hmac)
  values (p_subject_hmac)
  on conflict (subject_hmac) do update
    set attempt_count = r.attempt_count + 1,
        updated_at = now(),
        last_error_code = case when r.status = 'completed' then r.last_error_code else null end,
        status = case when r.status = 'failed'
                      then case when r.data_deleted_at is null then 'requested' else 'data_deleted' end
                      else r.status end
  returning status into v_status;

  return v_status;
end;
$$;

-- Deletes all application data for the account in one transaction,
-- including feedback and admin notes on it (D2). Re-checks the admin rule.
create or replace function public.account_deletion_purge(p_user_id uuid, p_subject_hmac text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_counts jsonb;
  v_n integer;
begin
  if not exists (select 1 from public.account_deletion_requests where subject_hmac = p_subject_hmac) then
    raise exception 'no deletion request' using errcode = 'P0002';
  end if;
  -- Lock the account row first. Assigning an admin role takes a key-share
  -- lock on it (admin_roles.user_id -> auth.users), so an in-flight role
  -- assignment either commits before this point (and is seen by the check
  -- below) or waits until this purge has committed (and is then refused at
  -- Auth deletion by account_deletion_refuse_admin_user_delete).
  perform 1 from auth.users where id = p_user_id for update;
  if exists (select 1 from public.admin_roles where user_id = p_user_id) then
    raise exception 'admin role present' using errcode = 'P0001', hint = 'admin_role_present';
  end if;

  v_counts := public._purge_user_wellness_data(p_user_id);

  delete from public.feedback_submissions where user_id = p_user_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('feedback_submissions', v_n);

  update public.account_deletion_requests
     set status = case when status = 'completed' then status else 'data_deleted' end,
         data_deleted_at = coalesce(data_deleted_at, now()),
         updated_at = now()
   where subject_hmac = p_subject_hmac;

  return v_counts;
end;
$$;

-- Marks the request completed — only once the auth account (and with it the
-- profile) is really gone, so completion is never claimed early.
create or replace function public.account_deletion_complete(p_user_id uuid, p_subject_hmac text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (select 1 from auth.users where id = p_user_id)
     or exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'account still exists' using errcode = 'P0001', hint = 'account_still_exists';
  end if;

  update public.account_deletion_requests
     set status = 'completed',
         completed_at = coalesce(completed_at, now()),
         data_deleted_at = coalesce(data_deleted_at, now()),
         last_error_code = null,
         updated_at = now()
   where subject_hmac = p_subject_hmac;
end;
$$;

create or replace function public.account_deletion_fail(p_subject_hmac text, p_error_code text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.account_deletion_requests
     set status = case when status = 'completed' then status else 'failed' end,
         last_error_code = case when status = 'completed' then last_error_code else p_error_code end,
         updated_at = now()
   where subject_hmac = p_subject_hmac;
end;
$$;

-- Lists (up to 1000 at a time) the Storage objects this user owns in ANY
-- bucket, so the Edge Function can remove them and never reports success
-- while user-owned objects remain. Read-only. Returns nothing where the
-- storage schema does not exist (plain PostgreSQL test databases).
create or replace function public.account_deletion_storage_objects(p_user_id uuid, p_subject_hmac text)
returns table (bucket_id text, object_name text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_predicates text[] := '{}';
begin
  if not exists (select 1 from public.account_deletion_requests r where r.subject_hmac = p_subject_hmac) then
    raise exception 'no deletion request' using errcode = 'P0002';
  end if;
  if to_regclass('storage.objects') is null then
    return;
  end if;
  if exists (select 1 from pg_attribute where attrelid = 'storage.objects'::regclass and attname = 'owner_id' and not attisdropped) then
    v_predicates := v_predicates || 'o.owner_id = $1::text'::text;
  end if;
  if exists (select 1 from pg_attribute where attrelid = 'storage.objects'::regclass and attname = 'owner' and not attisdropped) then
    v_predicates := v_predicates || 'o.owner = $1'::text;
  end if;
  if cardinality(v_predicates) = 0 then
    return;
  end if;
  return query execute
    'select o.bucket_id::text, o.name::text from storage.objects o where ('
    || array_to_string(v_predicates, ' or ') || ') order by 1, 2 limit 1000'
    using p_user_id;
end;
$$;

revoke all on function public.account_deletion_storage_objects(uuid, text) from public;
revoke execute on function public.account_deletion_storage_objects(uuid, text) from anon, authenticated;
grant execute on function public.account_deletion_storage_objects(uuid, text) to service_role;

revoke all on function public.account_deletion_begin(uuid, text) from public;
revoke all on function public.account_deletion_purge(uuid, text) from public;
revoke all on function public.account_deletion_complete(uuid, text) from public;
revoke all on function public.account_deletion_fail(text, text) from public;
revoke execute on function public.account_deletion_begin(uuid, text) from anon, authenticated;
revoke execute on function public.account_deletion_purge(uuid, text) from anon, authenticated;
revoke execute on function public.account_deletion_complete(uuid, text) from anon, authenticated;
revoke execute on function public.account_deletion_fail(text, text) from anon, authenticated;
grant execute on function public.account_deletion_begin(uuid, text) to service_role;
grant execute on function public.account_deletion_purge(uuid, text) to service_role;
grant execute on function public.account_deletion_complete(uuid, text) to service_role;
grant execute on function public.account_deletion_fail(text, text) to service_role;

-- ----------------------------------------------------------------------------
-- 6. Last-administrator protection (D4)
-- ----------------------------------------------------------------------------
create or replace function public.admin_roles_keep_one_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'TRUNCATE' then
    if exists (select 1 from public.admin_roles) then
      raise exception 'cannot remove the last administrator' using errcode = 'P0001', hint = 'last_admin';
    end if;
    return null;
  end if;
  -- AFTER DELETE, statement level: only refuse when this statement removed
  -- at least one admin and none remain (also covers the cascade from an
  -- auth.users deletion).
  if exists (select 1 from removed_admins) then
    -- REPEATABLE READ keeps one snapshot for the whole transaction, so the
    -- check below could not see a removal committed by a concurrent
    -- transaction. Refuse there; READ COMMITTED (the default for the SQL
    -- Editor, PostgREST and Auth) and SERIALIZABLE are allowed.
    if current_setting('transaction_isolation') = 'repeatable read' then
      raise exception 'administrator roles can only be removed in READ COMMITTED or SERIALIZABLE transactions'
        using errcode = '25001', hint = 'last_admin_isolation';
    end if;
    -- Serialise every statement that removes administrators (IR-03). Held to
    -- the end of the transaction; under READ COMMITTED the check below then
    -- takes a fresh snapshot that sees any removal committed while it waited.
    -- Under SERIALIZABLE, SSI refuses the conflicting pair. Key 7300270027
    -- is used for nothing else.
    perform pg_advisory_xact_lock(7300270027);
    if not exists (select 1 from public.admin_roles) then
      raise exception 'cannot remove the last administrator' using errcode = 'P0001', hint = 'last_admin';
    end if;
  end if;
  return null;
end;
$$;

revoke all on function public.admin_roles_keep_one_admin() from public;
revoke execute on function public.admin_roles_keep_one_admin() from anon, authenticated, service_role;

drop trigger if exists admin_roles_keep_one_admin_on_delete on public.admin_roles;
create trigger admin_roles_keep_one_admin_on_delete
  after delete on public.admin_roles
  referencing old table as removed_admins
  for each statement
  execute function public.admin_roles_keep_one_admin();

drop trigger if exists admin_roles_keep_one_admin_on_truncate on public.admin_roles;
create trigger admin_roles_keep_one_admin_on_truncate
  before truncate on public.admin_roles
  for each statement
  execute function public.admin_roles_keep_one_admin();

-- An account that holds an administrator role can never be deleted, by any
-- path, until another administrator removes the role (D4). Race-free: a
-- concurrent role assignment holds a key-share lock on this auth.users row
-- until it commits, so this check runs after it and sees it; a role
-- assignment that starts after this delete fails its foreign-key check.
create or replace function public.account_deletion_refuse_admin_user_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (select 1 from public.admin_roles where user_id = old.id) then
    raise exception 'cannot delete an account that holds an administrator role; remove the role first'
      using errcode = 'P0001', hint = 'admin_role_present';
  end if;
  return old;
end;
$$;

revoke all on function public.account_deletion_refuse_admin_user_delete() from public;
revoke execute on function public.account_deletion_refuse_admin_user_delete() from anon, authenticated, service_role;

-- auth.users is owned by supabase_auth_admin, so this file must not DROP a
-- trigger there (that needs ownership). Creating one needs only the TRIGGER
-- privilege, as 0001's on_auth_user_created does. On a re-run the trigger is
-- kept and picks up the replaced function body above.
do $$
begin
  if not exists (select 1 from pg_trigger
                  where tgrelid = 'auth.users'::regclass
                    and tgname = 'account_deletion_refuse_admin_user_delete'
                    and not tgisinternal) then
    create trigger account_deletion_refuse_admin_user_delete
      before delete on auth.users
      for each row
      execute function public.account_deletion_refuse_admin_user_delete();
  end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- 7. Automatic expiry schedule (D3). Every 15 minutes, so no record outlives
--    its 30-day deadline by more than ~15 minutes (indexed on expires_at).
--    cron.schedule() with an existing job name updates that job in place.
--    pg_cron is used only if the extension
--    is already enabled; this migration never creates extensions. Without
--    pg_cron, expiry still runs at the start of every deletion request
--    (account_deletion_begin), and the hosted review must enable pg_cron
--    for strictly time-based expiry.
-- ----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule(
      'sirila_expire_account_deletion_records',
      '*/15 * * * *',
      'select public.account_deletion_expire_records()'
    );
  else
    raise notice 'pg_cron not enabled: deletion-log expiry runs on each deletion request only';
  end if;
end;
$$;

commit;
