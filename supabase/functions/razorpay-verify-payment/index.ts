// SIRILA Razorpay Payment Verification — Stage 6C (corrected)
//
// Receives the razorpay_payment_id/razorpay_signature pair the browser got
// from Razorpay Checkout after a successful authorization, and turns that
// into trusted subscription activation. THIS function is the real trust
// boundary — a prior version delegated signature re-verification to a
// SQL RPC (pgcrypto), which a focused security review found to be a
// critical flaw (the RPC had to be `authenticated`-grantable to remain
// self-service, so a caller invoking it directly could supply their own
// "secret" alongside a self-computed signature and trivially pass). See
// 0049_razorpay_verification_correction.sql's header for the full
// writeup. Verification now happens entirely here, using the Razorpay
// key secret that only this Edge Function's environment holds.
//
// This function:
//   1. authenticates the caller (same user-scoped-client pattern as every
//      other Edge Function in this codebase — no service-role key)
//   2. validates the request shape
//   3. reads the CALLER's OWN provider_subscription_id from the database
//      (never a client-supplied one — this is the ownership guarantee:
//      User A cannot submit User B's subscription id, because this value
//      is never read from the request body at all)
//   4. fetches the LIVE Razorpay Subscription (GET, using that same
//      database-sourced id) to determine what the verified authorization
//      actually establishes (Step 9: authorization != active recurring
//      subscription — see razorpayClient.ts's fetchRazorpaySubscription
//      doc comment)
//   5. maps ONLY Razorpay 'active'/'authenticated' to a HerHealth status;
//      rejects everything else rather than guessing
//   6. computes HMAC-SHA256(razorpay_payment_id + "|" + <db-sourced
//      subscription id>, RAZORPAY_KEY_SECRET) and compares it to the
//      client-supplied razorpaySignature using a timing-safe comparison
//      (razorpayClient.ts's verifyRazorpaySignature — Web Crypto +
//      node:crypto's timingSafeEqual, not `===`)
//   7. only on a valid signature does it call
//      verify_and_activate_own_subscription() (0049) — that RPC no longer
//      accepts a secret or signature at all; by the time it's called,
//      verification has already happened
//
// CRITICAL: this function's own success/failure has NO effect on
// subscriptions unless the RPC call inside it succeeds, AND that RPC call
// is only ever reached after verifyRazorpaySignature() returns true.
// There is no direct `.from('subscriptions').update(...)` anywhere in
// this file.
//
// Deployment (not done by this migration/commit — requires the Supabase
// CLI, which this assistant does not have access to in this environment):
//   supabase functions deploy razorpay-verify-payment
// Reuses the same RAZORPAY_KEY_ID/RAZORPAY_KEY_SECRET secrets Stage 6B's
// razorpay-checkout function already requires — no new secret is needed.

import { createClient } from 'jsr:@supabase/supabase-js@2'
import { RAZORPAY_KEY_ID_ENV, RAZORPAY_KEY_SECRET_ENV } from '../razorpay-checkout/provider/config.ts'
import {
  fetchRazorpaySubscription,
  mapRazorpaySubscriptionStatus,
  RazorpayProviderError,
  verifyRazorpaySignature,
} from '../razorpay-checkout/provider/razorpayClient.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')

interface VerifyRequest {
  razorpayPaymentId?: string
  razorpaySignature?: string
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function unixToIso(seconds: number | null): string | undefined {
  return typeof seconds === 'number' ? new Date(seconds * 1000).toISOString() : undefined
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'method not allowed' }, 405)
  }

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return jsonResponse({ error: 'server misconfigured' }, 500)
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return jsonResponse({ error: 'authentication required' }, 401)
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  })

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return jsonResponse({ error: 'authentication required' }, 401)
  }

  let body: VerifyRequest
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ error: 'invalid request body' }, 400)
  }

  if (!body.razorpayPaymentId || typeof body.razorpayPaymentId !== 'string') {
    return jsonResponse({ error: 'razorpayPaymentId is required' }, 400)
  }
  if (!body.razorpaySignature || typeof body.razorpaySignature !== 'string') {
    return jsonResponse({ error: 'razorpaySignature is required' }, 400)
  }

  // Read-only lookup of the CALLER's own row (RLS: "Users can read own
  // subscription", unchanged since 0042) — this is where ownership is
  // actually established. The client's request body never contains a
  // subscription id at all, so there is no value for User A to submit
  // that could ever resolve to User B's subscription — this SELECT is
  // scoped to auth.uid() and can only ever return the caller's own row.
  const { data: subscriptionRow, error: subscriptionError } = await supabase
    .from('subscriptions')
    .select('provider_subscription_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (subscriptionError) {
    return jsonResponse({ error: 'unable to verify payment' }, 500)
  }
  if (!subscriptionRow?.provider_subscription_id) {
    return jsonResponse({ error: 'no pending checkout to verify' }, 400)
  }

  const keyId = Deno.env.get(RAZORPAY_KEY_ID_ENV)
  const keySecret = Deno.env.get(RAZORPAY_KEY_SECRET_ENV)
  if (!keyId || !keySecret) {
    return jsonResponse({ error: 'server misconfigured' }, 500)
  }

  try {
    // THE trust boundary: HMAC-SHA256 computed here, using the DB-sourced
    // provider_subscription_id (never body.razorpaySubscriptionId — this
    // function does not even accept that field from the client) and the
    // real secret this Edge Function's environment holds. Compared with
    // a timing-safe function, not `===`. Nothing past this point runs
    // unless this returns true.
    const isValidSignature = await verifyRazorpaySignature(
      `${body.razorpayPaymentId}|${subscriptionRow.provider_subscription_id}`,
      keySecret,
      body.razorpaySignature,
    )

    if (!isValidSignature) {
      // Generic rejection — never reveals whether the payment id,
      // subscription mapping, or signature itself was the problem.
      return jsonResponse({ error: 'payment could not be verified' }, 400)
    }

    const liveSubscription = await fetchRazorpaySubscription(subscriptionRow.provider_subscription_id, { keyId, keySecret })

    const mappedStatus = mapRazorpaySubscriptionStatus(liveSubscription.status)
    if (!mappedStatus) {
      // A real Razorpay state exists, but it's not one this function
      // treats as sufficient for paid access (Step 9) — reject without
      // ever attempting the trusted mutation.
      return jsonResponse({ error: 'payment is not yet in a state that grants access' }, 409)
    }

    // The signature is already proven valid above — this call is the
    // Stage 6A-pattern trusted mutation, now accepting no secret/
    // signature of its own (0049).
    const { data, error: rpcError } = await supabase.rpc('verify_and_activate_own_subscription', {
      p_provider_payment_id: body.razorpayPaymentId,
      p_status: mappedStatus,
      p_current_period_start: unixToIso(liveSubscription.currentStart) ?? null,
      p_current_period_end: unixToIso(liveSubscription.currentEnd) ?? null,
    })

    if (rpcError) {
      // Covers no-pending-checkout and any other rejection the RPC
      // raises — never echoed raw to the client.
      return jsonResponse({ error: 'payment could not be verified' }, 400)
    }

    const activated = Array.isArray(data) ? data[0] : data
    return jsonResponse({ status: activated?.status ?? mappedStatus }, 200)
  } catch (err) {
    if (err instanceof RazorpayProviderError) {
      const status = err.category === 'auth_failed' || err.category === 'provider_unavailable' ? 503 : 502
      return jsonResponse({ error: 'unable to verify payment right now' }, status)
    }
    return jsonResponse({ error: 'unable to verify payment right now' }, 500)
  }
})
