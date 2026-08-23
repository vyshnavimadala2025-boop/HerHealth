import { supabase } from '@/lib/supabaseClient'
import type { BillingHistoryEvent, BillingHistoryPageResult } from '@/features/subscription/billingHistoryTypes'

interface ListOwnSubscriptionEventsRow {
  event_type: string
  occurred_at: string
  provider_payment_id: string | null
  total_count: number
}

function mapRow(row: ListOwnSubscriptionEventsRow): BillingHistoryEvent {
  return {
    eventType: row.event_type,
    occurredAt: row.occurred_at,
    providerPaymentId: row.provider_payment_id,
  }
}

/**
 * Calls the self-service, READ-ONLY public.list_own_subscription_events()
 * RPC (0053_billing_history_visibility.sql) — scoped server-side to
 * auth.uid(), no user id is ever sent from this file. There is no
 * corresponding write function here, and none is planned: this module
 * never calls admin_set_user_subscription or any other subscription
 * mutation RPC.
 */
export async function listBillingHistory(page: number, pageSize: number): Promise<BillingHistoryPageResult> {
  const { data, error } = await supabase.rpc('list_own_subscription_events', {
    p_page: page,
    p_page_size: pageSize,
  })
  if (error) throw error

  const rows = (data ?? []) as ListOwnSubscriptionEventsRow[]
  return {
    rows: rows.map(mapRow),
    totalCount: rows[0]?.total_count ?? 0,
  }
}
