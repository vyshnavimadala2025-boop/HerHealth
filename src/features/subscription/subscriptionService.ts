import { supabase } from '@/lib/supabaseClient'
import type { BillingInterval, PlanId, Subscription, SubscriptionStatus } from '@/features/subscription/types'

/**
 * subscriptions.plan_id is a uuid FK to plans(id) as of Stage 2
 * (0044_subscriptions_plan_uuid_conversion.sql) — the app-level PlanId type
 * deliberately stays 'free' | 'premium' (Option B, decided before that
 * migration was written), so every read resolves the plan's slug via the
 * embedded `plans(slug)` relation instead of reading a raw plan_id column
 * directly. `plans` types as an array here because this project's Supabase
 * client has no generated Database schema (createClient() is called with
 * no type generic — confirmed nowhere else in this repo either), so
 * supabase-js's select-string parser can't know plan_id is actually a
 * to-one relationship and infers the generic embed shape. It is a real
 * to-one relationship at the database level (one plan per subscription) —
 * mapRow() below reads plans[0], never treats it as a real one-to-many.
 */
interface SubscriptionRow {
  user_id: string
  status: string
  billing_interval: string | null
  current_period_end: string | null
  cancel_at_period_end: boolean
  trial_end: string | null
  pending_plan_id: string | null
  pending_billing_interval: string | null
  plans: { slug: string }[]
}

const SUBSCRIPTION_COLUMNS =
  'user_id, status, billing_interval, current_period_end, cancel_at_period_end, trial_end, pending_plan_id, pending_billing_interval, plans(slug)'

function mapRow(row: SubscriptionRow): Subscription {
  return {
    userId: row.user_id,
    // The FK (subscriptions.plan_id -> plans.id, NOT NULL as of Stage 2)
    // guarantees every row has a real, resolvable plan — row.plans[0]
    // should never actually be missing in practice. The fallback below
    // guards only against the embed/query itself going wrong, not against
    // real data, matching the same defensive-fallback philosophy
    // useSubscription.ts already applies one level up (an unrecognized
    // planId there falls back to the free plan rather than crashing the
    // page).
    planId: (row.plans[0]?.slug ?? 'free') as PlanId,
    status: row.status as SubscriptionStatus,
    billingInterval: row.billing_interval as BillingInterval | null,
    currentPeriodEnd: row.current_period_end,
    cancelAtPeriodEnd: row.cancel_at_period_end,
    trialEnd: row.trial_end,
    pendingPlanId: row.pending_plan_id,
    pendingBillingInterval: row.pending_billing_interval as BillingInterval | null,
  }
}

/**
 * Every authenticated user has a subscriptions row from the moment their
 * account is created (see 0042_subscriptions.sql's auto-provisioning
 * trigger), so `null` here means the row hasn't been created yet — e.g. a
 * brand new signup racing this read — not "no subscription exists."
 * Callers should treat `null` the same as the free plan.
 */
export async function getSubscription(userId: string): Promise<Subscription | null> {
  const { data, error } = await supabase
    .from('subscriptions')
    .select(SUBSCRIPTION_COLUMNS)
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw new Error('Unable to load your subscription. Please try again.')
  return data ? mapRow(data) : null
}

/**
 * Stage 6A: subscriptions has no client-facing INSERT/UPDATE/DELETE policy
 * any more (0046_subscription_security_boundary.sql) — a direct
 * `.from('subscriptions').update(...)` call from this file would now be
 * rejected by RLS. Every mutation goes through a SECURITY DEFINER RPC
 * instead; this function re-reads the row afterward rather than trusting
 * the RPC's own return shape, so it can keep reusing mapRow()/
 * SUBSCRIPTION_COLUMNS unchanged.
 */
async function getSubscriptionOrThrow(userId: string): Promise<Subscription> {
  const subscription = await getSubscription(userId)
  if (!subscription) throw new Error('We could not load your updated subscription. Please try again.')
  return subscription
}

/**
 * Self-service plan change. Free is the only self-service target — moving
 * to Premium requires a verified payment, which does not exist in this
 * codebase yet (Razorpay integration is a later stage), so that path is
 * rejected here rather than silently doing nothing or writing state that
 * was never paid for.
 */
export async function activatePlan(userId: string, planId: PlanId): Promise<Subscription> {
  if (planId !== 'free') {
    throw new Error('Upgrading to Premium requires checkout, which is not available yet.')
  }
  const { error } = await supabase.rpc('downgrade_own_subscription_to_free')
  if (error) throw new Error('We could not update your plan. Please try again.')
  return getSubscriptionOrThrow(userId)
}

/**
 * Marks the subscription to end at the current period's close rather than
 * downgrading immediately — the plan and its features stay active until
 * then, matching how real billing providers handle cancellation.
 */
export async function cancelSubscription(userId: string): Promise<Subscription> {
  const { error } = await supabase.rpc('cancel_own_subscription')
  if (error) throw new Error('We could not cancel your subscription. Please try again.')
  return getSubscriptionOrThrow(userId)
}
