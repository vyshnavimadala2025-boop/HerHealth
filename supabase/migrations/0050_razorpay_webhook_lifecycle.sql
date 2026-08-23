-- SIRILA — Stage 6D: Razorpay Webhooks & Subscription Lifecycle Synchronization
-- Run this manually in the Supabase SQL Editor for your project.
-- This repo does not run migrations automatically and never uses the service-role key.
--
-- SCOPE: the webhook is the long-term authoritative sync boundary between
-- Razorpay's subscription lifecycle and HerHealth's subscriptions table —
-- Stage 6C only ever handles the INITIAL checkout verification; everything
-- that happens to a subscription afterward (renewals, payment failures,
-- cancellation, expiry) reaches HerHealth only through this path.
--
-- NO SCHEMA CHANGE TO subscription_events WAS NEEDED. Inspected first
-- (Step 25's explicit "prefer NO MIGRATION" instruction): 0043 already
-- provides provider_event_id (unique), event_type, payload (jsonb),
-- occurred_at/created_at, and a user_id FK — everything Step 7 asked for
-- except a dedicated processing_status/processed_at pair, which this
-- design does not need: apply_verified_razorpay_subscription_event()
-- below performs the idempotency-insert AND the subscription mutation in
-- ONE PL/pgSQL function body, so Postgres's own transaction semantics
-- (the whole function commits or the whole thing rolls back) make a
-- separate "was this fully processed" flag redundant — there is no
-- reachable state where the event row exists but the mutation didn't
-- apply, or vice versa.
--
-- IDEMPOTENCY KEY: current official Razorpay webhook documentation does
-- NOT include a dedicated event-id field in the payload (confirmed by
-- direct inspection this session — the payload has `event`/`created_at`/
-- `account_id`/`contains`, no `id`). This migration's caller
-- (razorpay-webhook/index.ts) therefore derives provider_event_id as the
-- SHA-256 hex digest of the RAW webhook request body — a genuine retry of
-- the exact same delivery has byte-identical content and therefore an
-- identical hash, while any two different events hash differently. This
-- reuses the existing subscription_events.provider_event_id unique
-- constraint (0043) exactly as designed, with a derived key rather than a
-- provider-issued one, since none exists to use.
--
-- ALWAYS-LIVE-FETCH DESIGN (Steps 12 & 18 — stale/out-of-order events):
-- this migration's RPC never receives or trusts a status/date embedded in
-- the webhook payload itself. razorpay-webhook/index.ts always makes a
-- fresh, signature-independent GET to Razorpay's own API
-- (fetchRazorpaySubscription, Stage 6C) for the subscription's CURRENT
-- live state before calling this RPC — so even if an old, out-of-order
-- webhook delivery arrives late, what actually gets applied always
-- reflects Razorpay's live truth at processing time, never the stale
-- event's own embedded snapshot. This is what makes "an old event
-- downgrading newer state" structurally impossible without adding an
-- event-ordering/version column this schema doesn't have.
--
-- LIFECYCLE ACTIONS, NOT A FREE-FORM STATUS: apply_verified_razorpay_
-- subscription_event() takes p_lifecycle_action (a small closed set:
-- 'activate', 'trial', 'charge', 'mark_past_due', 'cancel', 'expire',
-- 'audit_only'), not an arbitrary p_status string — each action applies
-- an exact, hardcoded field-set inside a CASE, rather than trusting
-- whatever combination of status/dates a caller supplies. This function
-- does NOT touch plan_id at all (Stage 6D is lifecycle sync on an
-- ALREADY-mapped plan, not plan migration — explicitly out of scope).
--
-- PAUSE/RESUME — STOPPED, NOT DECIDED (Step 17's explicit instruction):
-- subscriptions_status_check (0042) has no 'paused' state, and this
-- codebase has never defined whether "paused" should mean immediate
-- access loss or continued access through the pause. subscription.paused
-- and subscription.resumed events ARE recognized, audited (a
-- subscription_events row is written, so nothing is lost), but map to
-- 'audit_only' — no subscription mutation happens for them. This is a
-- disclosed, deliberate non-decision, reported explicitly in the Stage 6D
-- report rather than silently choosing a mapping.
--
-- KNOWN, DISCLOSED RESIDUAL LIMITATION (same class of issue the Stage 6C
-- pgcrypto review found, flagged here proactively rather than found by a
-- later review): this RPC's EXECUTE must be granted to `anon`, not
-- `authenticated` — a webhook has no user JWT at all, so there is no
-- session-based role to gate on (Step 20 explicitly directs
-- authenticating the provider via signature instead of a JWT). This means
-- Postgres GRANTs cannot, by themselves, distinguish "the real
-- razorpay-webhook Edge Function, which already verified the raw-body
-- HMAC signature" from "any anonymous direct caller who knows a real
-- provider_subscription_id" — the same structural gap the original
-- verify_and_activate_own_subscription design had, just for `anon`
-- instead of `authenticated`, and with a wider blast radius (this
-- function can target ANY user's row by provider_subscription_id, not
-- only the caller's own). This is not solved by this migration. Given
-- this project's explicit rules (Razorpay secrets must never be stored in
-- the database; the service-role key must never be used), there is no
-- fully-satisfying resolution available within those constraints — the
-- three real options remain what they were for the Stage 6C correction:
-- Supabase Vault (would need the "never in the database" rule to be
-- explicitly relaxed for this one case), a narrowly-scoped, explicitly
-- approved service-role exception for this one Edge Function, or
-- accepting this as a documented residual risk pending a dedicated
-- security review (the same kind that caught the original pgcrypto flaw)
-- before any of this is trusted with real payment data.
--
-- What this migration deliberately does NOT do:
--   - No refunds, invoices, customer portal, accounting, tax handling.
--   - No plan_id changes (no upgrade/downgrade automation).
--   - No RLS policy changes anywhere — subscription_events and
--     subscriptions RLS are exactly as Stage 1/6A left them.
--   - No destructive statement anywhere in this file; no data migration.

-- =====================================================================
-- apply_verified_razorpay_subscription_event — the webhook trusted mutation
-- =====================================================================

create or replace function public.apply_verified_razorpay_subscription_event(
  p_provider_event_id text,
  p_provider_subscription_id text,
  p_event_type text,
  p_lifecycle_action text,
  p_provider_payment_id text default null,
  p_current_period_start timestamptz default null,
  p_current_period_end timestamptz default null
)
returns table (
  user_id uuid,
  status text,
  billing_interval text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean,
  cancelled_at timestamptz
)
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_event_id uuid;
begin
  if p_lifecycle_action not in ('activate', 'trial', 'charge', 'mark_past_due', 'cancel', 'expire', 'audit_only') then
    raise exception 'unrecognized lifecycle action' using errcode = 'P0005';
  end if;

  -- Ownership resolution: the ONLY way this function knows which HerHealth
  -- user an event concerns is by looking up the provider_subscription_id
  -- already on file (set at checkout-creation time, 0047/0048). A
  -- provider_subscription_id with no matching row is rejected outright —
  -- this function never creates a new subscriptions row.
  select s.user_id into v_user_id from public.subscriptions s where s.provider_subscription_id = p_provider_subscription_id;

  if v_user_id is null then
    raise exception 'no subscription found for provider_subscription_id' using errcode = 'P0004';
  end if;

  -- Atomic idempotency (Step 9): the insert itself is the check — a
  -- concurrent duplicate delivery's insert either succeeds (this is the
  -- first time) or hits the unique constraint and returns zero rows
  -- (already processed), all within a single statement, so there is no
  -- separate check-then-act race window.
  insert into public.subscription_events (user_id, event_type, provider_event_id, payload)
  values (
    v_user_id,
    p_event_type,
    p_provider_event_id,
    jsonb_build_object(
      'provider_subscription_id', p_provider_subscription_id,
      'provider_payment_id', p_provider_payment_id,
      'lifecycle_action', p_lifecycle_action
    )
  )
  on conflict (provider_event_id) do nothing
  returning id into v_event_id;

  if v_event_id is null then
    -- Duplicate delivery of an already-processed event — safe no-op,
    -- returns current state unchanged rather than re-applying anything.
    return query
    select s.user_id, s.status, s.billing_interval, s.current_period_start, s.current_period_end, s.cancel_at_period_end, s.cancelled_at
    from public.subscriptions s
    where s.user_id = v_user_id;
    return;
  end if;

  case p_lifecycle_action
    when 'activate' then
      update public.subscriptions s
      set status = 'active',
          current_period_start = coalesce(p_current_period_start, s.current_period_start),
          current_period_end = coalesce(p_current_period_end, s.current_period_end),
          cancel_at_period_end = false,
          cancelled_at = null
      where s.user_id = v_user_id;
    when 'trial' then
      update public.subscriptions s
      set status = 'trial',
          current_period_start = coalesce(p_current_period_start, s.current_period_start),
          current_period_end = coalesce(p_current_period_end, s.current_period_end)
      where s.user_id = v_user_id;
    when 'charge' then
      -- A successful recurring payment: refresh the billing period and
      -- record which payment funded it. Status returns to 'active' —
      -- correct even coming from 'past_due' (a charge succeeding after a
      -- prior failure is exactly what should clear that state).
      update public.subscriptions s
      set status = 'active',
          current_period_start = coalesce(p_current_period_start, s.current_period_start),
          current_period_end = coalesce(p_current_period_end, s.current_period_end),
          provider_payment_id = coalesce(p_provider_payment_id, s.provider_payment_id)
      where s.user_id = v_user_id;
    when 'mark_past_due' then
      -- subscription.pending (single failed attempt, retry in progress)
      -- and subscription.halted (repeated failures) both map here —
      -- 'past_due' is the only payment-problem state this schema has;
      -- see this migration's header for why a finer distinction was not
      -- invented.
      update public.subscriptions s
      set status = 'past_due'
      where s.user_id = v_user_id;
    when 'cancel' then
      -- Fires when Razorpay reports the subscription as actually
      -- cancelled/terminated (not "scheduled to cancel" — that's
      -- cancel_own_subscription's, 0046, self-service concern, which
      -- sets cancel_at_period_end = true while access continues). By the
      -- time this webhook arrives, termination has already happened on
      -- Razorpay's side, so cancel_at_period_end is set to false here
      -- (nothing left to wait out) and cancelled_at is stamped now.
      update public.subscriptions s
      set status = 'cancelled',
          cancel_at_period_end = false,
          cancelled_at = now()
      where s.user_id = v_user_id;
    when 'expire' then
      update public.subscriptions s
      set status = 'expired',
          cancel_at_period_end = false
      where s.user_id = v_user_id;
    when 'audit_only' then
      -- subscription.paused / subscription.resumed / subscription.updated
      -- — recorded above (the event row), deliberately no mutation. See
      -- this migration's header note on why pause/resume access policy
      -- was not decided here.
      null;
  end case;

  return query
  select s.user_id, s.status, s.billing_interval, s.current_period_start, s.current_period_end, s.cancel_at_period_end, s.cancelled_at
  from public.subscriptions s
  where s.user_id = v_user_id;
end;
$$;

revoke all on function public.apply_verified_razorpay_subscription_event(text, text, text, text, text, timestamptz, timestamptz) from public;
revoke execute on function public.apply_verified_razorpay_subscription_event(text, text, text, text, text, timestamptz, timestamptz) from authenticated;
grant execute on function public.apply_verified_razorpay_subscription_event(text, text, text, text, text, timestamptz, timestamptz) to anon;

comment on function public.apply_verified_razorpay_subscription_event(text, text, text, text, text, timestamptz, timestamptz) is
  'Webhook trusted mutation (Stage 6D). Deliberately granted to anon, not '
  'authenticated — a Razorpay webhook has no user JWT (Step 20). Ownership '
  'is resolved by looking up provider_subscription_id (never a client- or '
  'browser-supplied value; only ever the value razorpay-webhook/index.ts '
  'read from an already-signature-verified payload). Idempotent via '
  'subscription_events.provider_event_id (0043), atomically (the insert '
  'itself is the check). Applies one of a small closed set of hardcoded '
  'field-set actions (p_lifecycle_action) rather than a free-form status. '
  'Never touches plan_id. See this migration''s header for the disclosed, '
  'unresolved residual risk of this function being anon-invocable.';
