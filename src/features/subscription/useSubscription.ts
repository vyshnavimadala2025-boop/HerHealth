import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/features/auth/useAuth'
import { getSubscription } from '@/features/subscription/subscriptionService'
import { usePlans } from '@/features/subscription/usePlans'
import type { FeatureId } from '@/features/subscription/entitlements'
import type { PlanRecord } from '@/features/subscription/plansService'
import type { PlanId, Subscription } from '@/features/subscription/types'

type LoadStatus = 'loading' | 'ready' | 'error'

/** A null timestamp reads as "no expiry set" (e.g. an admin comp) — valid indefinitely, not invalid. */
function isTimestampStillValid(timestamp: string | null): boolean {
  if (!timestamp) return true
  return new Date(timestamp).getTime() > Date.now()
}

/**
 * Stage 6A — the single authoritative "does this subscription currently
 * grant paid access" check. Extracted as a pure, exported function (rather
 * than inlined in the hook) so it's directly unit-testable without
 * rendering — see useSubscription.test.ts. This is the read-side
 * counterpart to 0046_subscription_security_boundary.sql's write-side fix:
 * that migration stops a client from writing an invalid access state;
 * this stops a stale/invalid access state (however it got written — an
 * elapsed current_period_end that nothing has actively transitioned yet
 * included) from being read as "entitled".
 *
 * Policy, keyed off subscriptions.status (subscriptions_status_check,
 * 0042 — the only statuses that exist: free, trial, active, past_due,
 * cancelled, expired):
 *
 *   free      — always true. Not a paid state; nothing to gate.
 *   active    — true iff current_period_end is null (no expiry set) or
 *               still in the future.
 *   trial     — true iff trial_end is null or still in the future. Falls
 *               back to current_period_end only when trial_end itself is
 *               absent — trial_end (0043) is the more precise field once
 *               it's set.
 *   cancelled — true ONLY while cancel_at_period_end is true AND
 *               current_period_end is still in the future: access
 *               continues exactly through the period already paid for,
 *               never beyond it. A cancellation recorded with
 *               cancel_at_period_end = false (immediate cancellation) is
 *               always false — the schema does not have a separate
 *               "cancelled immediately" status; cancel_at_period_end is
 *               what distinguishes the two under the shared 'cancelled'
 *               status.
 *   past_due  — always false. There is no grace-period field anywhere in
 *               this schema (no "retry until" timestamp) to grant a grace
 *               period FROM, so there is nothing authoritative to check —
 *               failing closed is the conservative, security-correct
 *               default until a real grace-period policy and field exist.
 *   expired   — always false.
 */
export function resolveHasActiveAccess(subscription: Subscription | null, planId: PlanId): boolean {
  if (planId === 'free') return true
  if (!subscription) return false

  switch (subscription.status) {
    case 'active':
      return isTimestampStillValid(subscription.currentPeriodEnd)
    case 'trial':
      return isTimestampStillValid(subscription.trialEnd ?? subscription.currentPeriodEnd)
    case 'cancelled':
      return subscription.cancelAtPeriodEnd && isTimestampStillValid(subscription.currentPeriodEnd)
    case 'past_due':
    case 'expired':
    case 'free':
    default:
      return false
  }
}

/**
 * Stage 6E-3 — "is there a Razorpay checkout that was started but never
 * resolved" (see Subscription.pendingPlanId's doc comment for exactly what
 * this can and cannot tell you). Deliberately separate from, and never
 * consulted by, resolveHasActiveAccess/resolveHasFeature — a pending
 * checkout must never grant, hint at, or short-circuit toward access.
 */
export function resolveHasPendingCheckout(subscription: Subscription | null): boolean {
  return subscription?.pendingPlanId != null
}

/**
 * hasFeature's actual decision, pulled out alongside resolveHasActiveAccess
 * so both halves of the required flow (subscription access currently
 * valid? -> plan entitlement exists?) are independently unit-testable —
 * see useSubscription.test.ts's mandatory regression tests: an entitlement
 * that exists on a lapsed subscription must resolve to false, and one on a
 * genuinely active subscription must resolve to true.
 */
export function resolveHasFeature(
  subscription: Subscription | null,
  planId: PlanId,
  plan: Pick<PlanRecord, 'features'> | undefined,
  feature: FeatureId,
): boolean {
  return resolveHasActiveAccess(subscription, planId) && (plan?.features.some((f) => f.key === feature) ?? false)
}

/**
 * The single place components should read subscription state from,
 * rather than importing subscriptionService directly. A missing row
 * (see getSubscription's doc comment) is treated as the free plan here,
 * once, instead of every caller having to remember that fallback.
 *
 * `plan` resolution (Stage 3, Decision 2): no second hardcoded plan
 * lookup lives here — `usePlans()` (the same hook SubscriptionPage.tsx
 * uses for its full pricing grid) is composed internally, and `plan` is
 * simply the entry whose `slug` matches `planId`. This does mean a
 * component that calls both `usePlans()` directly (for a full catalog)
 * and `useSubscription()` (which calls `usePlans()` again internally)
 * triggers two independent fetches of the small plans table — there is no
 * cross-hook cache in this codebase to dedupe them (see usePlans.ts's own
 * comment), and adding one was explicitly out of scope for this stage.
 * The data is tiny (2 plans, 12 entitlement rows today) and RLS-cheap, so
 * this is an accepted, documented cost rather than a silently-ignored one.
 *
 * `status` here still reflects the SUBSCRIPTION fetch specifically (not
 * the plans fetch) — existing consumers (SubscriptionPage.tsx,
 * SubscriptionDashboardTile.tsx) already gate their own loading UI on this
 * exact field, and changing its meaning would be an unannounced behavior
 * change. `plan` is simply `undefined` until the (independently-tracked)
 * plans fetch resolves and a match is found — nothing today reads `.plan`
 * at all (verified before this change), so this can't regress any visible
 * loading state.
 */
export function useSubscription() {
  const { user } = useAuth()
  const [subscription, setSubscription] = useState<Subscription | null>(null)
  const [status, setStatus] = useState<LoadStatus>('loading')
  const { plans } = usePlans()

  const load = useCallback(async () => {
    if (!user) return undefined
    setStatus('loading')
    try {
      const result = await getSubscription(user.id)
      setSubscription(result)
      setStatus('ready')
      // Stage 6E-5 — returning the freshly-fetched row (not just triggering
      // the state update) lets a caller read post-refresh state immediately
      // within the same async flow, without waiting for a re-render. Existing
      // callers that only trigger a refresh and don't use the return value
      // (e.g. the error-state "Try again" button) are unaffected.
      return result
    } catch {
      setStatus('error')
      return undefined
    }
  }, [user])

  useEffect(() => {
    load()
  }, [load])

  const planId = subscription?.planId ?? 'free'
  const plan = plans.find((p) => p.slug === planId)
  const hasActiveAccess = resolveHasActiveAccess(subscription, planId)
  const hasPendingCheckout = resolveHasPendingCheckout(subscription)

  return {
    subscription,
    status,
    planId,
    plan,
    hasActiveAccess,
    hasPendingCheckout,
    // Gated on hasActiveAccess as of Stage 6A — a plan's entitlement list
    // is no longer sufficient on its own. An expired/cancelled/past-due
    // subscription still has plan_id pointing at its (former) plan, since
    // nothing in this codebase reverts plan_id automatically; without this
    // check, hasFeature would keep granting access to a lapsed
    // subscription indefinitely. See resolveHasActiveAccess()/
    // resolveHasFeature() above.
    hasFeature: (feature: FeatureId) => resolveHasFeature(subscription, planId, plan, feature),
    // Same gating rationale as hasFeature — a limit value from a lapsed
    // plan is not meaningful access, so it's withheld the same way.
    // Keyed by FeatureId, not an arbitrary limits-map string — see
    // plansService.ts's PlanRecord.limits doc comment. No existing caller
    // depended on the old string-keyed signature (verified before this
    // change), so this is a safe, deliberate signature change.
    getLimit: (feature: FeatureId) => (hasActiveAccess ? plan?.limits[feature] : undefined),
    refresh: load,
  }
}
