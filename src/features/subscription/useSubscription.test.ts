import { describe, expect, it } from 'vitest'
import { resolveHasActiveAccess, resolveHasFeature, resolveHasPendingCheckout } from '@/features/subscription/useSubscription'
import type { PlanRecord } from '@/features/subscription/plansService'
import type { Subscription } from '@/features/subscription/types'
import { FEATURE_INTERACTION_INTELLIGENCE } from '@/features/subscription/entitlements'

/**
 * Pure-function tests only — resolveHasActiveAccess/resolveHasFeature are
 * exported specifically so this policy can be verified without rendering
 * (no jsdom pragma needed; nothing here touches React, useAuth, or
 * Supabase). useSubscription() itself (the hook) stays covered indirectly
 * through RequireEntitlement.test.tsx's mocked-boundary tests plus this
 * file's direct coverage of the decision logic those mocks stand in for.
 */

const HOUR_MS = 60 * 60 * 1000

function futureIso(hoursFromNow: number): string {
  return new Date(Date.now() + hoursFromNow * HOUR_MS).toISOString()
}

function pastIso(hoursAgo: number): string {
  return new Date(Date.now() - hoursAgo * HOUR_MS).toISOString()
}

function subscription(overrides: Partial<Subscription>): Subscription {
  return {
    userId: 'user-1',
    planId: 'premium',
    status: 'active',
    billingInterval: 'monthly',
    currentPeriodEnd: futureIso(24),
    cancelAtPeriodEnd: false,
    trialEnd: null,
    pendingPlanId: null,
    pendingBillingInterval: null,
    ...overrides,
  }
}

describe('resolveHasActiveAccess', () => {
  it('free plan: always true, regardless of subscription row', () => {
    expect(resolveHasActiveAccess(null, 'free')).toBe(true)
    expect(resolveHasActiveAccess(subscription({ status: 'expired' }), 'free')).toBe(true)
  })

  it('no subscription row on a non-free plan: false', () => {
    expect(resolveHasActiveAccess(null, 'premium')).toBe(false)
  })

  describe('active', () => {
    it('true when current_period_end is in the future', () => {
      expect(resolveHasActiveAccess(subscription({ status: 'active', currentPeriodEnd: futureIso(1) }), 'premium')).toBe(
        true,
      )
    })

    it('true when current_period_end is null (no expiry set, e.g. an admin comp)', () => {
      expect(resolveHasActiveAccess(subscription({ status: 'active', currentPeriodEnd: null }), 'premium')).toBe(true)
    })

    it('false when current_period_end has already passed (status never transitioned)', () => {
      expect(resolveHasActiveAccess(subscription({ status: 'active', currentPeriodEnd: pastIso(1) }), 'premium')).toBe(
        false,
      )
    })
  })

  describe('trial', () => {
    it('true when trial_end is in the future', () => {
      expect(
        resolveHasActiveAccess(subscription({ status: 'trial', trialEnd: futureIso(1), currentPeriodEnd: null }), 'premium'),
      ).toBe(true)
    })

    it('false when trial_end has already passed', () => {
      expect(
        resolveHasActiveAccess(subscription({ status: 'trial', trialEnd: pastIso(1), currentPeriodEnd: null }), 'premium'),
      ).toBe(false)
    })

    it('falls back to current_period_end when trial_end is absent', () => {
      expect(
        resolveHasActiveAccess(subscription({ status: 'trial', trialEnd: null, currentPeriodEnd: pastIso(1) }), 'premium'),
      ).toBe(false)
    })
  })

  describe('cancelled', () => {
    it('true while cancel_at_period_end is true and current_period_end is still in the future', () => {
      expect(
        resolveHasActiveAccess(
          subscription({ status: 'cancelled', cancelAtPeriodEnd: true, currentPeriodEnd: futureIso(2) }),
          'premium',
        ),
      ).toBe(true)
    })

    it('false once current_period_end has passed, even with cancel_at_period_end true', () => {
      expect(
        resolveHasActiveAccess(
          subscription({ status: 'cancelled', cancelAtPeriodEnd: true, currentPeriodEnd: pastIso(2) }),
          'premium',
        ),
      ).toBe(false)
    })

    it('false for an immediate cancellation (cancel_at_period_end false), regardless of current_period_end', () => {
      expect(
        resolveHasActiveAccess(
          subscription({ status: 'cancelled', cancelAtPeriodEnd: false, currentPeriodEnd: futureIso(2) }),
          'premium',
        ),
      ).toBe(false)
    })
  })

  it('past_due: always false (no grace-period field exists to check against)', () => {
    expect(resolveHasActiveAccess(subscription({ status: 'past_due', currentPeriodEnd: futureIso(10) }), 'premium')).toBe(
      false,
    )
  })

  it('expired: always false', () => {
    expect(resolveHasActiveAccess(subscription({ status: 'expired', currentPeriodEnd: futureIso(10) }), 'premium')).toBe(
      false,
    )
  })
})

describe('resolveHasFeature — mandatory security regression coverage', () => {
  const PLAN_WITH_FEATURE: Pick<PlanRecord, 'features'> = {
    features: [{ key: FEATURE_INTERACTION_INTELLIGENCE, label: 'Interaction Intelligence' }],
  }

  it('REGRESSION: an entitlement that exists on an expired subscription must NOT grant access', () => {
    const expired = subscription({ status: 'expired' })
    expect(resolveHasFeature(expired, 'premium', PLAN_WITH_FEATURE, FEATURE_INTERACTION_INTELLIGENCE)).toBe(false)
  })

  it('REGRESSION: an entitlement that exists on an immediately-cancelled subscription must NOT grant access', () => {
    const cancelled = subscription({ status: 'cancelled', cancelAtPeriodEnd: false })
    expect(resolveHasFeature(cancelled, 'premium', PLAN_WITH_FEATURE, FEATURE_INTERACTION_INTELLIGENCE)).toBe(false)
  })

  it('REGRESSION: an entitlement that exists on a lapsed cancel-at-period-end subscription must NOT grant access', () => {
    const lapsed = subscription({ status: 'cancelled', cancelAtPeriodEnd: true, currentPeriodEnd: pastIso(1) })
    expect(resolveHasFeature(lapsed, 'premium', PLAN_WITH_FEATURE, FEATURE_INTERACTION_INTELLIGENCE)).toBe(false)
  })

  it('a genuinely active subscription with the entitlement DOES grant access', () => {
    const active = subscription({ status: 'active', currentPeriodEnd: futureIso(24) })
    expect(resolveHasFeature(active, 'premium', PLAN_WITH_FEATURE, FEATURE_INTERACTION_INTELLIGENCE)).toBe(true)
  })

  it('an active subscription without the entitlement still does not grant access', () => {
    const active = subscription({ status: 'active', currentPeriodEnd: futureIso(24) })
    expect(resolveHasFeature(active, 'premium', { features: [] }, FEATURE_INTERACTION_INTELLIGENCE)).toBe(false)
  })

  it('an undefined plan (e.g. still loading) never grants access even with an active subscription', () => {
    const active = subscription({ status: 'active', currentPeriodEnd: futureIso(24) })
    expect(resolveHasFeature(active, 'premium', undefined, FEATURE_INTERACTION_INTELLIGENCE)).toBe(false)
  })

  it('STAGE 6C REGRESSION, extended by STAGE 6E-3: a Razorpay checkout having been PREPARED (but never verified) grants no access — prepareRazorpayCheckout only ever records provider_subscription_id/pending_plan_id; resolveHasActiveAccess/resolveHasFeature never reference pendingPlanId at all (see resolveHasPendingCheckout below, which is deliberately a separate, unconsulted signal); the row itself is still status=free/planId=free until verify_and_activate_own_subscription (0048) succeeds, so the free plan\'s own (feature-less) entitlements are all this resolver can see', () => {
    const unverifiedCheckoutInProgress = subscription({
      status: 'free',
      planId: 'free',
      currentPeriodEnd: null,
      pendingPlanId: 'plan-premium-uuid',
      pendingBillingInterval: 'monthly',
    })
    const FREE_PLAN_FEATURES: Pick<PlanRecord, 'features'> = { features: [] }
    expect(
      resolveHasFeature(unverifiedCheckoutInProgress, 'free', FREE_PLAN_FEATURES, FEATURE_INTERACTION_INTELLIGENCE),
    ).toBe(false)
  })

  it('STAGE 6C REGRESSION: a forged/invalid signature never reaches this resolver at all — verify_and_activate_own_subscription (0048) rejects before any subscriptions row changes, so the row (and therefore hasFeature) stays exactly as it was pre-checkout', () => {
    const rejectedVerification = subscription({ status: 'free', planId: 'free', currentPeriodEnd: null })
    const FREE_PLAN_FEATURES: Pick<PlanRecord, 'features'> = { features: [] }
    expect(
      resolveHasFeature(rejectedVerification, 'free', FREE_PLAN_FEATURES, FEATURE_INTERACTION_INTELLIGENCE),
    ).toBe(false)
  })
})

describe('resolveHasPendingCheckout', () => {
  it('false when there is no subscription row', () => {
    expect(resolveHasPendingCheckout(null)).toBe(false)
  })

  it('false when pendingPlanId is null (the common case — no checkout in flight)', () => {
    expect(resolveHasPendingCheckout(subscription({ pendingPlanId: null }))).toBe(false)
  })

  it('true when pendingPlanId is set, regardless of the row\'s own status/planId', () => {
    expect(
      resolveHasPendingCheckout(subscription({ status: 'free', planId: 'free', pendingPlanId: 'plan-premium-uuid' })),
    ).toBe(true)
  })

  it('SECURITY: a pending checkout never implies active access — the two resolvers are independent', () => {
    const pendingButUnverified = subscription({
      status: 'free',
      planId: 'free',
      currentPeriodEnd: null,
      pendingPlanId: 'plan-premium-uuid',
      pendingBillingInterval: 'monthly',
    })
    expect(resolveHasPendingCheckout(pendingButUnverified)).toBe(true)
    expect(resolveHasActiveAccess(pendingButUnverified, 'free')).toBe(true) // free plan's own baseline access, not premium
    expect(resolveHasActiveAccess(pendingButUnverified, 'premium')).toBe(false)
  })
})
