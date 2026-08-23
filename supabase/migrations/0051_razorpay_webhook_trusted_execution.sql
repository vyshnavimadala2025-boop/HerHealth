-- SIRILA — Stage 6D Security Remediation: trusted webhook execution boundary
-- Run this manually in the Supabase SQL Editor for your project.
--
-- SCOPE: fixes the CRITICAL finding from the Stage 6D final review — a
-- self-renewal billing bypass. apply_verified_razorpay_subscription_event()
-- (0050) was granted EXECUTE to `anon`, because a Razorpay webhook has no
-- user JWT and therefore no `authenticated` session to gate on. But
-- `anon` is not a "no session" role — it is the role ANY unauthenticated
-- HTTP caller presents, including a browser using nothing but the public
-- anon key. Any user who had EVER completed one real, paid Razorpay
-- checkout (so their subscriptions.plan_id was legitimately premium at
-- some point) could call this RPC directly with their own known
-- provider_subscription_id (returned to them by Stage 6B's checkout-prep
-- response), a fabricated event id, p_lifecycle_action='activate', and an
-- arbitrary future p_current_period_end — self-renewing premium access
-- indefinitely without ever paying again. plan_id itself was never
-- exposed to this bypass (0050's RPC never touches plan_id), but status/
-- period extension alone was sufficient, since resolveHasActiveAccess
-- (Stage 6A) only re-checks status/dates against whatever plan_id the row
-- already has.
--
-- THE FIX (explicitly directed: "Option B — narrowly scoped trusted
-- server-side exception," NOT Supabase Vault, NOT database-stored
-- secrets): this migration revokes EXECUTE from `anon` and grants it to
-- `service_role` instead. This is a deliberate, one-function exception to
-- this project's otherwise-absolute "never use the service-role key"
-- rule, repeated in every migration header since 0001 — made here only
-- because this specific operation (a provider-authenticated, no-user-
-- session, access-granting mutation) is exactly the class of operation
-- that rule was never designed to cover, and every alternative within the
-- prior constraints (anon-grantable self-service RPC, in-database secret
-- verification) was either exploitable or explicitly ruled out. The
-- razorpay-webhook Edge Function (not this migration) now constructs its
-- Supabase client using SUPABASE_SERVICE_ROLE_KEY — a standard secret
-- Supabase auto-injects into every Edge Function's environment, requiring
-- no new `supabase secrets set` call — used for NO OTHER purpose than
-- this one RPC call, never returned to any caller, never logged, never
-- present in any frontend-reachable variable. `authenticated` and
-- `public` remain revoked exactly as 0050 left them — a logged-in user
-- calling this RPC with their own session now gets a permission-denied
-- error at the database engine level, before the function body ever
-- executes. This is the actual, authoritative enforcement point: Postgres
-- checks EXECUTE grants before invoking a function's body, so no
-- additional in-body role check was added — one would be redundant at
-- best and, if subtly wrong about how Supabase's connection pooling
-- presents the caller's role internally, could introduce a new bug this
-- migration cannot verify against a live database. The GRANT itself is
-- the trust boundary.
--
-- ALSO FIXES the MEDIUM finding: the 'trial' action previously never set
-- trial_end, and — combined with resolveHasActiveAccess's deliberate
-- "null timestamp means valid indefinitely" policy (correct for an admin
-- comp, wrong for an unbounded trial) — could have granted unbounded
-- trial access once trials are ever wired into checkout creation (they
-- are not yet, per Stage 6B's own disclosed gap). Per the explicit
-- instruction, 'trial' now REJECTS (raises an exception, causing
-- Razorpay's standard retry behavior) when no provider-derived period end
-- is available, and sets trial_end explicitly (from p_current_period_end)
-- when it is. Separately, mapRazorpayLiveStatusToLifecycleAction
-- (razorpay-webhook/provider/webhookEvents.ts) no longer routes a live
-- 'authenticated' status to 'trial' at all today — it maps to
-- 'audit_only', since Razorpay's live-fetched subscription object
-- currently carries no reliable trial-boundary field this codebase reads
-- (Stage 6B never sets start_at). The RPC-level guard below is defense in
-- depth for if/when a future caller does route 'trial' with real data.
--
-- What this migration deliberately does NOT do:
--   - Does not touch plan_id handling (unaffected by either fix).
--   - Does not introduce Supabase Vault or any database-stored secret —
--     explicitly ruled out for this remediation.
--   - Does not change the atomic idempotency mechanism (still
--     subscription_events.provider_event_id's unique constraint, 0043) —
--     re-verified unchanged below, not touched by either fix.
--   - Does not change RLS anywhere.
--   - No destructive statement; no data migration.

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

  -- SECURITY FIX: a 'trial' action with no provider-derived period end
  -- is rejected outright, before any row is touched, rather than being
  -- allowed to silently create unbounded access. Checked before the
  -- idempotency insert too, so a malformed 'trial' call never consumes
  -- an event id.
  if p_lifecycle_action = 'trial' and p_current_period_end is null then
    raise exception 'trial requires a provider-derived expiry' using errcode = 'P0006';
  end if;

  select s.user_id into v_user_id from public.subscriptions s where s.provider_subscription_id = p_provider_subscription_id;

  if v_user_id is null then
    raise exception 'no subscription found for provider_subscription_id' using errcode = 'P0004';
  end if;

  -- Atomic idempotency (unchanged from 0050): the insert itself is the
  -- check — a concurrent duplicate delivery's insert either succeeds
  -- (first time) or hits the unique constraint and returns zero rows.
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
      -- p_current_period_end is guaranteed non-null here (checked above).
      update public.subscriptions s
      set status = 'trial',
          trial_end = p_current_period_end,
          current_period_start = coalesce(p_current_period_start, s.current_period_start),
          current_period_end = coalesce(p_current_period_end, s.current_period_end)
      where s.user_id = v_user_id;
    when 'charge' then
      update public.subscriptions s
      set status = 'active',
          current_period_start = coalesce(p_current_period_start, s.current_period_start),
          current_period_end = coalesce(p_current_period_end, s.current_period_end),
          provider_payment_id = coalesce(p_provider_payment_id, s.provider_payment_id)
      where s.user_id = v_user_id;
    when 'mark_past_due' then
      update public.subscriptions s
      set status = 'past_due'
      where s.user_id = v_user_id;
    when 'cancel' then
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
      null;
  end case;

  return query
  select s.user_id, s.status, s.billing_interval, s.current_period_start, s.current_period_end, s.cancel_at_period_end, s.cancelled_at
  from public.subscriptions s
  where s.user_id = v_user_id;
end;
$$;

-- SECURITY FIX: anon can no longer call this function at all. Only
-- service_role can — the razorpay-webhook Edge Function's ONLY caller,
-- using SUPABASE_SERVICE_ROLE_KEY internally, never exposed to any
-- client. `authenticated` was already revoked in 0050 and remains so.
revoke all on function public.apply_verified_razorpay_subscription_event(text, text, text, text, text, timestamptz, timestamptz) from public;
revoke execute on function public.apply_verified_razorpay_subscription_event(text, text, text, text, text, timestamptz, timestamptz) from anon;
revoke execute on function public.apply_verified_razorpay_subscription_event(text, text, text, text, text, timestamptz, timestamptz) from authenticated;
grant execute on function public.apply_verified_razorpay_subscription_event(text, text, text, text, text, timestamptz, timestamptz) to service_role;

comment on function public.apply_verified_razorpay_subscription_event(text, text, text, text, text, timestamptz, timestamptz) is
  'Webhook trusted mutation (Stage 6D, security-remediated 0051). EXECUTE '
  'is granted ONLY to service_role — the one, deliberate, narrowly-scoped '
  'exception in this codebase to the "never use service-role key" rule, '
  'made because this operation (provider-authenticated, no user session, '
  'access-granting) has no other correct database-level trust boundary '
  'that does not require storing a secret in Postgres. Neither anon nor '
  'authenticated can invoke this function — confirmed by explicit REVOKE '
  'statements, not merely omission. Ownership resolved via '
  'provider_subscription_id (never a parameter a client could exploit '
  'without also possessing the service-role key, which never reaches any '
  'client). Idempotent via subscription_events.provider_event_id (0043). '
  '''trial'' rejects when no provider-derived period end is supplied, '
  'preventing unbounded trial access. Never touches plan_id.';
