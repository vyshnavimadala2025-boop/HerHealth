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
