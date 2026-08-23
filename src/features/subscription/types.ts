export const SUBSCRIPTION_STATUSES = [
  { value: 'free', label: 'Free' },
  { value: 'trial', label: 'Trial' },
  { value: 'active', label: 'Active' },
  { value: 'past_due', label: 'Past due' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'expired', label: 'Expired' },
] as const

export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number]['value']

export type PlanId = 'free' | 'premium'

export type BillingInterval = 'monthly' | 'yearly'

/**
 * `planId` (which plan the account is on) and `status` (its lifecycle
 * state) are deliberately separate fields, not one combined enum — a real
 * payment integration can have a `premium` plan with `status: 'past_due'`
 * during a grace period, which is a meaningfully different UI state than
 * `free`/`status: 'free'`.
 */
export interface Subscription {
  userId: string
  planId: PlanId
  status: SubscriptionStatus
  billingInterval: BillingInterval | null
  currentPeriodEnd: string | null
  cancelAtPeriodEnd: boolean
  /** Only meaningful while status is 'trial' — see useSubscription.ts's resolveHasActiveAccess(). */
  trialEnd: string | null
  /**
   * Stage 6E-3 — exposes the pending_plan_id/pending_billing_interval
   * columns (0048) that record_own_subscription_provider_mapping writes
   * when a Razorpay checkout is initiated, and that
   * verify_and_activate_own_subscription clears only on a SUCCESSFUL
   * verification. Non-null therefore means "a checkout was started and has
   * not yet been confirmed" — it does NOT distinguish "still verifying"
   * from "abandoned" or "failed" (this schema has no field to draw that
   * line), so callers must not treat it as proof of anything beyond that.
   * Deliberately never referenced by resolveHasActiveAccess/
   * resolveHasFeature — see useSubscription.ts.
   */
  pendingPlanId: string | null
  pendingBillingInterval: BillingInterval | null
}
