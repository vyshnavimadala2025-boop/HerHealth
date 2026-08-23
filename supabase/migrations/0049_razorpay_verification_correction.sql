-- SIRILA — Stage 6C Correction: move Razorpay signature verification out
-- of PostgreSQL into the Edge Function layer
-- Run this manually in the Supabase SQL Editor for your project.
-- This repo does not run migrations automatically and never uses the service-role key.
--
-- SCOPE: a focused security review of 0048_razorpay_payment_verification.sql
-- found a CRITICAL flaw in verify_and_activate_own_subscription() as
-- originally written: it accepted the Razorpay key secret
-- (p_provider_key_secret) as a plain SQL parameter, and computed the HMAC
-- itself via pgcrypto. Because EXECUTE on that function was necessarily
-- granted to `authenticated` (it has to remain self-service — an ordinary
-- user completing their own checkout, not an admin), ANY authenticated
-- user could call it DIRECTLY, bypassing the razorpay-verify-payment Edge
-- Function entirely, and supply their OWN chosen value for
-- p_provider_key_secret alongside a signature they computed themselves
-- using that same chosen value. Because the function compared the
-- caller-supplied "secret" against the caller-supplied "signature" — both
-- attacker-controlled — the check would always pass. This let any user
-- self-activate Premium with zero payment, functionally reopening the
-- self-grant hole 0046 closed, just disguised behind an HMAC call that
-- looked like real verification but verified nothing meaningful when
-- invoked outside its intended caller.
--
-- THE FIX: signature verification now happens entirely inside
-- razorpay-verify-payment/index.ts (Deno, using the Web Crypto API for
-- HMAC-SHA256 and node:crypto's timingSafeEqual for the comparison — see
-- razorpayClient.ts's computeRazorpayHmacHex/verifyRazorpaySignature).
-- The Razorpay key secret is read only via Deno.env.get() in that
-- function and never becomes a SQL parameter, never enters Postgres in
-- any form, and is never stored anywhere.
--
-- PART 1 drops the old 6-parameter verify_and_activate_own_subscription()
-- (0048) and replaces it with a 4-parameter version that accepts NO
-- secret and NO signature — only the already-verified facts the Edge
-- Function determined (payment id, mapped status, live period dates).
-- Everything else about the function is unchanged from 0048: still
-- auth.uid()-scoped with no user_id parameter, still reads
-- pending_plan_id/pending_billing_interval from the row rather than
-- accepting them as parameters (so a caller cannot claim a different,
-- unpaid-for plan), still idempotent via
-- subscription_events.provider_event_id (0043).
--
-- pgcrypto (enabled by 0048) is left enabled — it is a standard,
-- harmless Postgres extension; nothing in this migration reintroduces a
-- reason to use it, but disabling an extension is a more disruptive,
-- unnecessary operation than simply no longer calling hmac() anywhere,
-- which this migration already achieves.
--
-- AN IMPORTANT LIMITATION THIS CORRECTION DOES NOT FULLY CLOSE, DISCLOSED
-- RATHER THAN HIDDEN: removing the (broken) in-database signature check
-- does not, by itself, prove the new function is safe against DIRECT
-- invocation — it only removes the flawed crypto layer. The new function
-- still performs a real mutation (toward paid access) and EXECUTE must
-- still be granted to `authenticated` for the intended Edge-Function-
-- mediated flow to work at all. Genuinely closing "can a user call this
-- RPC directly and self-activate" requires the database to hold some
-- verification capability the caller cannot supply — which, given this
-- project's explicit rules that the Razorpay secret must never be stored
-- in the database and the service-role key must never be used, has no
-- fully-satisfying answer within those constraints. This was reported
-- explicitly (not silently assumed solved) in the Stage 6C security
-- correction report accompanying this migration. Fully closing it
-- requires a follow-up decision: Supabase Vault (stores a verification
-- secret in Postgres, which the "never in the database" rule as currently
-- stated would need to explicitly permit), deferring real activation to
-- Stage 6D's webhook (server-to-server, never routed through an
-- authenticated-grantable RPC) instead of this client-triggered path, or
-- an explicitly-approved, narrowly-scoped service-role exception.

-- =====================================================================
-- PART 1 — replace verify_and_activate_own_subscription: no secret, no
-- signature parameter; verification now happens entirely in the Edge
-- Function before this is ever called
-- =====================================================================

drop function if exists public.verify_and_activate_own_subscription(text, text, text, text, timestamptz, timestamptz);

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

  -- Ownership/ordering check, unchanged from 0048: a row with no pending
  -- checkout has nothing to activate. provider_subscription_id/
  -- pending_plan_id/pending_billing_interval only exist because
  -- record_own_subscription_provider_mapping() (0047/0048) already set
  -- them for THIS user's own row at checkout-creation time.
  if v_row.provider_subscription_id is null or v_row.pending_plan_id is null or v_row.pending_billing_interval is null then
    raise exception 'no pending checkout to verify' using errcode = 'P0003';
  end if;

  -- Idempotency: provider_event_id is unique (0043). A repeated
  -- activation request for a payment id already recorded is treated as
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

revoke all on function public.verify_and_activate_own_subscription(text, text, timestamptz, timestamptz) from public;
revoke execute on function public.verify_and_activate_own_subscription(text, text, timestamptz, timestamptz) from anon;
grant execute on function public.verify_and_activate_own_subscription(text, text, timestamptz, timestamptz) to authenticated;

comment on function public.verify_and_activate_own_subscription(text, text, timestamptz, timestamptz) is
  'Corrected in 0049: no longer accepts a secret or signature — Razorpay '
  'HMAC verification now happens in razorpay-verify-payment/index.ts '
  '(Edge Function, Web Crypto + timingSafeEqual), before this function is '
  'ever called. Self-service for the CALLING user only (auth.uid(), no '
  'user_id parameter). Reads pending_plan_id/pending_billing_interval '
  'from the row (never accepts them as parameters), so a caller cannot '
  'activate a different plan than the one actually validated at checkout '
  'time. Idempotent via subscription_events.provider_event_id (0043). '
  'EXECUTE revoked from anon, granted to authenticated only — see this '
  'migration''s header for the disclosed, unresolved residual question '
  'about direct invocation this correction does not fully close.';
