import { describe, expect, it } from 'vitest'
import { describeBillingEvent, formatBillingDate } from '@/features/subscription/billingHistoryPresentation'

describe('describeBillingEvent', () => {
  it('translates every event_type this codebase actually writes into subscription_events', () => {
    expect(describeBillingEvent('provider_subscription_created')).toBe('Checkout started')
    expect(describeBillingEvent('payment_verified')).toBe('Payment verified')
    expect(describeBillingEvent('self_cancel')).toBe('Cancellation scheduled')
    expect(describeBillingEvent('self_downgrade_free')).toBe('Switched to the Free plan')
    expect(describeBillingEvent('admin_subscription_update')).toBe('Subscription updated by support')
    expect(describeBillingEvent('subscription.activated')).toBe('Subscription activated')
    expect(describeBillingEvent('subscription.charged')).toBe('Payment charged')
    expect(describeBillingEvent('subscription.halted')).toBe('Payment failed')
    expect(describeBillingEvent('subscription.cancelled')).toBe('Subscription cancelled')
  })

  it('falls back to a generic label for an unrecognized event_type rather than showing the raw string or throwing', () => {
    expect(describeBillingEvent('some_future_event_type')).toBe('Subscription activity')
  })
})

describe('formatBillingDate', () => {
  it('formats an ISO timestamp as day/short-month/year', () => {
    expect(formatBillingDate('2026-01-05T10:00:00Z')).toBe('5 Jan 2026')
  })
})
