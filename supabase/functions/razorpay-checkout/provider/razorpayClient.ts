import { timingSafeEqual } from 'node:crypto'
import { RAZORPAY_API_BASE } from './config.ts'

/**
 * Stage 6B — Razorpay provider client. Same split as
 * visual-insight-process/provider/grokAdapter.ts: pure, network-free logic
 * (resolvePlanEligibility, parseRazorpaySubscriptionResponse,
 * mapRazorpayHttpStatus) alongside the one real fetch() call
 * (createRazorpaySubscription), all in this single file, all covered by
 * razorpayClient.test.ts against a mocked global fetch — no real Razorpay
 * account or key is used or required by any test.
 *
 * Stage 6C correction: signature verification (computeRazorpayHmacHex/
 * verifyRazorpaySignature below) lives HERE, in the Edge Function layer,
 * not in Postgres. The original design computed the HMAC inside a
 * SECURITY DEFINER RPC that accepted the Razorpay secret as a parameter —
 * a focused security review found this was a critical flaw: EXECUTE on
 * that RPC was necessarily granted to `authenticated` (it had to remain
 * self-service), which meant a caller invoking it DIRECTLY (bypassing
 * this Edge Function) could supply their OWN chosen "secret" alongside a
 * signature they computed themselves using that same chosen secret — the
 * comparison would trivially "pass" because the caller controlled both
 * sides of it. Moving verification here removes the secret from SQL
 * entirely; 0049_razorpay_verification_correction.sql drops the old RPC
 * and replaces it with one that no longer accepts any secret/signature
 * parameter at all — see that migration's header for the residual
 * architectural note this correction did not fully resolve.
 *
 * `node:crypto`'s timingSafeEqual is used (not a hand-rolled comparison,
 * not a jsr:@std/crypto import) specifically because it works identically
 * under both the Deno runtime (which has stable node: specifier support)
 * and this project's vitest/Node test environment — a jsr: import would
 * only resolve under Deno and would break every existing test that
 * imports this file.
 */

export type BillingInterval = 'monthly' | 'yearly'

export type ProviderErrorCategory =
  | 'invalid_plan'
  | 'auth_failed'
  | 'provider_unavailable'
  | 'rate_limited'
  | 'malformed_response'
  | 'network_error'

/**
 * Never includes the raw Razorpay response body or any credential in its
 * message — index.ts maps every category to a generic, safe
 * application-level error before it ever reaches the client (Step 20:
 * no credentials, no raw provider responses, no stack traces exposed).
 */
export class RazorpayProviderError extends Error {
  category: ProviderErrorCategory

  constructor(category: ProviderErrorCategory, message: string) {
    super(message)
    this.name = 'RazorpayProviderError'
    this.category = category
  }
}

export interface EligiblePlanRow {
  id: string
  slug: string
  isActive: boolean
  providerPlanIdMonthly: string | null
  providerPlanIdYearly: string | null
}

export type PlanEligibilityReason =
  | 'plan_not_found'
  | 'plan_free'
  | 'plan_inactive'
  | 'provider_mapping_missing'

export type PlanEligibilityResult =
  | { eligible: true; providerPlanId: string }
  | { eligible: false; reason: PlanEligibilityReason }

/**
 * The server-side validation chain from Step 14 of the Stage 6B spec:
 * plan exists -> not the free plan (free never goes through Razorpay) ->
 * active -> a provider plan id exists for the requested billing interval.
 * Pure and synchronous specifically so it's directly unit-testable without
 * a database — index.ts is the only caller, and it supplies plan/eligibility
 * data read fresh from the database on every request (Step 13: the server
 * never trusts a client-supplied plan id, price, or provider plan id).
 */
export function resolvePlanEligibility(plan: EligiblePlanRow | null, billingInterval: BillingInterval): PlanEligibilityResult {
  if (!plan) return { eligible: false, reason: 'plan_not_found' }
  if (plan.slug === 'free') return { eligible: false, reason: 'plan_free' }
  if (!plan.isActive) return { eligible: false, reason: 'plan_inactive' }

  const providerPlanId = billingInterval === 'monthly' ? plan.providerPlanIdMonthly : plan.providerPlanIdYearly
  if (!providerPlanId) return { eligible: false, reason: 'provider_mapping_missing' }

  return { eligible: true, providerPlanId }
}

export interface CreateSubscriptionParams {
  providerPlanId: string
  totalCount: number
  customerNotify: boolean
  notes?: Record<string, string>
}

export interface RazorpayCredentials {
  keyId: string
  keySecret: string
}

export interface RazorpaySubscriptionResult {
  id: string
  status: string
  planId: string
}

export function mapRazorpayHttpStatus(status: number): RazorpayProviderError {
  if (status === 401 || status === 403) {
    return new RazorpayProviderError('auth_failed', 'Payment provider authentication failed.')
  }
  if (status === 429) {
    return new RazorpayProviderError('rate_limited', 'Payment provider rate limit reached.')
  }
  if (status === 400 || status === 422) {
    return new RazorpayProviderError('invalid_plan', 'Payment provider rejected the checkout request.')
  }
  return new RazorpayProviderError('provider_unavailable', 'Payment provider is temporarily unavailable.')
}

export function parseRazorpaySubscriptionResponse(body: unknown): RazorpaySubscriptionResult {
  if (!body || typeof body !== 'object') {
    throw new RazorpayProviderError('malformed_response', 'Payment provider returned an unreadable response.')
  }
  const record = body as Record<string, unknown>
  if (typeof record.id !== 'string' || typeof record.status !== 'string' || typeof record.plan_id !== 'string') {
    throw new RazorpayProviderError('malformed_response', 'Payment provider response was missing required fields.')
  }
  return { id: record.id, status: record.status, planId: record.plan_id }
}

export interface RazorpayLiveSubscriptionState {
  status: string
  currentStart: number | null
  currentEnd: number | null
}

export type HerHealthActivationStatus = 'active'

function hexToBytes(hex: string): Uint8Array | null {
  if (hex.length === 0 || hex.length % 2 !== 0) return null
  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < bytes.length; i++) {
    const byte = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16)
    if (Number.isNaN(byte)) return null
    bytes[i] = byte
  }
  return bytes
}

/**
 * HMAC-SHA256 via the standard Web Crypto API (crypto.subtle), available
 * as a global in Deno, browsers, and modern Node — no extra dependency.
 * Returns lowercase hex, matching the format razorpay_signature arrives
 * in from Razorpay Checkout.
 */
export async function computeRazorpayHmacHex(message: string, secret: string): Promise<string> {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ])
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(message))
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

/**
 * Per current Razorpay Subscriptions documentation, the signed payload is
 * razorpay_payment_id + "|" + subscription_id, HMAC-SHA256'd with the
 * account's key_secret. `subscriptionId` here must always be the value
 * already on file in the database for the calling user (see
 * razorpay-verify-payment/index.ts) — never one supplied by the client —
 * so this function's ownership guarantee comes from what its CALLER
 * passes in, not from anything checked here.
 *
 * Comparison is timing-safe (node:crypto's timingSafeEqual) rather than
 * `===`/string equality, per the Stage 6C correction's explicit
 * requirement. Malformed hex (wrong length, non-hex characters) or a
 * length mismatch between expected/provided is treated as "not valid"
 * without ever calling timingSafeEqual on mismatched-length buffers
 * (which throws) — the length check itself leaks only signature length,
 * never any information about which characters differ.
 */
export async function verifyRazorpaySignature(
  message: string,
  secret: string,
  providedSignatureHex: string,
): Promise<boolean> {
  const expectedHex = await computeRazorpayHmacHex(message, secret)
  const expectedBytes = hexToBytes(expectedHex)
  const providedBytes = hexToBytes(providedSignatureHex)

  if (!expectedBytes || !providedBytes || expectedBytes.length !== providedBytes.length) {
    return false
  }

  return timingSafeEqual(expectedBytes, providedBytes)
}

/**
 * Stage 6C — maps a LIVE Razorpay subscription status to the HerHealth
 * status a verified payment is allowed to activate. Per current Razorpay
 * documentation, a verified Checkout signature proves a payment happened,
 * but not by itself which lifecycle state the Subscription is now in — a
 * delayed-start subscription could be 'authenticated' (payment method
 * verified, billing not yet begun) rather than 'active' (recurring
 * billing underway). Every Razorpay state NOT in this map is explicitly
 * rejected — null, not a guess — so razorpay-verify-payment/index.ts
 * never activates HerHealth access for a state Razorpay itself doesn't
 * consider sufficient.
 *
 * SECURITY CORRECTION (Stage 6E P0-1): 'authenticated' used to map to
 * 'trial'. It no longer does. A live 'authenticated' status carries no
 * reliable, provider-derived expiry this codebase reads (Stage 6B never
 * sets start_at on the subscriptions it creates) — activating a 'trial'
 * row from it depended on razorpay-verify-payment/index.ts happening to
 * receive a non-null current_end for a state that does not reliably carry
 * one, and the one time it didn't, verify_and_activate_own_subscription
 * (0049) had no field to fall back to, leaving both trial_end and
 * current_period_end null — which resolveHasActiveAccess (useSubscription.ts)
 * reads as "valid indefinitely," granting unbounded access. This is the
 * exact reasoning mapRazorpayLiveStatusToLifecycleAction (the webhook
 * path's equivalent function, webhookEvents.ts) already applied when it
 * routed 'authenticated' to 'audit_only' instead of 'trial' during the
 * Stage 6D security remediation — this function now makes the same call
 * for the same underlying reason, on the checkout-verification path.
 * 'authenticated' returning null here means razorpay-verify-payment
 * responds 409 ("payment is not yet in a state that grants access"),
 * which the frontend already renders as "still processing, check back
 * shortly" (Stage 6E-5's verification_pending category) rather than a
 * failure — the subscription activates for real once Razorpay's webhook
 * later reports 'active', through the already-hardened 0051 path.
 */
export function mapRazorpaySubscriptionStatus(razorpayStatus: string): HerHealthActivationStatus | null {
  if (razorpayStatus === 'active') return 'active'
  return null
}

export function parseRazorpayLiveSubscriptionResponse(body: unknown): RazorpayLiveSubscriptionState {
  if (!body || typeof body !== 'object') {
    throw new RazorpayProviderError('malformed_response', 'Payment provider returned an unreadable response.')
  }
  const record = body as Record<string, unknown>
  if (typeof record.status !== 'string') {
    throw new RazorpayProviderError('malformed_response', 'Payment provider response was missing required fields.')
  }
  return {
    status: record.status,
    currentStart: typeof record.current_start === 'number' ? record.current_start : null,
    currentEnd: typeof record.current_end === 'number' ? record.current_end : null,
  }
}

/**
 * Stage 6C — fetches the LIVE Razorpay Subscription entity (GET, per
 * current Razorpay docs: status/current_start/current_end are real fields
 * on this entity). Used after signature verification to determine what
 * the verified Checkout authorization actually establishes — Razorpay
 * documents that a successful authorization proves a payment happened,
 * but not, by itself, which lifecycle state the Subscription is now in
 * (e.g. a delayed-start subscription could be 'authenticated' rather than
 * 'active'). index.ts of razorpay-verify-payment maps ONLY 'active' and
 * 'authenticated' to a HerHealth status; every other value is rejected
 * rather than guessed at.
 */
export async function fetchRazorpaySubscription(
  providerSubscriptionId: string,
  credentials: RazorpayCredentials,
): Promise<RazorpayLiveSubscriptionState> {
  const authHeader = `Basic ${btoa(`${credentials.keyId}:${credentials.keySecret}`)}`

  let response: Response
  try {
    response = await fetch(`${RAZORPAY_API_BASE}/subscriptions/${encodeURIComponent(providerSubscriptionId)}`, {
      method: 'GET',
      headers: { Authorization: authHeader },
    })
  } catch {
    throw new RazorpayProviderError('network_error', 'Unable to reach the payment provider.')
  }

  if (!response.ok) {
    throw mapRazorpayHttpStatus(response.status)
  }

  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new RazorpayProviderError('malformed_response', 'Payment provider returned an unreadable response.')
  }

  return parseRazorpayLiveSubscriptionResponse(body)
}

/**
 * The one real "create" network call in this file. Basic Auth with key_id:key_secret
 * is Razorpay's documented API authentication model (current official
 * docs: https://razorpay.com/docs/api/) — the secret never leaves this
 * function; index.ts only ever receives back the parsed
 * RazorpaySubscriptionResult (id/status/planId), never the credentials.
 */
export async function createRazorpaySubscription(
  params: CreateSubscriptionParams,
  credentials: RazorpayCredentials,
): Promise<RazorpaySubscriptionResult> {
  const authHeader = `Basic ${btoa(`${credentials.keyId}:${credentials.keySecret}`)}`

  let response: Response
  try {
    response = await fetch(`${RAZORPAY_API_BASE}/subscriptions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader,
      },
      body: JSON.stringify({
        plan_id: params.providerPlanId,
        total_count: params.totalCount,
        customer_notify: params.customerNotify ? 1 : 0,
        notes: params.notes ?? {},
      }),
    })
  } catch {
    throw new RazorpayProviderError('network_error', 'Unable to reach the payment provider.')
  }

  if (!response.ok) {
    throw mapRazorpayHttpStatus(response.status)
  }

  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new RazorpayProviderError('malformed_response', 'Payment provider returned an unreadable response.')
  }

  return parseRazorpaySubscriptionResponse(body)
}
