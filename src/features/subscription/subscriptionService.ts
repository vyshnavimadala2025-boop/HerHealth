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
  plans: { slug: string }[]
}

const SUBSCRIPTION_COLUMNS =
  'user_id, status, billing_interval, current_period_end, cancel_at_period_end, plans(slug)'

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

/** now + 1 calendar month/year, matching whichever interval was chosen. */
function computePeriodEnd(interval: BillingInterval): string {
  const end = new Date()
  if (interval === 'monthly') end.setMonth(end.getMonth() + 1)
  else end.setFullYear(end.getFullYear() + 1)
  return end.toISOString()
}

/**
 * Resolves the app-level plan slug to its database uuid. Writing a
 * subscription's plan_id now requires the real plans.id (uuid), and
 * Supabase-js's query builder has no way to embed that lookup as a
 * subquery inside an .update() payload — so this is a genuinely necessary
 * extra round trip, not an accidental one. plans is a 2-row, publicly
 * SELECT-able table (authenticated-only, see 0043's RLS policy), so this
 * is a cheap, indexed-by-unique-slug lookup, not a scan.
 */
async function resolvePlanUuid(planId: PlanId): Promise<string> {
  const { data, error } = await supabase.from('plans').select('id').eq('slug', planId).single()
  if (error || !data) throw new Error('We could not update your plan. Please try again.')
  return data.id
}

/**
 * Self-service plan activation — see the migration's scope note: there is
 * no real payment processor in this codebase yet, so this directly writes
 * the requested plan/status rather than initiating a checkout. It is the
 * exact function a future "on successful Stripe checkout" handler would
 * replace or wrap.
 */
export async function activatePlan(
  userId: string,
  planId: PlanId,
  billingInterval: BillingInterval | null,
): Promise<Subscription> {
  const resolvedInterval = billingInterval ?? 'monthly'
  const planUuid = await resolvePlanUuid(planId)
  const { data, error } = await supabase
    .from('subscriptions')
    .update({
      plan_id: planUuid,
      status: planId === 'free' ? 'free' : 'active',
      billing_interval: planId === 'free' ? null : billingInterval,
      current_period_end: planId === 'free' ? null : computePeriodEnd(resolvedInterval),
      cancel_at_period_end: false,
    })
    .eq('user_id', userId)
    .select(SUBSCRIPTION_COLUMNS)
    .single()

  if (error) throw new Error('We could not update your plan. Please try again.')
  return mapRow(data)
}

/**
 * Marks the subscription to end at the current period's close rather than
 * downgrading immediately — the plan and its features stay active until
 * then, matching how real billing providers handle cancellation.
 */
export async function cancelSubscription(userId: string): Promise<Subscription> {
  const { data, error } = await supabase
    .from('subscriptions')
    .update({ cancel_at_period_end: true, status: 'cancelled' })
    .eq('user_id', userId)
    .select(SUBSCRIPTION_COLUMNS)
    .single()

  if (error) throw new Error('We could not cancel your subscription. Please try again.')
  return mapRow(data)
}
