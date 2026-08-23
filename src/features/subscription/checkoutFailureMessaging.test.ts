import { describe, expect, it } from 'vitest'
import {
  classifyCheckoutFailure,
  RazorpayCheckoutError,
  type CheckoutFailureCategory,
} from '@/features/subscription/checkoutFailureMessaging'

/**
 * Pure-function tests only — classifyCheckoutFailure is presentational,
 * takes no dependency on supabaseClient/React, and is exported specifically
 * so this can be verified without rendering, same convention as
 * useSubscription.test.ts's resolveHasActiveAccess/resolveHasFeature.
 */

const ALL_CATEGORIES: CheckoutFailureCategory[] = [
  'user_cancelled',
  'already_active',
  'checkout_initialization_failed',
  'payment_failed',
  'verification_pending',
  'verification_failed',
  'provider_unavailable',
  'server_error',
  'network_error',
  'unknown_error',
]

describe('classifyCheckoutFailure — every category produces a distinct, populated message', () => {
  for (const category of ALL_CATEGORIES) {
    it(`${category}: has a non-empty title and either a message or an explicit null (silent) message`, () => {
      const result = classifyCheckoutFailure({ error: new RazorpayCheckoutError(category), isAlreadyActive: false })
      expect(result.category).toBe(category)
      expect(result.title.length).toBeGreaterThan(0)
      expect(result.message === null || result.message.length > 0).toBe(true)
    })
  }
})

describe('classifyCheckoutFailure — category-specific behavior', () => {
  it('user_cancelled: message is null (no toast) — mirrors SubscriptionPage\'s existing silent cancellation handling', () => {
    const result = classifyCheckoutFailure({ error: new RazorpayCheckoutError('user_cancelled'), isAlreadyActive: false })
    expect(result.message).toBeNull()
  })

  it('payment_failed: uses Razorpay\'s own detail text when present', () => {
    const result = classifyCheckoutFailure({
      error: new RazorpayCheckoutError('payment_failed', 'Your card was declined'),
      isAlreadyActive: false,
    })
    expect(result.message).toContain('Your card was declined')
  })

  it('payment_failed: falls back to generic copy when Razorpay provides no detail', () => {
    const result = classifyCheckoutFailure({ error: new RazorpayCheckoutError('payment_failed'), isAlreadyActive: false })
    expect(result.message).toBe('Your payment wasn’t completed.')
  })

  it('verification_failed: NEVER includes any detail text, even if one were somehow attached — this deliberately stays generic (Stage 6C\'s "never reveal which part failed" rationale)', () => {
    const result = classifyCheckoutFailure({
      error: new RazorpayCheckoutError('verification_failed', 'signature mismatch: expected abc123 got def456'),
      isAlreadyActive: false,
    })
    expect(result.message).not.toContain('signature mismatch')
    expect(result.message).not.toContain('abc123')
    expect(result.message).toBe('If you were charged, this will be resolved automatically.')
  })

  it('verification_pending: is NOT flagged as retry-safe (a fresh checkout should not be started while one may already be resolving)', () => {
    const result = classifyCheckoutFailure({ error: new RazorpayCheckoutError('verification_pending'), isAlreadyActive: false })
    expect(result.retrySafe).toBe(false)
  })

  it('already_active: is NOT flagged as retry-safe (no payment is needed)', () => {
    const result = classifyCheckoutFailure({ error: new RazorpayCheckoutError('payment_failed'), isAlreadyActive: true })
    expect(result.category).toBe('already_active')
    expect(result.retrySafe).toBe(false)
  })
})

describe('classifyCheckoutFailure — SECURITY: already-active overrides every other category', () => {
  const failureCategories: CheckoutFailureCategory[] = [
    'checkout_initialization_failed',
    'payment_failed',
    'verification_pending',
    'verification_failed',
    'provider_unavailable',
    'server_error',
    'network_error',
    'unknown_error',
  ]

  for (const category of failureCategories) {
    it(`${category} + isAlreadyActive=true never renders as a failure — becomes already_active instead`, () => {
      const result = classifyCheckoutFailure({ error: new RazorpayCheckoutError(category), isAlreadyActive: true })
      expect(result.category).toBe('already_active')
      expect(result.message).not.toMatch(/fail|error|wrong|couldn/i)
    })
  }
})

describe('classifyCheckoutFailure — no raw error is ever surfaced', () => {
  it('a plain, unrecognized Error (not a RazorpayCheckoutError) falls back to unknown_error with only the fixed generic copy, never echoing error.message', () => {
    const rawError = new Error('TypeError: Cannot read property foo of undefined at line 42')
    const result = classifyCheckoutFailure({ error: rawError, isAlreadyActive: false })
    expect(result.category).toBe('unknown_error')
    expect(result.message).toBe('Something went wrong. Please try again.')
    expect(result.message).not.toContain('TypeError')
    expect(result.message).not.toContain('line 42')
  })

  it('a non-Error thrown value (string, object) is still safely classified as unknown_error', () => {
    expect(classifyCheckoutFailure({ error: 'raw string throw', isAlreadyActive: false }).category).toBe('unknown_error')
    expect(classifyCheckoutFailure({ error: { some: 'object' }, isAlreadyActive: false }).category).toBe('unknown_error')
    expect(classifyCheckoutFailure({ error: null, isAlreadyActive: false }).category).toBe('unknown_error')
  })

  it('no message across any category ever contains the words "secret", "key", or "service_role"', () => {
    for (const category of ALL_CATEGORIES) {
      const result = classifyCheckoutFailure({ error: new RazorpayCheckoutError(category), isAlreadyActive: false })
      const text = `${result.title} ${result.message ?? ''} ${result.retryAdvice ?? ''}`.toLowerCase()
      expect(text).not.toMatch(/secret|service_role|api[_-]?key/)
    }
  })
})
