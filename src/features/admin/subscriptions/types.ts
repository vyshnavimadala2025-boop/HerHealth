import type { BillingInterval, SubscriptionStatus } from '@/features/subscription/types'

export type SubscriptionStatusFilter = 'all' | SubscriptionStatus
export type SubscriptionProviderFilter = 'all' | 'razorpay' | 'none'
export type SubscriptionsSort = 'newest' | 'oldest' | 'period_end_asc' | 'period_end_desc'

/**
 * Stage 6E-1 — READ-ONLY admin view of a subscription row. Deliberately a
 * separate type from the end-user Subscription (subscription/types.ts),
 * not a reuse of it: this carries fields (user identity, provider
 * identifiers, plan name) an ordinary user's own subscription read never
 * needs, and omits nothing an admin should see — but reuses
 * SubscriptionStatus/BillingInterval rather than re-declaring those two
 * unions, since they're the same authoritative values either way.
 */
export interface AdminSubscriptionRow {
  userId: string
  fullName: string | null
  email: string | null
  planSlug: string
  planName: string
  status: SubscriptionStatus
  billingInterval: BillingInterval | null
  provider: 'razorpay' | null
  providerSubscriptionId: string | null
  currentPeriodStart: string | null
  currentPeriodEnd: string | null
  cancelAtPeriodEnd: boolean
  cancelledAt: string | null
  updatedAt: string
}

export interface AdminSubscriptionsPageResult {
  rows: AdminSubscriptionRow[]
  totalCount: number
}

export interface AdminSubscriptionsQuery {
  search: string
  status: SubscriptionStatusFilter
  provider: SubscriptionProviderFilter
  sort: SubscriptionsSort
  page: number
  pageSize: number
}

/** Formats an ISO date/timestamp for admin display; '—' for null. Matches admin/users/types.ts's formatAdminDate exactly. */
export function formatAdminDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
