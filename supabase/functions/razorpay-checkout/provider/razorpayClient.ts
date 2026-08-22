import { RAZORPAY_API_BASE } from './config.ts'

/**
 * Stage 6B — Razorpay provider client. Same split as
 * visual-insight-process/provider/grokAdapter.ts: pure, network-free logic
 * (resolvePlanEligibility, parseRazorpaySubscriptionResponse,
 * mapRazorpayHttpStatus) alongside the one real fetch() call
 * (createRazorpaySubscription), all in this single file, all covered by
 * razorpayClient.test.ts against a mocked global fetch — no real Razorpay
 * account or key is used or required by any test.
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

/**
 * The one real network call in this file. Basic Auth with key_id:key_secret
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
