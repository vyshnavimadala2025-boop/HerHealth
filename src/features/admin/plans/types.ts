export interface AdminPlan {
  id: string
  name: string
  slug: string
  description: string | null
  monthlyPrice: number | null
  yearlyPrice: number | null
  currency: string
  trialDays: number | null
  displayOrder: number
  isActive: boolean
  /** Count of ENABLED plan_entitlements rows for this plan — see admin_list_plans(). */
  entitlementCount: number
  createdAt: string
  updatedAt: string
}

/**
 * Fields the admin create/edit form collects — mirrors
 * admin_create_plan()/admin_update_plan()'s RPC parameters exactly
 * (0045_admin_plan_management.sql). Deliberately has no `billingInterval`
 * field: monthlyPrice/yearlyPrice already model both intervals
 * simultaneously (see that migration's header comment for the full
 * reasoning) — a plan is not "monthly" or "yearly", it may offer either
 * or both.
 */
export interface AdminPlanInput {
  name: string
  slug: string
  description: string | null
  monthlyPrice: number | null
  yearlyPrice: number | null
  currency: string
  trialDays: number | null
  displayOrder: number
}

/** A row from public.feature_catalog — read directly by the client (no RPC needed, see adminPlansService.ts). */
export interface AdminFeature {
  id: string
  key: string
  name: string
  description: string | null
  category: string | null
  isActive: boolean
}

export interface AdminPlanEntitlement {
  id: string
  planId: string
  featureId: string
  enabled: boolean
  limitValue: number | null
  updatedAt: string
}
