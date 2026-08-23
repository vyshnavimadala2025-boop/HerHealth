import { FunctionsFetchError, FunctionsRelayError } from '@supabase/supabase-js'

/**
 * Stage 6E-5 (P0) — PRESENTATIONAL ONLY. Nothing in this file reads or
 * writes subscription state, calls any RPC or Edge Function, or decides
 * entitlement. Its only job is to turn an already-safe, already-curated
 * checkout/verification failure (see razorpay-checkout/index.ts's and
 * razorpay-verify-payment/index.ts's own "never echoes raw provider error
 * text" guarantee, re-confirmed during Stage 6E-5's discovery) into a
 * clearer, differentiated user-facing message — replacing
 * SubscriptionPage's previous single generic catch-all.
 *
 * 'verification_pending' here means the SERVER-CONFIRMED "authorization
 * verified, but Razorpay's live status isn't yet one that grants access"
 * case (razorpay-verify-payment's 409) — NOT the same thing as
 * SubscriptionPage's isVerifyingPayment flag (Stage 6E-3), which is the
 * separate, purely client-side "the synchronous verify call is still in
 * flight" moment. Both are real, but this module only classifies the
 * former, which is what a caught error can actually represent.
 */
export type CheckoutFailureCategory =
  | 'user_cancelled'
  | 'already_active'
  | 'checkout_initialization_failed'
  | 'payment_failed'
  | 'verification_pending'
  | 'verification_failed'
  | 'provider_unavailable'
  | 'server_error'
  | 'network_error'
  | 'unknown_error'

/**
 * Thrown by razorpayCheckoutService.ts and SubscriptionPage.tsx's Checkout
 * handlers with an explicit category attached, so classifyCheckoutFailure()
 * never has to guess a category from a bare Error's message string.
 * `detail`, when present, is ALWAYS text an upstream source already
 * designed for end-user display — currently only Razorpay Checkout.js's
 * own `error.description` on a payment_failed event (Razorpay's documented
 * human-readable field, distinct from its internal error code/reason/
 * metadata, which are never read here). It is never a raw Edge Function
 * response body, stack trace, or credential — those are deliberately
 * discarded at the point they're caught (see razorpayCheckoutService.ts).
 */
export class RazorpayCheckoutError extends Error {
  readonly category: CheckoutFailureCategory
  readonly detail?: string

  constructor(category: CheckoutFailureCategory, detail?: string) {
    super(detail ?? category)
    this.name = 'RazorpayCheckoutError'
    this.category = category
    this.detail = detail
  }
}

export interface CheckoutFailureMessage {
  category: CheckoutFailureCategory
  title: string
  /** null means: show no toast at all — mirrors SubscriptionPage's existing, correct, silent handling of a cancelled Checkout. */
  message: string | null
  retrySafe: boolean
  retryAdvice: string | null
}

interface ClassifyCheckoutFailureInput {
  error: unknown
  /**
   * Whether useSubscription()'s hasActiveAccess/isCurrentPlan already shows
   * this plan as active — SERVER-AUTHORITATIVE (comes from the existing
   * subscription read, never inferred client-side), passed in by the
   * caller rather than looked up here so this module stays a pure
   * function. When true, it overrides any error category: a stale/racing
   * failure (e.g. the webhook already activated the row while the
   * synchronous verify call was erroring out) must never be shown as a
   * scary payment-failure message.
   */
  isAlreadyActive: boolean
}

const MESSAGES: Record<CheckoutFailureCategory, Omit<CheckoutFailureMessage, 'category'>> = {
  user_cancelled: {
    title: 'Checkout cancelled',
    message: null,
    retrySafe: true,
    retryAdvice: null,
  },
  already_active: {
    title: "You're already on this plan",
    message: 'Looks like this is already active on your account — no payment needed.',
    retrySafe: false,
    retryAdvice: null,
  },
  checkout_initialization_failed: {
    title: "Couldn't start checkout",
    message: "We couldn't start checkout for this plan right now.",
    retrySafe: true,
    retryAdvice: 'Please try again in a moment.',
  },
  payment_failed: {
    title: 'Payment not completed',
    message: 'Your payment wasn’t completed.',
    retrySafe: true,
    retryAdvice: 'Check your payment details and try again, or use a different payment method.',
  },
  verification_pending: {
    title: 'Still processing',
    message: 'Your payment is still being processed by Razorpay.',
    retrySafe: false,
    retryAdvice: 'This can take a few minutes — check back shortly.',
  },
  verification_failed: {
    title: "We couldn't verify that payment",
    message: 'If you were charged, this will be resolved automatically.',
    retrySafe: true,
    retryAdvice: 'Please contact support if the issue continues.',
  },
  provider_unavailable: {
    title: 'Temporarily unavailable',
    message: 'Razorpay is temporarily unavailable right now.',
    retrySafe: true,
    retryAdvice: 'Please try again in a moment.',
  },
  server_error: {
    title: 'Something went wrong',
    message: 'Something went wrong on our end.',
    retrySafe: true,
    retryAdvice: 'Please try again shortly. Contact support if the issue continues.',
  },
  network_error: {
    title: 'Connection problem',
    message: "We couldn't reach SIRILA.",
    retrySafe: true,
    retryAdvice: 'Check your connection and try again.',
  },
  unknown_error: {
    title: 'Something went wrong',
    message: 'Something went wrong. Please try again.',
    retrySafe: true,
    retryAdvice: 'Please contact support if the issue continues.',
  },
}

/**
 * Defensive fallback only — every throw site in the checkout flow now
 * raises a RazorpayCheckoutError with an explicit category (see
 * razorpayCheckoutService.ts, SubscriptionPage.tsx), so this branch should
 * not normally be reached from that flow. Kept so this module stays
 * independently correct if ever called with an error it didn't originate.
 */
function categorize(error: unknown): CheckoutFailureCategory {
  if (error instanceof RazorpayCheckoutError) return error.category
  if (error instanceof FunctionsFetchError || error instanceof FunctionsRelayError) return 'network_error'
  return 'unknown_error'
}

export function classifyCheckoutFailure({ error, isAlreadyActive }: ClassifyCheckoutFailureInput): CheckoutFailureMessage {
  if (isAlreadyActive) {
    return { category: 'already_active', ...MESSAGES.already_active }
  }

  const category = categorize(error)
  const base = MESSAGES[category]

  // The one category allowed to include upstream detail — Razorpay's own,
  // already-designed-for-display description text. Every other category
  // uses only the fixed, generic copy above, deliberately never
  // interpolating anything from the caught error (see this file's header
  // comment, and razorpay-verify-payment/index.ts's own "generic rejection"
  // rationale for verification_failed specifically).
  if (category === 'payment_failed' && error instanceof RazorpayCheckoutError && error.detail) {
    return {
      category,
      ...base,
      message: `Your payment wasn’t completed: ${error.detail}`,
    }
  }

  return { category, ...base }
}
