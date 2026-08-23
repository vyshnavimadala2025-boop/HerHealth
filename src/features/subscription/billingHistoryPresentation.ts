/**
 * Stage 6E-4 (P0) — curated, plain-language labels for the raw event_type
 * strings list_own_subscription_events returns. Presentation-only, same
 * split as subscriptionPlans.ts's PLAN_PRESENTATION: the backend stores
 * the authoritative identifier, this file supplies copy with no database
 * column of its own. Never invents a status or outcome the event_type
 * doesn't already represent.
 */
const EVENT_LABELS: Record<string, string> = {
  provider_subscription_created: 'Checkout started',
  payment_verified: 'Payment verified',
  self_cancel: 'Cancellation scheduled',
  self_downgrade_free: 'Switched to the Free plan',
  admin_subscription_update: 'Subscription updated by support',
  'subscription.authenticated': 'Payment method authenticated',
  'subscription.activated': 'Subscription activated',
  'subscription.charged': 'Payment charged',
  'subscription.pending': 'Payment pending',
  'subscription.halted': 'Payment failed',
  'subscription.cancelled': 'Subscription cancelled',
  'subscription.completed': 'Subscription ended',
  'subscription.paused': 'Subscription paused',
  'subscription.resumed': 'Subscription resumed',
  'subscription.updated': 'Subscription updated',
}

/** Falls back to a generic label rather than showing a raw event_type string or throwing for a value this map hasn't been updated for yet. */
export function describeBillingEvent(eventType: string): string {
  return EVENT_LABELS[eventType] ?? 'Subscription activity'
}

/** Same day/month/year display convention as admin/subscriptions/types.ts's formatAdminDate — duplicated rather than imported cross-feature, since this is presentation copy, not shared subscription state logic. */
export function formatBillingDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
