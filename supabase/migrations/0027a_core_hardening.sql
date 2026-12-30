-- SIRILA — Core hardening D1–D4 (applies directly after 0027_admin_feedback.sql)
-- Run this manually in the Supabase SQL Editor for your project.
-- This repo does not run migrations automatically and never uses the service-role key.
--
-- STATUS: candidate migration under local verification. It is NOT in the
-- repo and has NO number yet: 0028 is already taken
-- (0028_ai_intelligence_foundation.sql), so final numbering is an open
-- decision (see VERIFICATION-REPORT-hardening-D1-D4.md).
--
-- Scope: the four defects found by the 0001–0027 local verification.
-- Touches only public.profiles, public.feedback_submissions and
-- public.goal_progress_entries. No other table, function, trigger or
-- policy is changed. No payment, subscription, AI, clinical-safety or S4
-- object is touched. Not destructive: no data is modified or removed.
--
-- Safe to run more than once: every statement is a revoke/grant, a
-- drop-if-exists + create, or an idempotent ALTER.

begin;

-- =====================================================================
-- D1 — profiles: identity fields must not be client-writable
-- =====================================================================
-- Before: Supabase's default privileges give anon/authenticated UPDATE on
-- every column, and the 0001 RLS policy only checks the row (auth.uid() = id).
-- A user could set profiles.email (shown to admins by admin_list_users /
-- admin_user_detail / admin_list_feedback), or created_at, to any value.
--
-- After: UPDATE is allowed only on the columns the web and mobile apps
-- actually write:
--   profileService.ts   -> full_name, age_range, tracking_preferences,
--                          onboarding_completed, onboarding_completed_at
--   pcosWellnessService -> pcos_tracking_enabled
-- Not writable: id, email, created_at, updated_at (also trigger-managed).
-- The RLS row policies (select/update own) are unchanged. SELECT is unchanged.
revoke update on public.profiles from anon, authenticated;
grant update (full_name, age_range, tracking_preferences,
              onboarding_completed, onboarding_completed_at,
              pcos_tracking_enabled)
  on public.profiles to authenticated;

-- =====================================================================
-- D2 — feedback_submissions: admin-managed fields
-- =====================================================================
-- Before: a user could INSERT their own row with status / priority /
-- admin_notes already set, and SELECT admin_notes / priority on their own
-- rows directly through the API.
--
-- After:
--   INSERT only on the columns feedbackService.ts sends:
--     user_id, type, description, category
--     (status defaults to 'new'; priority and admin_notes stay null)
--   SELECT only on non-internal columns. admin_notes and priority are
--     readable only through the admin SECURITY DEFINER RPCs (0027), which
--     run as the function owner and are unaffected.
-- No UPDATE/DELETE policy exists for users (0027), so user writes after
-- insert stay impossible. That is unchanged.
revoke insert, select on public.feedback_submissions from anon, authenticated;
grant insert (user_id, type, description, category)
  on public.feedback_submissions to authenticated;
grant select (id, user_id, type, description, category, status, created_at, updated_at)
  on public.feedback_submissions to authenticated;

-- =====================================================================
-- D3 — goal_progress_entries: progress only on the caller's own goals
-- =====================================================================
-- Before (0007): with check (auth.uid() = user_id). The goal_id FK is
-- checked without RLS, so a known foreign goal uuid was accepted, and the
-- FK error (23503) told the caller whether a uuid existed.
--
-- After: the same policy name, now also requiring the goal to be the
-- caller's. The WITH CHECK runs before the FK check, so a foreign goal and a
-- non-existent goal both fail identically (42501), which closes the
-- existence oracle.
drop policy if exists "Users can insert own goal progress entries" on public.goal_progress_entries;
create policy "Users can insert own goal progress entries"
  on public.goal_progress_entries for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.wellness_goals g
      where g.id = goal_id
        and g.user_id = auth.uid()
    )
  );

-- =====================================================================
-- D4 — profiles.email: allow accounts without an email address
-- =====================================================================
-- Before: profiles.email NOT NULL. handle_new_user() (0001) copies
-- new.email, so any auth user without an email (phone, anonymous or
-- email-less social sign-in) made the auth.users insert fail and the whole
-- signup was rejected.
--
-- After: the column is nullable. handle_new_user() is NOT changed. It keeps
-- copying new.email, which is now NULL when the account has no email. No
-- placeholder address is ever written.
alter table public.profiles alter column email drop not null;

comment on column public.profiles.email is
  'Copy of auth.users.email taken at signup by handle_new_user(). NULL for '
  'accounts without an email (phone / anonymous / email-less social '
  'sign-in). Not client-writable (column-level UPDATE grant, D1).';

commit;
