import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/features/auth/useAuth'
import { getPlans } from '@/features/subscription/plansService'
import { mergePlanPresentation, type SubscriptionPlan } from '@/features/subscription/subscriptionPlans'

type LoadStatus = 'loading' | 'ready' | 'error'

/**
 * The single place components should read the plan catalog from, replacing
 * the old static `SUBSCRIPTION_PLANS` import. Same loading/error/refresh
 * shape as every other data hook in this codebase (useDashboardData,
 * useGoalsData, useSubscription, ...) — plain useState/useEffect, no
 * caching library (none exists in this project).
 *
 * Gated on `user` like every other hook here, even though plan data isn't
 * user-specific: public.plans' RLS policy is `to authenticated`, not
 * `to anon`, so an authenticated session is required for the read to
 * succeed at all, not just a UX nicety.
 */
export function usePlans() {
  const { user } = useAuth()
  const [plans, setPlans] = useState<SubscriptionPlan[]>([])
  const [status, setStatus] = useState<LoadStatus>('loading')

  const load = useCallback(async () => {
    if (!user) return
    setStatus('loading')
    try {
      const records = await getPlans()
      setPlans(records.map(mergePlanPresentation))
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [user])

  useEffect(() => {
    load()
  }, [load])

  return { plans, status, refresh: load }
}
