import { useSubscription } from '@/features/subscription/useSubscription'

type LoadStatus = 'loading' | 'ready' | 'error'

/**
 * Dedicated entitlement-check hook, separate from useSubscription() even
 * though that hook already exposes an equivalent hasFeature/getLimit pair
 * (Stage 3, Decision 2) — kept as its own focused surface per the Stage 3
 * plan, since a future consumer that only cares "can this account use
 * feature X" shouldn't need to reach into subscription/status/plan
 * internals it doesn't otherwise use.
 *
 * Deliberately NOT wired into any UI in this stage (no RequireEntitlement,
 * no gating) — installed so a later stage has a real, DB-backed
 * implementation to adopt, per the explicit "do not add entitlement
 * gates" boundary for Stage 3.
 *
 * Composes useSubscription() (itself composing usePlans() internally) —
 * see useSubscription.ts's own comment for the accepted duplicate-fetch
 * tradeoff this implies if a component also calls usePlans()/
 * useSubscription() directly alongside this hook.
 */
export function useEntitlements() {
  const { status, hasFeature, getLimit, refresh } = useSubscription()

  return {
    status: status as LoadStatus,
    hasFeature,
    getLimit,
    refresh,
  }
}
