import { supabase } from '@/lib/supabaseClient'
import type { BillingInterval, SubscriptionStatus } from '@/features/subscription/types'
import type { AdminSubscriptionRow, AdminSubscriptionsPageResult, AdminSubscriptionsQuery } from '@/features/admin/subscriptions/types'

interface AdminListSubscriptionsRow {
  user_id: string
  full_name: string | null
  email: string | null
  plan_slug: string
  plan_name: string
  status: string
  billing_interval: string | null
  provider: string | null
  provider_subscription_id: string | null
  current_period_start: string | null
  current_period_end: string | null
  cancel_at_period_end: boolean
  cancelled_at: string | null
  updated_at: string
  total_count: number
}

function mapRow(row: AdminListSubscriptionsRow): AdminSubscriptionRow {
  return {
    userId: row.user_id,
    fullName: row.full_name,
    email: row.email,
    planSlug: row.plan_slug,
    planName: row.plan_name,
    status: row.status as SubscriptionStatus,
    billingInterval: row.billing_interval as BillingInterval | null,
    provider: row.provider as 'razorpay' | null,
    providerSubscriptionId: row.provider_subscription_id,
    currentPeriodStart: row.current_period_start,
    currentPeriodEnd: row.current_period_end,
    cancelAtPeriodEnd: row.cancel_at_period_end,
    cancelledAt: row.cancelled_at,
    updatedAt: row.updated_at,
  }
}

/**
 * Calls the admin-gated, READ-ONLY public.admin_list_subscriptions() RPC
 * (0052_admin_subscription_visibility.sql). Server-side search/filter/
 * sort/pagination — never fetches the full subscriptions table into the
 * browser. There is no corresponding write function in this file, and
 * none is planned for this stage — the only existing subscription
 * mutation path (admin_set_user_subscription, 0046) is deliberately not
 * called anywhere in this module.
 */
export async function listAdminSubscriptions(query: AdminSubscriptionsQuery): Promise<AdminSubscriptionsPageResult> {
  const { data, error } = await supabase.rpc('admin_list_subscriptions', {
    p_search: query.search.trim() || null,
    p_status: query.status,
    p_provider: query.provider,
    p_sort: query.sort,
    p_page: query.page,
    p_page_size: query.pageSize,
  })
  if (error) throw error

  const rows = (data ?? []) as AdminListSubscriptionsRow[]
  return {
    rows: rows.map(mapRow),
    totalCount: rows[0]?.total_count ?? 0,
  }
}
