-- SIRILA — Stage 6E-4 (P0): User-Facing Billing/Subscription History (READ-ONLY)
-- Run this manually in the Supabase SQL Editor for your project.
-- This repo does not run migrations automatically and never uses the service-role key.
--
-- SCOPE: closes the gap identified in Stage 6E's discovery report — a user
-- has never had any way to see their own subscription lifecycle history.
-- public.subscription_events (0043) already exists as an append-only audit
-- log written by every subscription-affecting RPC since (cancel_own_
-- subscription, downgrade_own_subscription_to_free, admin_set_user_
-- subscription, record_own_subscription_provider_mapping, verify_and_
-- activate_own_subscription, apply_verified_razorpay_subscription_event),
-- but has ZERO RLS policies for any client role — 0043's own comment
-- explicitly anticipated this: "A future SECURITY DEFINER RPC ... is the
-- intended path for any user-facing billing-history UI ... not a direct
-- table policy." This migration is that anticipated function.
--
-- THIS IS READ-ONLY. No INSERT/UPDATE/DELETE statement of any kind exists
-- in this file. It adds exactly one function, list_own_subscription_events,
-- following the same self-service precedent as cancel_own_subscription/
-- downgrade_own_subscription_to_free (0046): SECURITY DEFINER, scoped
-- unconditionally to auth.uid(), with NO user_id parameter at all — there
-- is nothing a caller could supply to read another user's history.
--
-- DELIBERATELY NOT RETURNED, by design:
--   - subscription_events.payload (jsonb) is never selected. Every event
--     type's payload was inspected before writing this migration:
--     'admin_subscription_update' embeds the acting admin's auth.uid() —
--     internal support metadata, not this user's own data, and must never
--     be exposed to them. Other payloads embed plan_id/status/provider
--     identifiers already available (or intentionally not shown, see
--     below) through other authoritative, current-state reads. Selecting
--     payload at all would require re-litigating this per event type on
--     every future subscription_events writer; selecting none of it is the
--     conservative, permanently-safe default.
--   - No amount or currency: this codebase never stores either anywhere,
--     for any event, at any stage (verified by reading every write to
--     subscription_events across 0046/0048/0049/0050/0051) — there is
--     nothing authoritative to return. Inventing one client-side is
--     explicitly forbidden for this stage.
--   - No per-event plan/billing-interval/status snapshot: most event types
--     (every webhook-driven one) never recorded which plan was in effect
--     at that moment, only current-state mutations. Returning subscriptions'
--     CURRENT plan/status alongside a historical row would misrepresent it
--     as if it were true at that point in time. The frontend instead shows
--     current plan/status/cancellation state once, from the already-
--     existing useSubscription() hook (unchanged by this migration), and
--     this function supplies only the historical timeline itself.
--   - provider_payment_id is returned ONLY for 'payment_verified' rows
--     (where subscription_events.provider_event_id IS the real Razorpay
--     payment id the user's own browser already received during checkout,
--     see verify_and_activate_own_subscription/0049) — never for
--     webhook-driven rows, whose provider_event_id is a SHA-256 hash of
--     the raw webhook body (0050/0051's idempotency key), meaningless and
--     unsafe-by-convention to present as if it were a payment reference.
--
-- Depends on 0043_subscriptions_plan_model.sql (public.subscription_events,
-- including its existing subscription_events_user_id_created_at_idx index).

create or replace function public.list_own_subscription_events(
  p_page integer default 1,
  p_page_size integer default 25
)
returns table (
  event_type text,
  occurred_at timestamptz,
  provider_payment_id text,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_page integer := greatest(coalesce(p_page, 1), 1);
  v_page_size integer := least(greatest(coalesce(p_page_size, 25), 1), 100);
begin
  return query
  select
    e.event_type,
    e.occurred_at,
    case when e.event_type = 'payment_verified' then e.provider_event_id else null end as provider_payment_id,
    count(*) over() as total_count
  from public.subscription_events e
  where e.user_id = auth.uid()
  order by e.occurred_at desc, e.created_at desc
  limit v_page_size
  offset (v_page - 1) * v_page_size;
end;
$$;

revoke all on function public.list_own_subscription_events(integer, integer) from public;
revoke execute on function public.list_own_subscription_events(integer, integer) from anon;
grant execute on function public.list_own_subscription_events(integer, integer) to authenticated;

comment on function public.list_own_subscription_events(integer, integer) is
  'Self-service, READ-ONLY, paginated subscription/billing history for the '
  'CALLING user only (auth.uid(), no user_id parameter exists — there is '
  'no value a caller could supply to read another user''s history). '
  'Contains no INSERT/UPDATE/DELETE of any kind. Never selects '
  'subscription_events.payload (see this file''s header comment for why) '
  'or any amount/currency (this codebase stores neither, for any event). '
  'provider_payment_id is populated only for payment_verified rows — never '
  'for webhook-driven rows, whose provider_event_id is an opaque SHA-256 '
  'idempotency hash, not a real payment reference. EXECUTE is explicitly '
  'revoked from anon and granted only to authenticated.';
