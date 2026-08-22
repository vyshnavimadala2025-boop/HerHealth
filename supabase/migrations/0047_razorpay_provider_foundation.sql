-- SIRILA — Stage 6B: Razorpay Provider Foundation
-- Run this manually in the Supabase SQL Editor for your project.
-- This repo does not run migrations automatically and never uses the service-role key.
--
-- SCOPE: the smallest additive schema needed to connect HerHealth's existing
-- plan/subscription model to Razorpay, per the Stage 6 audit's Section 5
-- finding (a Razorpay Plan is period-fixed — monthly and yearly are two
-- distinct Razorpay Plan objects, so each HerHealth plan needs two provider
-- plan ids, not one) and Section 6 (provider_product_id/provider_price_id
-- do not exist anywhere in this schema yet — this migration is what adds
-- them, named for what Razorpay actually calls the concept: a Plan, not a
-- "price").
--
-- PART 1 adds provider_plan_id_monthly/provider_plan_id_yearly to plans —
-- nullable text, no format constraint (Razorpay plan ids are opaque
-- strings like "plan_00000000000001"; no need to invent a stricter check
-- than Razorpay itself enforces).
--
-- PART 2 adds provider/provider_customer_id/provider_subscription_id to
-- subscriptions. These are the exact three fields the Stage 6 audit's
-- Section 6 recommended, deliberately NOT reusing the existing
-- stripe_customer_id/stripe_subscription_id columns (0042) — those are
-- Stripe-named and were already flagged as misleading to repurpose.
-- provider is nullable and constrained to the one value this codebase
-- actually integrates ('razorpay'), matching the existing precedent of
-- plans.currency being hard-restricted to 'USD' (0045) rather than
-- inventing a multi-value list nothing uses yet.
--
-- PART 3 adds ONE new RPC: record_own_subscription_provider_mapping().
-- This is the ONLY way the three new subscriptions columns can be written
-- (no RLS policy is added for them — Stage 6A already established that
-- subscriptions has zero client-facing write policies, and this migration
-- does not reopen that). It follows the exact self-service pattern Stage
-- 6A established (cancel_own_subscription/downgrade_own_subscription_to_
-- free): SECURITY DEFINER, auth.uid()-scoped, no user_id parameter, so
-- there is no value a caller could supply to act on another row.
--
-- THE SECURITY-CRITICAL PROPERTY OF THIS MIGRATION: this RPC updates ONLY
-- provider/provider_subscription_id/provider_customer_id. It does not
-- touch plan_id, status, current_period_start/end, trial_start/end, or
-- cancel_at_period_end — the exact fields that actually grant paid access
-- (see useSubscription.ts's resolveHasActiveAccess()). Recording that a
-- Razorpay Subscription object now exists for this user is therefore
-- access-NEUTRAL by construction: it cannot move a user any closer to
-- entitled access on its own. That happens later (Stage 6C), only after
-- server-side payment verification, through a mutation this migration
-- deliberately does not build yet (see the header note on what's NOT here
-- below).
--
-- What this migration deliberately does NOT do:
--   - No Razorpay customer is created server-side. Per current Razorpay
--     documentation (Standard Checkout / Subscriptions integration guide),
--     subscription creation does not require a pre-created customer_id —
--     the customer is captured/associated during Checkout authorization
--     itself. provider_customer_id exists as a column for a later stage to
--     populate once that association is known (e.g. from a webhook
--     payload), not populated by this migration's RPC today.
--   - No payment/checkout verification RPC. That requires the
--     razorpay_payment_id/razorpay_signature pair Checkout returns, which
--     doesn't exist until a real checkout attempt happens — Stage 6C's
--     scope, not this one.
--   - No webhook-callable RPC. Same reasoning as 0046's equivalent note —
--     building it without a real, signature-verifying caller would be
--     speculative, unused code. subscription_events.provider_event_id
--     (0043) remains completely untouched and ready for that stage.
--   - No RLS policy changes anywhere. No status enum change. No changes to
--     plans.is_active's read policy, plan_entitlements, or feature_catalog.
--   - No destructive statement anywhere in this file; no data migration;
--     no seed data; no live/test Razorpay credentials anywhere in this file.

-- =====================================================================
-- PART 1 — plans: per-interval Razorpay plan id mapping
-- =====================================================================

alter table public.plans
  add column if not exists provider_plan_id_monthly text,
  add column if not exists provider_plan_id_yearly text;

comment on column public.plans.provider_plan_id_monthly is
  'Razorpay Plan id (e.g. "plan_...") for this HerHealth plan billed '
  'monthly. Null until an admin/ops configures it out-of-band (Stage 6B '
  'does not add an admin UI for this — see the Stage 6B report). A plan '
  'with monthly_price set but this left null is not eligible for monthly '
  'checkout (see razorpay-checkout Edge Function''s resolvePlanEligibility).';

comment on column public.plans.provider_plan_id_yearly is
  'Same as provider_plan_id_monthly, for yearly billing. Razorpay Plans '
  'are period-fixed (one Plan object cannot represent both monthly and '
  'yearly pricing), which is why this is two columns, not one.';

-- =====================================================================
-- PART 2 — subscriptions: provider identifiers
-- =====================================================================

alter table public.subscriptions
  add column if not exists provider text,
  add column if not exists provider_customer_id text,
  add column if not exists provider_subscription_id text;

alter table public.subscriptions drop constraint if exists subscriptions_provider_check;
alter table public.subscriptions add constraint subscriptions_provider_check
  check (provider is null or provider = 'razorpay');

comment on column public.subscriptions.provider is
  'Which payment provider this row''s provider_customer_id/'
  'provider_subscription_id belong to. Null until a checkout attempt has '
  'been made. Restricted to ''razorpay'' — the only provider this codebase '
  'integrates — matching plans.currency''s USD-only restriction (0045) '
  'rather than inventing an unused multi-provider list.';

comment on column public.subscriptions.provider_customer_id is
  'Razorpay customer id, once known. Deliberately NOT populated by '
  '0047''s record_own_subscription_provider_mapping() RPC today — see this '
  'migration''s header note on why no customer is created up front.';

comment on column public.subscriptions.provider_subscription_id is
  'Razorpay subscription id, set by record_own_subscription_provider_'
  'mapping() once the razorpay-checkout Edge Function creates the '
  'Razorpay Subscription object. Existence of this value means "a '
  'checkout was prepared" — it does NOT mean the user has paid access; '
  'see useSubscription.ts''s resolveHasActiveAccess(), which never reads '
  'this column.';

-- =====================================================================
-- PART 3 — trusted mutation RPC: record the provider mapping only
-- =====================================================================

create or replace function public.record_own_subscription_provider_mapping(
  p_provider text,
  p_provider_subscription_id text,
  p_provider_customer_id text default null
)
returns table (
  user_id uuid,
  provider text,
  provider_subscription_id text,
  provider_customer_id text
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
    provider_customer_id = coalesce(p_provider_customer_id, s.provider_customer_id)
  where s.user_id = auth.uid()
  returning s.user_id, s.provider, s.provider_subscription_id, s.provider_customer_id;

  if not found then
    raise exception 'subscription not found for the current user' using errcode = 'P0002';
  end if;

  insert into public.subscription_events (user_id, event_type, payload)
  values (
    auth.uid(),
    'provider_subscription_created',
    jsonb_build_object('provider', p_provider, 'provider_subscription_id', p_provider_subscription_id)
  );
end;
$$;

revoke all on function public.record_own_subscription_provider_mapping(text, text, text) from public;
revoke execute on function public.record_own_subscription_provider_mapping(text, text, text) from anon;
grant execute on function public.record_own_subscription_provider_mapping(text, text, text) to authenticated;

comment on function public.record_own_subscription_provider_mapping(text, text, text) is
  'Self-service for the CALLING user only (auth.uid(), no user_id '
  'parameter). Writes ONLY provider/provider_subscription_id/'
  'provider_customer_id — never plan_id, status, or any period/trial/'
  'cancellation field, so recording that a Razorpay Subscription object '
  'was created can never itself grant paid access (Stage 6A''s invariant '
  'holds). Intended caller: the razorpay-checkout Edge Function, using '
  'the requesting user''s own JWT (no service-role key). Records a '
  'subscription_events row. EXECUTE revoked from anon, granted to '
  'authenticated only.';
