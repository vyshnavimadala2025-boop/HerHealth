import { supabase } from '@/lib/supabaseClient'
import type { BillingInterval, PlanId } from '@/features/subscription/types'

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
    throw new Error('We could not start checkout. Please try again.')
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
    throw new Error('We could not verify your payment. Please contact support if the amount was charged.')
  }

  return data
}
