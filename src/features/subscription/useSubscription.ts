import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/features/auth/useAuth'
import { getSubscription } from '@/features/subscription/subscriptionService'
import { usePlans } from '@/features/subscription/usePlans'
import type { FeatureId } from '@/features/subscription/entitlements'
import type { Subscription } from '@/features/subscription/types'

type LoadStatus = 'loading' | 'ready' | 'error'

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
    if (!user) return
    setStatus('loading')
    try {
      const result = await getSubscription(user.id)
      setSubscription(result)
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [user])

  useEffect(() => {
    load()
  }, [load])

  const planId = subscription?.planId ?? 'free'
  const plan = plans.find((p) => p.slug === planId)

  const hasActiveAccess =
    planId === 'free' ? true : subscription?.status === 'active' || subscription?.status === 'trial'

  return {
    subscription,
    status,
    planId,
    plan,
    hasActiveAccess,
    hasFeature: (feature: FeatureId) => plan?.features.some((f) => f.key === feature) ?? false,
    // Keyed by FeatureId now, not an arbitrary limits-map string — see
    // plansService.ts's PlanRecord.limits doc comment. No existing caller
    // depended on the old string-keyed signature (verified before this
    // change), so this is a safe, deliberate signature change.
    getLimit: (feature: FeatureId) => plan?.limits[feature],
    refresh: load,
  }
}
