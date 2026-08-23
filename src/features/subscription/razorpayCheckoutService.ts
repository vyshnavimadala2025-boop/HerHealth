import { FunctionsFetchError, FunctionsHttpError, FunctionsRelayError } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'
import { RazorpayCheckoutError, type CheckoutFailureCategory } from '@/features/subscription/checkoutFailureMessaging'
import type { BillingInterval, PlanId } from '@/features/subscription/types'

/**
 * Stage 6E-5 (P0) — the only place an Edge Function's raw error/HTTP status
 * is inspected. Reads ONLY the HTTP status code (never the response body's
 * `error` string, which stays deliberately unread and unsurfaced — see
 * checkoutFailureMessaging.ts's header comment) and maps it to the fixed
 * category set both Edge Functions' own status codes already correspond
 * to (see razorpay-checkout/index.ts's and razorpay-verify-payment/
 * index.ts's response branches). A network-level failure (the request
 * never reached an Edge Function at all) is distinguished from an HTTP
 * error response the Edge Function itself returned.
 */
function categorizeEdgeFunctionError(error: unknown, statusMap: Partial<Record<number, CheckoutFailureCategory>>): CheckoutFailureCategory {
  if (error instanceof FunctionsFetchError || error instanceof FunctionsRelayError) return 'network_error'
  if (error instanceof FunctionsHttpError) {
    const status = error.context?.status
    if (typeof status === 'number' && statusMap[status]) return statusMap[status]
  }
  return 'unknown_error'
}

const CHECKOUT_STATUS_MAP: Partial<Record<number, CheckoutFailureCategory>> = {
  400: 'checkout_initialization_failed',
  401: 'checkout_initialization_failed',
  404: 'checkout_initialization_failed',
  429: 'provider_unavailable',
  500: 'server_error',
  502: 'provider_unavailable',
  503: 'provider_unavailable',
}

const VERIFY_STATUS_MAP: Partial<Record<number, CheckoutFailureCategory>> = {
  400: 'verification_failed',
  401: 'verification_failed',
  409: 'verification_pending',
  500: 'server_error',
  502: 'provider_unavailable',
  503: 'provider_unavailable',
}

/**
 * Stage 6B — thin frontend caller for the razorpay-checkout Edge Function
 * (supabase/functions/razorpay-checkout/index.ts). This is "checkout
 * preparation" only (Step 15/17 of the Stage 6B spec): it requests a
 * server-created Razorpay Subscription and receives back the minimum safe
 * payload needed to eventually open Razorpay Checkout.
 *
 * Deliberately NOT wired into any UI in this stage, and does not load or
 * invoke the Razorpay Checkout.js widget — actually opening Checkout is
 * where the razorpay_payment_id/razorpay_signature pair Stage 6C verifies
 * comes from, so that step is kept together with verification in the next
 * stage rather than half-built here. This function only proves the
 * request/response contract with the Edge Function works.
 *
 * supabase.functions.invoke() automatically attaches the current session's
 * Authorization header — the same trust boundary every other Edge Function
 * call in this codebase would use (there is no service-role key anywhere
 * in this frontend).
 */
export interface RazorpayCheckoutPreparation {
  subscriptionId: string
  keyId: string
}

export async function prepareRazorpayCheckout(
  planId: Exclude<PlanId, 'free'>,
  billingInterval: BillingInterval,
): Promise<RazorpayCheckoutPreparation> {
  const { data, error } = await supabase.functions.invoke<RazorpayCheckoutPreparation>('razorpay-checkout', {
    body: { planSlug: planId, billingInterval },
  })

  if (error || !data) {
    throw new RazorpayCheckoutError(categorizeEdgeFunctionError(error, CHECKOUT_STATUS_MAP))
  }

  return data
}

/**
 * Stage 6C — thin frontend caller for the razorpay-verify-payment Edge
 * Function. Sends only what Razorpay Checkout's success callback actually
 * returned (payment id + signature) — never a status, plan, or amount;
 * the server independently re-verifies the signature and decides
 * everything else (see that function's own doc comment). This call's
 * resolved promise is a signal to re-fetch subscription state (refresh()),
 * never itself treated as proof of paid access.
 */
export interface RazorpayVerificationResult {
  status: string
}

export async function verifyRazorpayPayment(
  razorpayPaymentId: string,
  razorpaySignature: string,
): Promise<RazorpayVerificationResult> {
  const { data, error } = await supabase.functions.invoke<RazorpayVerificationResult>('razorpay-verify-payment', {
    body: { razorpayPaymentId, razorpaySignature },
  })

  if (error || !data) {
    throw new RazorpayCheckoutError(categorizeEdgeFunctionError(error, VERIFY_STATUS_MAP))
  }

  return data
}
