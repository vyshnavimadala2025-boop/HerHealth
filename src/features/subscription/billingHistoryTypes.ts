/**
 * Stage 6E-4 (P0) — the shape returned by list_own_subscription_events
 * (0053_billing_history_visibility.sql), mapped to camelCase. Deliberately
 * a separate, minimal type from Subscription (types.ts): a billing-history
 * row is a point-in-time event, not current state, and this RPC returns
 * only what it can state as fact (see 0053's own header comment) —
 * no amount, no currency, no per-event plan/status snapshot.
 */
export interface BillingHistoryEvent {
  eventType: string
  occurredAt: string
  /** Only set for a 'payment_verified' row — the real Razorpay payment id the user's own browser already received during checkout. Null for every other event type. */
  providerPaymentId: string | null
}

export interface BillingHistoryPageResult {
  rows: BillingHistoryEvent[]
  totalCount: number
}
