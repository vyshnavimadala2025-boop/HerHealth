import { useCallback, useEffect, useState } from 'react'
import {
  createAdminPlan,
  listAdminPlans,
  setAdminPlanActive,
  updateAdminPlan,
} from '@/features/admin/plans/adminPlansService'
import type { AdminPlan, AdminPlanInput } from '@/features/admin/plans/types'

export type AdminPlansStatus = 'loading' | 'ready' | 'error'

/**
 * Admin plans list + mutations, following this codebase's standard
 * loading/ready/error hook shape (useAdminFeedback, useDashboardData, ...).
 * Not paginated/filtered — matches admin_list_plans() itself, which isn't
 * paginated either (see 0045's own reasoning: plan catalogs stay small).
 *
 * Mutations update local state directly from the RPC's own return value
 * rather than re-fetching the whole list afterward — the RPCs already
 * return the authoritative post-mutation row (admin_create_plan/
 * admin_update_plan/admin_set_plan_active all use RETURNING), so a second
 * round trip to re-list everything would be redundant. `refresh` remains
 * available for a manual full reload (e.g. the error-state retry button).
 */
export function useAdminPlans() {
  const [status, setStatus] = useState<AdminPlansStatus>('loading')
  const [plans, setPlans] = useState<AdminPlan[]>([])

  const load = useCallback(() => {
    setStatus('loading')
    listAdminPlans()
      .then((result) => {
        setPlans(result)
        setStatus('ready')
      })
      .catch(() => {
        setPlans([])
        setStatus('error')
      })
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const sortByDisplayOrder = (list: AdminPlan[]) => [...list].sort((a, b) => a.displayOrder - b.displayOrder)

  const create = useCallback(async (input: AdminPlanInput) => {
    const created = await createAdminPlan(input)
    const createdPlan: AdminPlan = { ...created, entitlementCount: 0 }
    setPlans((current) => sortByDisplayOrder([...current, createdPlan]))
    return createdPlan
  }, [])

  const update = useCallback(async (planId: string, input: AdminPlanInput) => {
    const updated = await updateAdminPlan(planId, input)
    setPlans((current) => sortByDisplayOrder(current.map((plan) => (plan.id === planId ? { ...plan, ...updated } : plan))))
    return updated
  }, [])

  const setActive = useCallback(async (planId: string, isActive: boolean) => {
    const result = await setAdminPlanActive(planId, isActive)
    setPlans((current) => current.map((plan) => (plan.id === planId ? { ...plan, ...result } : plan)))
    return result
  }, [])

  return { status, plans, create, update, setActive, refresh: load }
}
