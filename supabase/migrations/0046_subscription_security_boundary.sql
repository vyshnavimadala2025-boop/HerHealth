-- SIRILA — Stage 6A: Subscription Security Boundary
-- Run this manually in the Supabase SQL Editor for your project.
-- This repo does not run migrations automatically and never uses the service-role key.
--
-- SCOPE: closes a live self-grant vulnerability found during the Stage 6
-- Razorpay audit, BEFORE any Razorpay/payment code is introduced. From
-- 0042_subscriptions.sql onward, public.subscriptions has carried:
--
--   create policy "Users can update own subscription"
--     on public.subscriptions for update
--     using (auth.uid() = user_id)
--     with check (auth.uid() = user_id);
--
-- with no column restriction. Combined with subscriptionService.ts's
-- activatePlan()/cancelSubscription() doing direct
-- `supabase.from('subscriptions').update(...)` calls, this meant any
-- authenticated user could set their OWN plan_id/status/current_period_end
-- to any value — i.e. grant themselves Premium for free from the browser.
-- 0042's own header comment flagged this as temporary ("at that point this
-- policy should be dropped so no client can grant itself premium
-- directly") — this migration is that drop, done now rather than deferred
-- further, per the explicit Stage 6A mandate that a payment provider must
-- never be introduced on top of a still-open self-grant hole.
--
-- PART 1 drops that policy and replaces it with nothing — after this
-- migration, public.subscriptions has NO client-facing INSERT/UPDATE/DELETE
-- policy of any kind. Every mutation goes through one of three new
-- SECURITY DEFINER RPCs (PART 2), each following the exact precedent
-- 0045_admin_plan_management.sql established: is_admin()/auth.uid() checked
-- first, EXECUTE explicitly revoked from anon (not just `public` — see
-- 0021_admin_rpc_execute_hardening.sql's finding that this project's
-- default privileges grant EXECUTE directly to anon on new functions, and
-- `revoke ... from public` alone does not remove that), granted only to
-- authenticated.
--
-- Two of the three RPCs are deliberately NOT admin-gated:
-- cancel_own_subscription() and downgrade_own_subscription_to_free() are
-- self-service, callable by any authenticated user, but for their OWN row
-- only (auth.uid() is read server-side inside the function body — there is
-- no user_id parameter for either, so there is no value a caller could
-- supply to act on someone else's row). Both are provably access-REDUCING
-- or access-NEUTRAL only: cancel schedules/applies a downgrade, and
-- downgrade-to-free hardcodes every written value itself (the free plan's
-- id is resolved server-side, not accepted as input). Neither can ever
-- result in a caller granting themselves Premium — this is what makes them
-- safe to leave self-service rather than folding them into the admin RPC,
-- preserving the existing "switch back to Free" / "cancel" UX without
-- requiring admin involvement for an operation that cannot be abused.
--
-- The third, admin_set_user_subscription(), is the full-control "trusted
-- server" path (support/ops manually granting or correcting a
-- subscription) — is_admin()-gated, matching every other admin RPC in this
-- codebase. It intentionally does NOT touch provider_customer_id /
-- provider_subscription_id — those columns do not exist yet and are
-- deliberately not added here; Stage 6A is the generic security boundary,
-- not Razorpay-specific schema, and adding unused provider columns now
-- would be scope creep this migration explicitly avoids. A future
-- Razorpay-specific migration adds them alongside the actual webhook/
-- checkout code that would populate them.
--
-- What this migration deliberately does NOT do:
--   - No webhook-callable RPC is added. A verified-payment/webhook mutation
--     path is designed (see the Stage 6A report) but requires a Razorpay
--     webhook signature check that doesn't exist yet — building the RPC
--     without a real caller would be speculative, unused code.
--   - No `status` enum change (e.g. adding 'paused') — that's a
--     Razorpay-pause/resume concern, out of scope here.
--   - No change to plans/feature_catalog/plan_entitlements RLS — audited
--     during Stage 6A and confirmed already correct (read-only for
--     authenticated, write-only via the existing Stage 5 admin RPCs).
--   - No destructive statement anywhere in this file; no data migration.
--
-- PART 3 records every mutation (both self-service and admin) as a row in
-- the existing public.subscription_events table — that table has existed
-- since 0043 specifically to hold this kind of history, has RLS enabled
-- with zero client-facing policies (so it's already write-safe from a
-- SECURITY DEFINER function, which bypasses RLS as the function owner),
-- and its `provider_event_id unique` constraint is left completely
-- untouched (still reserved for the future webhook idempotency path).

-- =====================================================================
-- PART 1 — remove the subscriptions self-grant policy
-- =====================================================================

drop policy if exists "Users can update own subscription" on public.subscriptions;

-- "Users can read own subscription" (0042) is intentionally left in place —
-- read access for a user's own row is a legitimate, unrelated requirement.
-- No INSERT/UPDATE/DELETE policy is added to replace the dropped one.

comment on table public.subscriptions is
  'One row per user, auto-created by handle_new_user_subscription(). As of '
  '0046, no role can INSERT/UPDATE/DELETE this table directly — every '
  'mutation goes through cancel_own_subscription(), '
  'downgrade_own_subscription_to_free(), or admin_set_user_subscription().';

-- =====================================================================
-- PART 2 — trusted mutation RPCs
-- =====================================================================

-- 2a. cancel_own_subscription() — self-service, access-reducing only.
-- Schedules the caller's own subscription to end at the current period's
-- close (mirrors the exact values subscriptionService.ts's old direct
-- update used to write) rather than downgrading immediately.
create or replace function public.cancel_own_subscription()
returns table (
  user_id uuid,
  plan_id uuid,
  status text,
  billing_interval text,
  current_period_end timestamptz,
  cancel_at_period_end boolean
)
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  return query
  update public.subscriptions s
  set
    cancel_at_period_end = true,
    status = 'cancelled',
    cancelled_at = now()
  where s.user_id = auth.uid()
  returning s.user_id, s.plan_id, s.status, s.billing_interval, s.current_period_end, s.cancel_at_period_end;

  insert into public.subscription_events (user_id, event_type, payload)
  values (auth.uid(), 'self_cancel', jsonb_build_object('cancelled_at', now()));
end;
$$;

revoke all on function public.cancel_own_subscription() from public;
revoke execute on function public.cancel_own_subscription() from anon;
grant execute on function public.cancel_own_subscription() to authenticated;

comment on function public.cancel_own_subscription() is
  'Self-service cancellation for the CALLING user only (auth.uid(), no '
  'user_id parameter exists — there is no value a caller could supply to '
  'act on another row). Sets cancel_at_period_end/status/cancelled_at only; '
  'never touches plan_id, so it can only reduce or maintain access, never '
  'grant it. Records a subscription_events row. EXECUTE revoked from anon, '
  'granted to authenticated only.';

-- 2b. downgrade_own_subscription_to_free() — self-service, access-neutral
-- only. Every written value is hardcoded inside the function body; the
-- free plan's id is resolved server-side, never accepted as a parameter.
create or replace function public.downgrade_own_subscription_to_free()
returns table (
  user_id uuid,
  plan_id uuid,
  status text,
  billing_interval text,
  current_period_end timestamptz,
  cancel_at_period_end boolean
)
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_free_plan_id uuid;
begin
  select id into v_free_plan_id from public.plans where slug = 'free';

  if v_free_plan_id is null then
    raise exception 'free plan is not configured' using errcode = 'P0001';
  end if;

  return query
  update public.subscriptions s
  set
    plan_id = v_free_plan_id,
    status = 'free',
    billing_interval = null,
    current_period_start = null,
    current_period_end = null,
    trial_start = null,
    trial_end = null,
    cancel_at_period_end = false,
    cancelled_at = null
  where s.user_id = auth.uid()
  returning s.user_id, s.plan_id, s.status, s.billing_interval, s.current_period_end, s.cancel_at_period_end;

  insert into public.subscription_events (user_id, event_type, payload)
  values (auth.uid(), 'self_downgrade_free', jsonb_build_object('plan_id', v_free_plan_id));
end;
$$;

revoke all on function public.downgrade_own_subscription_to_free() from public;
revoke execute on function public.downgrade_own_subscription_to_free() from anon;
grant execute on function public.downgrade_own_subscription_to_free() to authenticated;

comment on function public.downgrade_own_subscription_to_free() is
  'Self-service downgrade-to-Free for the CALLING user only (auth.uid(), no '
  'user_id parameter). Every written value is hardcoded in the function '
  'body — the free plan id is looked up server-side, never accepted as '
  'input — so this can never result in a caller granting themselves a paid '
  'plan. Records a subscription_events row. EXECUTE revoked from anon, '
  'granted to authenticated only.';

-- 2c. admin_set_user_subscription() — the trusted "authorized admin
-- operation" path. Full-replace semantics on the mutable subscription
-- fields, matching admin_update_plan()'s pattern (0045). Deliberately does
-- NOT accept provider_customer_id/provider_subscription_id — see header
-- note. Relies on the pre-existing subscriptions_status_check and
-- subscriptions_plan_id_fkey constraints for validation rather than
-- duplicating them here.
create or replace function public.admin_set_user_subscription(
  p_user_id uuid,
  p_plan_id uuid,
  p_status text,
  p_billing_interval text default null,
  p_current_period_start timestamptz default null,
  p_current_period_end timestamptz default null,
  p_trial_start timestamptz default null,
  p_trial_end timestamptz default null,
  p_cancel_at_period_end boolean default false,
  p_cancelled_at timestamptz default null
)
returns table (
  user_id uuid,
  plan_id uuid,
  status text,
  billing_interval text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  trial_start timestamptz,
  trial_end timestamptz,
  cancel_at_period_end boolean,
  cancelled_at timestamptz,
  updated_at timestamptz
)
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'admin access required' using errcode = '42501';
  end if;

  return query
  update public.subscriptions s
  set
    plan_id = p_plan_id,
    status = p_status,
    billing_interval = p_billing_interval,
    current_period_start = p_current_period_start,
    current_period_end = p_current_period_end,
    trial_start = p_trial_start,
    trial_end = p_trial_end,
    cancel_at_period_end = p_cancel_at_period_end,
    cancelled_at = p_cancelled_at
  where s.user_id = p_user_id
  returning
    s.user_id, s.plan_id, s.status, s.billing_interval, s.current_period_start, s.current_period_end,
    s.trial_start, s.trial_end, s.cancel_at_period_end, s.cancelled_at, s.updated_at;

  if not found then
    raise exception 'subscription not found for user %', p_user_id using errcode = 'P0002';
  end if;

  insert into public.subscription_events (user_id, event_type, payload)
  values (
    p_user_id,
    'admin_subscription_update',
    jsonb_build_object(
      'admin_id', auth.uid(),
      'plan_id', p_plan_id,
      'status', p_status,
      'billing_interval', p_billing_interval,
      'current_period_end', p_current_period_end,
      'cancel_at_period_end', p_cancel_at_period_end
    )
  );
end;
$$;

revoke all on function public.admin_set_user_subscription(uuid, uuid, text, text, timestamptz, timestamptz, timestamptz, timestamptz, boolean, timestamptz) from public;
revoke execute on function public.admin_set_user_subscription(uuid, uuid, text, text, timestamptz, timestamptz, timestamptz, timestamptz, boolean, timestamptz) from anon;
grant execute on function public.admin_set_user_subscription(uuid, uuid, text, text, timestamptz, timestamptz, timestamptz, timestamptz, boolean, timestamptz) to authenticated;

comment on function public.admin_set_user_subscription(uuid, uuid, text, text, timestamptz, timestamptz, timestamptz, timestamptz, boolean, timestamptz) is
  'Admin-only full-replace subscription mutation for an arbitrary user '
  '(p_user_id), e.g. support/ops manually granting or correcting a '
  'subscription. Checks public.is_admin() first, exactly like every other '
  'admin RPC in this codebase (0027, 0045). Does not accept provider_* '
  'fields — those columns do not exist yet, deliberately deferred to a '
  'Razorpay-specific migration. Records a subscription_events row '
  'including the calling admin''s auth.uid(). EXECUTE revoked from anon, '
  'granted to authenticated (is_admin() is the real gate).';
