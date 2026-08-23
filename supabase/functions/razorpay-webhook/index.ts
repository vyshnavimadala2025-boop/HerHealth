// SIRILA Razorpay Webhook — Stage 6D: subscription lifecycle synchronization
//
// This is a PROVIDER-to-server endpoint, not a browser API (Step 20).
// Razorpay calls this directly; there is no user session, no
// Authorization header carrying a user JWT, and this function must not
// require one. Trust comes entirely from the raw-body HMAC signature
// check below, using RAZORPAY_WEBHOOK_SECRET — a secret DISTINCT from
// RAZORPAY_KEY_SECRET (Stage 6B/6C), kept conceptually and literally
// separate per Step 5.
//
// SECURITY REMEDIATION (Stage 6D final review, CRITICAL finding): the
// trusted lifecycle RPC this function calls used to be reachable via the
// public anon key, which let any authenticated user who had once held a
// real premium plan_id self-renew indefinitely by calling it directly.
// See 0051_razorpay_webhook_trusted_execution.sql's header for the full
// writeup. That RPC now grants EXECUTE only to `service_role` — this
// function is its one and only intended caller, and does so through a
// SEPARATE, narrowly-scoped client (razorpaySupabase, constructed below)
// used for NOTHING except that one RPC call, built only after signature
// verification has already succeeded. There is no general-purpose
// privileged client anywhere in this file.
//
// NON-NEGOTIABLE ORDERING (Step 6): the raw request body is read via
// req.text() and the signature is verified against those exact raw bytes
// BEFORE any JSON.parse happens. Reconstructing the body
// (JSON.parse -> JSON.stringify) before verifying would risk a
// byte-for-byte mismatch against what Razorpay actually signed (key
// ordering, whitespace, number formatting are not guaranteed to survive a
// parse/reserialize round trip) — this function never does that.
//
// WHAT ACTUALLY DECIDES THE MUTATION: not the webhook event's own
// embedded payload data. After signature verification, this function
// always fetches Razorpay's LIVE subscription state (the same
// fetchRazorpaySubscription used by Stage 6C) and derives the lifecycle
// action from THAT, not from whatever the specific event claims — see
// webhookEvents.ts's mapRazorpayLiveStatusToLifecycleAction doc comment
// for why this makes event delivery order irrelevant to correctness
// (Steps 12 & 18).
//
// IDEMPOTENCY: current Razorpay webhook payloads have no dedicated event
// id (verified against current documentation this session) — the
// idempotency key passed to apply_verified_razorpay_subscription_event()
// (0050) is a SHA-256 hex digest of the raw body itself, reusing
// subscription_events.provider_event_id's existing unique constraint
// (0043) as the actual duplicate-delivery gate.
//
// AUTHORIZATION MODEL: this function reads NO Authorization header at
// all — there is no user JWT and no anon-key client used for the trusted
// mutation. The one RPC it calls (0051) is granted EXECUTE only to
// `service_role`, so the client that calls it must authenticate as
// service_role — SUPABASE_SERVICE_ROLE_KEY, read below, used exclusively
// for that one call. This key is a standard secret Supabase auto-injects
// into every Edge Function's runtime environment (no `supabase secrets
// set` needed for it, unlike the Razorpay-specific secrets below) and is
// never returned in any response, never logged, never stored in any
// database row, never present in any frontend-reachable variable.
//
// Deployment (not done by this migration/commit — requires the Supabase
// CLI, which this assistant does not have access to in this environment):
//   supabase functions deploy razorpay-webhook --no-verify-jwt
// The --no-verify-jwt flag is required — Supabase Edge Functions reject
// requests with no Authorization header by default, which would block
// every real Razorpay delivery. This is standard for provider webhook
// endpoints (the same flag Stripe/Razorpay integration guides for
// Supabase document) and is safe here specifically because this
// function's real authentication is the signature check below, not a
// Supabase-level JWT check.
//   supabase secrets set RAZORPAY_WEBHOOK_SECRET=...
// (Test Mode webhook secret only — configured from the Razorpay Dashboard
// when adding a webhook, separate from RAZORPAY_KEY_ID/RAZORPAY_KEY_SECRET.)

import { createClient } from 'jsr:@supabase/supabase-js@2'
import { RAZORPAY_KEY_ID_ENV, RAZORPAY_KEY_SECRET_ENV } from '../razorpay-checkout/provider/config.ts'
import { fetchRazorpaySubscription, RazorpayProviderError, verifyRazorpaySignature } from '../razorpay-checkout/provider/razorpayClient.ts'
import {
  computeWebhookIdempotencyKey,
  mapRazorpayEventToLifecycleAction,
  mapRazorpayLiveStatusToLifecycleAction,
  parseRazorpayWebhookPayload,
} from './provider/webhookEvents.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
const RAZORPAY_WEBHOOK_SECRET_ENV = 'RAZORPAY_WEBHOOK_SECRET'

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

  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return jsonResponse({ error: 'server misconfigured' }, 500)
  }

  const webhookSecret = Deno.env.get(RAZORPAY_WEBHOOK_SECRET_ENV)
  if (!webhookSecret) {
    return jsonResponse({ error: 'server misconfigured' }, 500)
  }

  const signatureHeader = req.headers.get('X-Razorpay-Signature')
  if (!signatureHeader) {
    return jsonResponse({ error: 'missing signature' }, 400)
  }

  // THE raw bytes, read BEFORE any parsing — see this file's header.
  const rawBody = await req.text()

  const isValidSignature = await verifyRazorpaySignature(rawBody, webhookSecret, signatureHeader)
  if (!isValidSignature) {
    return jsonResponse({ error: 'invalid signature' }, 400)
  }

  // JSON.parse only happens now, after the raw bytes have already been
  // verified against the signature.
  const payload = parseRazorpayWebhookPayload(rawBody)
  if (!payload) {
    return jsonResponse({ error: 'malformed payload' }, 400)
  }

  const eventAction = mapRazorpayEventToLifecycleAction(payload.event)
  if (!eventAction) {
    // Not a subscription-lifecycle event this codebase acts on (e.g. a
    // payment/order/refund event, if those webhook categories are ever
    // also subscribed to on the Razorpay dashboard). Acknowledged, not an
    // error — nothing to do, no need for Razorpay to retry.
    return jsonResponse({ status: 'ignored' }, 200)
  }

  if (!payload.providerSubscriptionId) {
    return jsonResponse({ error: 'malformed payload' }, 400)
  }

  const keyId = Deno.env.get(RAZORPAY_KEY_ID_ENV)
  const keySecret = Deno.env.get(RAZORPAY_KEY_SECRET_ENV)
  if (!keyId || !keySecret) {
    return jsonResponse({ error: 'server misconfigured' }, 500)
  }

  try {
    const idempotencyKey = await computeWebhookIdempotencyKey(rawBody)

    // Live truth, not the event's own embedded snapshot (Steps 12 & 18) —
    // uses RAZORPAY_KEY_ID/RAZORPAY_KEY_SECRET (the API credentials, not
    // the webhook secret) to authenticate this GET, same as Stage 6C.
    const liveSubscription = await fetchRazorpaySubscription(payload.providerSubscriptionId, { keyId, keySecret })
    const lifecycleAction = mapRazorpayLiveStatusToLifecycleAction(liveSubscription.status)

    // The ONLY privileged client in this file, constructed as late as
    // possible — only once signature verification, payload validation,
    // and the live provider-state fetch have all already succeeded — and
    // used for NOTHING but this one RPC call. service_role bypasses RLS
    // by design; that is exactly why apply_verified_razorpay_subscription_
    // event() (0051) is the only function this client ever touches, never
    // a raw `.from(...)` table call. Discarded immediately after this
    // block; not stored in any module-level variable, so nothing else in
    // this file can accidentally reuse it as a general-purpose privileged
    // client.
    const razorpaySupabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

    const { error: rpcError } = await razorpaySupabase.rpc('apply_verified_razorpay_subscription_event', {
      p_provider_event_id: idempotencyKey,
      p_provider_subscription_id: payload.providerSubscriptionId,
      p_event_type: payload.event,
      p_lifecycle_action: lifecycleAction,
      p_provider_payment_id: payload.providerPaymentId,
      p_current_period_start: unixToIso(liveSubscription.currentStart) ?? null,
      p_current_period_end: unixToIso(liveSubscription.currentEnd) ?? null,
    })

    if (rpcError) {
      // Covers "unknown provider_subscription_id" (e.g. a race with Stage
      // 6C's own provider-mapping write, or a subscription this codebase
      // never created) and any other rejection. Non-2xx so Razorpay
      // retries with its own exponential backoff (up to 24h, per current
      // documentation) — appropriate here since an "unknown subscription"
      // race is exactly the kind of transient condition a retry can
      // resolve; never echoed raw to any external caller.
      return jsonResponse({ error: 'unable to process event' }, 404)
    }

    return jsonResponse({ status: 'processed' }, 200)
  } catch (err) {
    if (err instanceof RazorpayProviderError) {
      const status = err.category === 'auth_failed' || err.category === 'provider_unavailable' ? 503 : 502
      return jsonResponse({ error: 'unable to process event right now' }, status)
    }
    return jsonResponse({ error: 'unable to process event right now' }, 500)
  }
})
