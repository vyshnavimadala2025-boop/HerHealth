-- SIRILA — Stage 6E P0-1 Security Correction: unbounded checkout trial entitlement
-- Run this manually in the Supabase SQL Editor for your project.
-- This repo does not run migrations automatically and never uses the service-role key.
--
-- FINDING (Stage 6E P0 end-to-end billing audit): verify_and_activate_own_
-- subscription (0049) could persist status = 'trial' with BOTH trial_end
-- and current_period_end left null, when razorpay-verify-payment/index.ts
-- called it with p_status = 'trial' (from razorpayClient.ts's
-- mapRazorpaySubscriptionStatus, which used to map a live Razorpay
-- 'authenticated' status to 'trial') and Razorpay's live subscription had
-- no current_end populated yet (a real, documented state for a
-- subscription whose first charge has not yet been billed). 0049's UPDATE
-- never set trial_end in any branch, and resolveHasActiveAccess
-- (useSubscription.ts) reads a trial row with both trialEnd and
-- currentPeriodEnd null as "valid indefinitely" (the same fallback
-- correctly intended for an admin comp, not a real payment flow) —
-- producing unbounded premium access from an unfinished checkout.
--
-- This is the exact class of bug the Stage 6D final review already found
-- and fixed for the WEBHOOK path (0051's trial-rejection guard). That fix
-- was never applied to this, the CHECKOUT-VERIFICATION path's own trusted
-- mutation, because at the time 0051 was written this specific
-- interaction with the checkout-verify path's separate 'authenticated' ->
-- 'trial' mapping had not been identified.
--
-- TWO-PART FIX, applied together (belt-and-suspenders, mirroring exactly
-- how 0051 combined a corrected mapping function with an independent
-- RPC-level guard):
--   1. razorpayClient.ts's mapRazorpaySubscriptionStatus no longer maps
--      'authenticated' to 'trial' at all (separate change, this commit,
--      not a SQL change) — it now returns null for 'authenticated', the
--      same call mapRazorpayLiveStatusToLifecycleAction (the webhook
--      path's equivalent function) already made in Stage 6D, and for the
--      same reason: no reliable provider-derived expiry exists for this
--      state in this codebase today. razorpay-verify-payment/index.ts
--      then responds 409 ("payment is not yet in a state that grants
--      access") instead of activating anything — the frontend already
--      renders this as "still processing" (Stage 6E-5's
--      verification_pending category), and the subscription activates
--      for real once Razorpay's webhook later reports 'active', through
--      the already-hardened 0051 path.
--   2. THIS MIGRATION adds the RPC-level guard as defense in depth, for
--      exactly the reason 0051's own comment gives for its equivalent
--      guard: "if/when a future caller does route 'trial' with real
--      data." p_status remains a plain `text` parameter, not constrained
--      by an enum/CHECK to only 'active' — a 'trial' value stays
--      structurally reachable (a future code change, or a bug) even
--      though nothing in this codebase produces one today. The database,
--      not caller discipline, is the actual trust boundary here, exactly
--      as this project's own established precedent requires.
--
-- THE GUARD ITSELF: unconditional — p_status = 'trial' with
-- p_current_period_end null is rejected regardless of whether the
-- existing row already has a trial_end from some earlier period. This
-- function only ever runs against a freshly-initiated checkout (the
-- existing "no pending checkout to verify" ownership check above already
-- guarantees that, unchanged from 0049) — there is no legitimate prior
-- trial_end a NEW activation attempt should be allowed to inherit; every
-- call is judged solely on the live Razorpay data that specific call
-- received. Checked before the idempotency insert, so a malformed 'trial'
-- call never consumes a payment id as an idempotency key (which would
-- permanently block a legitimate, corrected retry for that same payment).
-- When a 'trial' activation IS allowed (p_current_period_end supplied),
-- trial_end is now explicitly set to it — mirroring 0051's own field-set
-- for the 'trial' lifecycle action exactly, so both trusted mutation
-- paths agree on what establishes a trial's boundary.
--
-- What this migration deliberately does NOT do:
--   - Does not modify 0049 or any other historical migration — this is a
--     new `create or replace function` with the same name and parameter
--     signature (a like-for-like replacement, the same technique 0051
--     used against 0050).
--   - Does not touch RLS anywhere.
--   - Does not touch apply_verified_razorpay_subscription_event (0051) —
--     its own, already-reviewed trial guard is untouched and unaffected.
--   - Does not weaken idempotency, ownership scoping, or the
--     pending_plan_id/pending_billing_interval read-not-accepted pattern
--     — all unchanged from 0049.
--   - Does not widen EXECUTE beyond what 0049 already granted
--     (authenticated only; anon and public remain revoked).
--   - No destructive statement; no data migration; no production data is
--     touched by this file (see the accompanying report's existing-data
--     audit — performed separately, not part of this migration).

create or replace function public.verify_and_activate_own_subscription(
  p_provider_payment_id text,
  p_status text,
  p_current_period_start timestamptz default null,
  p_current_period_end timestamptz default null
)
returns table (
  user_id uuid,
  plan_id uuid,
  status text,
  billing_interval text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean
)
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_row public.subscriptions%rowtype;
  v_event_id uuid;
begin
  select * into v_row from public.subscriptions where user_id = auth.uid();

  if v_row.user_id is null then
    raise exception 'no subscription found for the current user' using errcode = 'P0002';
  end if;

  -- Ownership/ordering check, unchanged from 0049.
  if v_row.provider_subscription_id is null or v_row.pending_plan_id is null or v_row.pending_billing_interval is null then
    raise exception 'no pending checkout to verify' using errcode = 'P0003';
  end if;

  -- SECURITY FIX (Stage 6E P0-1): a 'trial' status with no provider-derived
  -- period end is rejected outright, before any event id is consumed or
  -- any row is touched, rather than being allowed to persist with no
  -- expiry at all. Mirrors 0051's equivalent guard for the webhook path.
  if p_status = 'trial' and p_current_period_end is null then
    raise exception 'trial requires a provider-derived expiry' using errcode = 'P0007';
  end if;

  -- Idempotency, unchanged from 0049.
  insert into public.subscription_events (user_id, event_type, provider_event_id, payload)
  values (
    auth.uid(),
    'payment_verified',
    p_provider_payment_id,
    jsonb_build_object('plan_id', v_row.pending_plan_id, 'billing_interval', v_row.pending_billing_interval, 'status', p_status)
  )
  on conflict (provider_event_id) do nothing
  returning id into v_event_id;

  if v_event_id is null then
    return query
    select s.user_id, s.plan_id, s.status, s.billing_interval, s.current_period_start, s.current_period_end, s.cancel_at_period_end
    from public.subscriptions s
    where s.user_id = auth.uid();
    return;
  end if;

  return query
  update public.subscriptions s
  set
    plan_id = v_row.pending_plan_id,
    status = p_status,
    billing_interval = v_row.pending_billing_interval,
    current_period_start = coalesce(p_current_period_start, s.current_period_start),
    current_period_end = coalesce(p_current_period_end, s.current_period_end),
    -- SECURITY FIX (Stage 6E P0-1): explicitly established whenever status
    -- becomes 'trial' — p_current_period_end is guaranteed non-null here
    -- (checked above) — never left for resolveHasActiveAccess's null-
    -- means-indefinite fallback to cover. Left untouched for every other
    -- status, matching 0051's own precedent (it does not clear trial_end
    -- on 'activate'/'charge' either).
    trial_end = case when p_status = 'trial' then p_current_period_end else s.trial_end end,
    cancel_at_period_end = false,
    cancelled_at = null,
    provider_payment_id = p_provider_payment_id,
    pending_plan_id = null,
    pending_billing_interval = null
  where s.user_id = auth.uid()
  returning s.user_id, s.plan_id, s.status, s.billing_interval, s.current_period_start, s.current_period_end, s.cancel_at_period_end;
end;
$$;

revoke all on function public.verify_and_activate_own_subscription(text, text, timestamptz, timestamptz) from public;
revoke execute on function public.verify_and_activate_own_subscription(text, text, timestamptz, timestamptz) from anon;
grant execute on function public.verify_and_activate_own_subscription(text, text, timestamptz, timestamptz) to authenticated;

comment on function public.verify_and_activate_own_subscription(text, text, timestamptz, timestamptz) is
  'Security-corrected in 0054 (Stage 6E P0-1): a ''trial'' status with no '
  'provider-derived p_current_period_end is rejected outright, checked '
  'before the idempotency insert. trial_end is now explicitly set '
  'whenever status becomes ''trial'', mirroring apply_verified_razorpay_'
  'subscription_event''s (0051) equivalent guard. Paired with a separate, '
  'non-SQL fix: razorpayClient.ts''s mapRazorpaySubscriptionStatus no '
  'longer maps a live ''authenticated'' status to ''trial'' at all, so this '
  'guard is defense in depth against a future caller, not the sole fix. '
  'Everything else unchanged from 0049: self-service for the CALLING user '
  'only (auth.uid(), no user_id parameter), reads pending_plan_id/'
  'pending_billing_interval from the row rather than accepting them as '
  'parameters, idempotent via subscription_events.provider_event_id '
  '(0043), EXECUTE revoked from anon, granted to authenticated only.';
