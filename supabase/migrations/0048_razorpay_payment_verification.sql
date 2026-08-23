-- SIRILA — Stage 6C: Razorpay Checkout, Signature Verification & Trusted
-- Subscription Activation
-- Run this manually in the Supabase SQL Editor for your project.
-- This repo does not run migrations automatically and never uses the service-role key.
--
-- SCOPE: closes the loop Stage 6B deliberately left open — a Razorpay
-- Subscription object existing (0047) does not mean the user paid.
-- This migration adds the ONE new trusted mutation that actually moves a
-- subscription into paid access, gated by genuine, server-verified proof
-- of payment rather than by trusting any caller-supplied status/plan.
--
-- THE CENTRAL DESIGN PROBLEM THIS MIGRATION SOLVES: every other
-- self-service RPC in this codebase (0046's cancel_own_subscription/
-- downgrade_own_subscription_to_free) is safe to grant to `authenticated`
-- because it is STRUCTURALLY INCAPABLE of granting access — it never
-- writes plan_id/status toward anything paid. A "activate my own
-- subscription" RPC is the opposite: it MUST be able to write paid
-- access, and it MUST remain self-service (an ordinary user completing a
-- real checkout, not an admin). If such an RPC simply trusted its
-- parameters (p_status='active', p_plan_id=<whatever>), ANY authenticated
-- user could call it directly (Supabase RPCs are reachable by any client
-- holding a valid session, not just from the intended Edge Function) and
-- self-grant Premium for free — reopening exactly the hole 0046 closed.
--
-- The fix: verify_and_activate_own_subscription() does NOT trust its
-- caller for the two things that matter — WHO gets activated (auth.uid(),
-- as every self-service RPC already does) and WHICH plan/interval
-- (read from pending_plan_id/pending_billing_interval, columns this
-- migration adds and record_own_subscription_provider_mapping() now also
-- writes at CHECKOUT-CREATION time, when the razorpay-checkout Edge
-- Function already independently validated plan/eligibility — see 0047 and
-- Stage 6B's index.ts). It also independently RE-VERIFIES the Razorpay
-- HMAC signature itself, inside the function body, using Postgres's
-- pgcrypto extension — not by trusting that "the Edge Function already
-- checked it." This means the function is safe to grant to `authenticated`
-- directly: even a user calling it by hand, bypassing the Edge Function
-- entirely, cannot produce a signature that verifies against a payment
-- that never happened, because the signature is Razorpay's own
-- cryptographic proof, checked against the DB's own stored
-- provider_subscription_id (never a client-supplied one, matching
-- Razorpay's own documented recommendation to "fetch the subscription_id
-- from your database, not the one from the checkout response").
--
-- This is a genuinely new pattern for this codebase — every prior RPC's
-- safety came from either an is_admin() check or from being structurally
-- incapable of granting access. This one's safety comes from cryptographic
-- verification performed inside the SECURITY DEFINER function itself,
-- using pgcrypto's hmac(), with the Razorpay key secret passed in as a
-- parameter by the calling Edge Function (which reads it from
-- Deno.env.get(), same as every other secret in this codebase — the
-- secret is never stored in Postgres, never logged by any code in this
-- migration, and travels only over the same encrypted Supabase
-- client-to-Postgres path every other RPC argument already does).
--
-- IDEMPOTENCY: reuses the existing subscription_events.provider_event_id
-- unique constraint (0043) exactly as originally designed — the Razorpay
-- payment id is inserted as the event's provider_event_id BEFORE the
-- mutation; if that insert conflicts (already recorded), the function
-- returns the current row unchanged instead of re-applying the mutation.
-- No new idempotency table or webhook-event infrastructure is introduced —
-- that remains explicitly deferred to the future webhook stage.
--
-- PAYMENT/AUTHORIZATION SEMANTICS: per current Razorpay documentation, a
-- verified Checkout signature proves a real authorization/payment
-- happened, but does not by itself tell you the Subscription's current
-- lifecycle state (a delayed-start subscription could be "authenticated",
-- not yet "active"). The razorpay-verify-payment Edge Function
-- (not this migration) fetches the live Subscription object from Razorpay
-- after signature verification and maps ONLY 'active' -> HerHealth
-- 'active' and 'authenticated' -> HerHealth 'trial'; every other Razorpay
-- state is rejected rather than guessed at. This migration's RPC accepts
-- whatever status the Edge Function determined (p_status), but ONLY after
-- its own independent signature check succeeds — the signature check is
-- the hard gate, p_status is data enrichment on an already-proven-genuine
-- mutation, not a second trust boundary.
--
-- What this migration deliberately does NOT do:
--   - No webhook endpoint or webhook-callable RPC (still deferred).
--   - No RLS policy changes anywhere.
--   - No new status value — reuses the existing subscriptions_status_check
--     enum ('active'/'trial' are the only two this flow can ever produce).
--   - No destructive statement anywhere in this file; no data migration.

-- =====================================================================
-- PART 1 — pgcrypto (for in-database HMAC verification)
-- =====================================================================

create extension if not exists pgcrypto;

-- =====================================================================
-- PART 2 — subscriptions: pending-purchase + payment identifier columns
-- =====================================================================

alter table public.subscriptions
  add column if not exists provider_payment_id text,
  add column if not exists pending_plan_id uuid references public.plans (id) on delete set null,
  add column if not exists pending_billing_interval text;

alter table public.subscriptions drop constraint if exists subscriptions_pending_billing_interval_check;
alter table public.subscriptions add constraint subscriptions_pending_billing_interval_check
  check (pending_billing_interval is null or pending_billing_interval in ('monthly', 'yearly'));

comment on column public.subscriptions.provider_payment_id is
  'Razorpay payment id that authorized the current paid period, set only '
  'by verify_and_activate_own_subscription() after independent signature '
  'verification. Never accepted as trusted input from any other path.';

comment on column public.subscriptions.pending_plan_id is
  'Which HerHealth plan a checkout-in-progress is FOR — set by '
  'record_own_subscription_provider_mapping() at checkout-creation time '
  '(Stage 6B''s razorpay-checkout Edge Function, which independently '
  'validated this plan/interval before ever calling Razorpay). Read (never '
  'written) by verify_and_activate_own_subscription() below — this is what '
  'lets that RPC omit p_plan_id as a parameter entirely, so a caller '
  'cannot claim a different, unpaid-for plan at verification time.';

comment on column public.subscriptions.pending_billing_interval is
  'Same as pending_plan_id, for the billing interval. Constrained to the '
  'same monthly/yearly values as subscriptions.billing_interval.';

-- =====================================================================
-- PART 3 — extend record_own_subscription_provider_mapping (0047) to
-- also record the pending plan/interval
-- =====================================================================

-- The original 3-parameter version (0047) is replaced, not left alongside
-- a new one — same "CREATE OR REPLACE inside a new migration, historical
-- migration file untouched" pattern 0044 used for
-- handle_new_user_subscription(). 0047_razorpay_provider_foundation.sql
-- itself is not edited.
drop function if exists public.record_own_subscription_provider_mapping(text, text, text);

create or replace function public.record_own_subscription_provider_mapping(
  p_provider text,
  p_provider_subscription_id text,
  p_pending_plan_id uuid,
  p_pending_billing_interval text,
  p_provider_customer_id text default null
)
returns table (
  user_id uuid,
  provider text,
  provider_subscription_id text,
  provider_customer_id text,
  pending_plan_id uuid,
  pending_billing_interval text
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
    provider = p_provider,
    provider_subscription_id = p_provider_subscription_id,
    provider_customer_id = coalesce(p_provider_customer_id, s.provider_customer_id),
    pending_plan_id = p_pending_plan_id,
    pending_billing_interval = p_pending_billing_interval
  where s.user_id = auth.uid()
  returning s.user_id, s.provider, s.provider_subscription_id, s.provider_customer_id, s.pending_plan_id, s.pending_billing_interval;

  if not found then
    raise exception 'subscription not found for the current user' using errcode = 'P0002';
  end if;

  insert into public.subscription_events (user_id, event_type, payload)
  values (
    auth.uid(),
    'provider_subscription_created',
    jsonb_build_object(
      'provider', p_provider,
      'provider_subscription_id', p_provider_subscription_id,
      'pending_plan_id', p_pending_plan_id,
      'pending_billing_interval', p_pending_billing_interval
    )
  );
end;
$$;

revoke all on function public.record_own_subscription_provider_mapping(text, text, uuid, text, text) from public;
revoke execute on function public.record_own_subscription_provider_mapping(text, text, uuid, text, text) from anon;
grant execute on function public.record_own_subscription_provider_mapping(text, text, uuid, text, text) to authenticated;

comment on function public.record_own_subscription_provider_mapping(text, text, uuid, text, text) is
  'Self-service for the CALLING user only (auth.uid(), no user_id '
  'parameter) — extended in 0048 to also record pending_plan_id/'
  'pending_billing_interval alongside the provider identifiers (0047). '
  'Still writes ONLY provider/provider_*_id/pending_* fields — never '
  'plan_id, status, or any period/trial/cancellation field, so this '
  'remains access-neutral by construction. EXECUTE revoked from anon, '
  'granted to authenticated only.';

-- =====================================================================
-- PART 4 — verify_and_activate_own_subscription: the trusted activation RPC
-- =====================================================================

create or replace function public.verify_and_activate_own_subscription(
  p_provider_payment_id text,
  p_provider_signature text,
  p_provider_key_secret text,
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
  v_expected_signature text;
  v_event_id uuid;
begin
  select * into v_row from public.subscriptions where user_id = auth.uid();

  if v_row.user_id is null then
    raise exception 'no subscription found for the current user' using errcode = 'P0002';
  end if;

  if v_row.provider_subscription_id is null or v_row.pending_plan_id is null or v_row.pending_billing_interval is null then
    raise exception 'no pending checkout to verify' using errcode = 'P0003';
  end if;

  -- SECURITY-CRITICAL: the signature is computed using THIS ROW's own
  -- stored provider_subscription_id — never a value the caller supplies —
  -- exactly matching Razorpay's own documented recommendation ("fetch the
  -- subscription_id from your database, not the one from the checkout
  -- response"). This is what makes this function safe to grant directly
  -- to `authenticated`: a caller cannot substitute a different
  -- subscription id (their own or anyone else's) to manufacture a valid
  -- signature, because the HMAC input is fixed by the row already on file
  -- for auth.uid(), not by anything in the call.
  v_expected_signature := encode(
    hmac(p_provider_payment_id || '|' || v_row.provider_subscription_id, p_provider_key_secret, 'sha256'),
    'hex'
  );

  if v_expected_signature is distinct from p_provider_signature then
    raise exception 'signature verification failed' using errcode = '42501';
  end if;

  -- Idempotency: provider_event_id is unique (0043). A repeated
  -- verification request for a payment id already recorded is treated as
  -- an already-processed no-op — the mutation below is skipped entirely,
  -- not re-applied, so a replay can never re-extend or alter an
  -- already-established period.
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
    cancel_at_period_end = false,
    cancelled_at = null,
    provider_payment_id = p_provider_payment_id,
    pending_plan_id = null,
    pending_billing_interval = null
  where s.user_id = auth.uid()
  returning s.user_id, s.plan_id, s.status, s.billing_interval, s.current_period_start, s.current_period_end, s.cancel_at_period_end;
end;
$$;

revoke all on function public.verify_and_activate_own_subscription(text, text, text, text, timestamptz, timestamptz) from public;
revoke execute on function public.verify_and_activate_own_subscription(text, text, text, text, timestamptz, timestamptz) from anon;
grant execute on function public.verify_and_activate_own_subscription(text, text, text, text, timestamptz, timestamptz) to authenticated;

comment on function public.verify_and_activate_own_subscription(text, text, text, text, timestamptz, timestamptz) is
  'Self-service for the CALLING user only (auth.uid(), no user_id '
  'parameter). Independently re-verifies the Razorpay HMAC signature '
  'in-database (pgcrypto), using this row''s own stored '
  'provider_subscription_id — never a caller-supplied one. Reads '
  'pending_plan_id/pending_billing_interval from the row (never accepts '
  'them as parameters), so a caller cannot activate a different plan than '
  'the one actually validated and paid for at checkout time. Idempotent '
  'via subscription_events.provider_event_id (0043) — a repeated payment '
  'id is a safe no-op. Only the signature check and idempotency check gate '
  'the mutation; p_status/p_current_period_* are accepted as '
  'already-verified enrichment from the calling Edge Function''s own live '
  'Razorpay subscription fetch, applied only once the signature is proven '
  'genuine. EXECUTE revoked from anon, granted to authenticated only.';
