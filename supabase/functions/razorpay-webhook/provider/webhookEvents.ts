/**
 * Stage 6D — pure, network-free webhook payload logic: event→lifecycle-
 * action mapping, payload field extraction, and the derived idempotency
 * key. Same split as razorpay-checkout/provider/razorpayClient.ts: no
 * fetch/Deno-specific code here, so this is directly testable under
 * vitest, exactly like every other provider module in this codebase.
 */

export type LifecycleAction = 'activate' | 'trial' | 'charge' | 'mark_past_due' | 'cancel' | 'expire' | 'audit_only'

/**
 * Razorpay subscription webhook event names, verified against current
 * official documentation (razorpay.com/docs/webhooks/subscriptions/) this
 * session. Mapped to the closed set of lifecycle actions
 * apply_verified_razorpay_subscription_event() (0050) accepts — see that
 * migration's header for the reasoning behind each mapping, in particular
 * why subscription.pending/subscription.halted both collapse to
 * 'mark_past_due' (no finer-grained payment-problem state exists in this
 * schema) and why subscription.paused/subscription.resumed/
 * subscription.updated map to 'audit_only' (STOPPED per Step 17 — no
 * 'paused' status exists and the access policy for it was never decided;
 * recorded, never acted on).
 */
const RAZORPAY_EVENT_TO_LIFECYCLE_ACTION: Record<string, LifecycleAction> = {
  'subscription.authenticated': 'trial',
  'subscription.activated': 'activate',
  'subscription.charged': 'charge',
  'subscription.pending': 'mark_past_due',
  'subscription.halted': 'mark_past_due',
  'subscription.cancelled': 'cancel',
  'subscription.completed': 'expire',
  'subscription.paused': 'audit_only',
  'subscription.resumed': 'audit_only',
  'subscription.updated': 'audit_only',
}

/**
 * Returns null for any event this webhook doesn't recognize at all (not
 * a subscription lifecycle event, or a future Razorpay event this
 * codebase hasn't been updated for) — the caller treats null as "record
 * nothing, this isn't a subscription event," distinct from 'audit_only'
 * ("recognized, deliberately not acted on").
 */
export function mapRazorpayEventToLifecycleAction(eventType: string): LifecycleAction | null {
  return RAZORPAY_EVENT_TO_LIFECYCLE_ACTION[eventType] ?? null
}

/**
 * Steps 12 & 18 (initial-activation ordering, out-of-order events): rather
 * than trusting a specific webhook EVENT to imply an action, the actual
 * mutation is always derived from Razorpay's live, freshly-fetched
 * subscription status (razorpay-webhook/index.ts calls
 * fetchRazorpaySubscription — Stage 6C — right before deciding what to
 * apply). This means delivery order is irrelevant to correctness: whether
 * a stale subscription.pending arrives before or after a newer
 * subscription.charged, what actually gets applied reflects whichever
 * status is CURRENTLY true on Razorpay's side at processing time, never
 * a specific event's own (possibly outdated) snapshot.
 * mapRazorpayEventToLifecycleAction above is used only to decide whether
 * an incoming event is a subscription-lifecycle event worth live-fetching
 * for at all — this function is what actually decides the mutation.
 *
 * SECURITY REMEDIATION NOTE: 'authenticated' maps to 'audit_only', NOT
 * 'trial', as of the Stage 6D final review's MEDIUM finding. Razorpay's
 * live-fetched subscription object (fetchRazorpaySubscription) currently
 * carries no field this codebase reads that reliably bounds a trial
 * period — Stage 6B never sets start_at when creating a subscription, so
 * there is no provider-derived expiry to attach. Routing 'authenticated'
 * to 'trial' with no real boundary would risk unbounded trial access
 * (subscriptions_status_check + resolveHasActiveAccess treat a null
 * trial_end as "valid indefinitely," correct for an admin comp, wrong
 * here). apply_verified_razorpay_subscription_event() (0051) also
 * independently rejects any 'trial' call lacking a period end — this
 * mapping change means that rejection path is not even reached today,
 * since 'authenticated' never routes there in the first place. Revisit
 * once a real trial/start_at flow exists.
 */
const RAZORPAY_LIVE_STATUS_TO_LIFECYCLE_ACTION: Record<string, LifecycleAction> = {
  authenticated: 'audit_only',
  active: 'activate',
  pending: 'mark_past_due',
  halted: 'mark_past_due',
  cancelled: 'cancel',
  completed: 'expire',
  expired: 'expire',
  paused: 'audit_only',
  created: 'audit_only',
}

/** Any live status this codebase doesn't recognize is treated as audit_only (no mutation) rather than guessed at. */
export function mapRazorpayLiveStatusToLifecycleAction(liveStatus: string): LifecycleAction {
  return RAZORPAY_LIVE_STATUS_TO_LIFECYCLE_ACTION[liveStatus] ?? 'audit_only'
}

export interface RazorpayWebhookSubscriptionPayload {
  event: string
  providerSubscriptionId: string | null
  providerPaymentId: string | null
}

/**
 * Extracts only the fields this codebase actually uses from a Razorpay
 * webhook payload — payload.subscription.entity.id and
 * payload.payment.entity.id, per current official documentation's
 * documented nesting (confirmed this session). Returns null fields rather
 * than throwing when a sub-object is absent (e.g. non-payment events have
 * no payload.payment at all) — the caller decides what's required for a
 * given event.
 */
export function parseRazorpayWebhookPayload(rawBody: string): RazorpayWebhookSubscriptionPayload | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(rawBody)
  } catch {
    return null
  }

  if (!parsed || typeof parsed !== 'object') return null
  const record = parsed as Record<string, unknown>
  if (typeof record.event !== 'string') return null

  const subscriptionEntity = extractEntityId(record, 'subscription')
  const paymentEntity = extractEntityId(record, 'payment')

  return {
    event: record.event,
    providerSubscriptionId: subscriptionEntity,
    providerPaymentId: paymentEntity,
  }
}

function extractEntityId(record: Record<string, unknown>, key: string): string | null {
  const payload = record.payload
  if (!payload || typeof payload !== 'object') return null
  const container = (payload as Record<string, unknown>)[key]
  if (!container || typeof container !== 'object') return null
  const entity = (container as Record<string, unknown>).entity
  if (!entity || typeof entity !== 'object') return null
  const id = (entity as Record<string, unknown>).id
  return typeof id === 'string' ? id : null
}

/**
 * SHA-256 hex digest of the raw webhook body, used as
 * subscription_events.provider_event_id (0043's existing unique
 * constraint). Current official Razorpay webhook documentation does NOT
 * include a dedicated event-id field in the payload (confirmed this
 * session — only event/created_at/account_id/contains at the top level),
 * so this is a derived idempotency key rather than a provider-issued one:
 * a genuine retry of the same delivery has byte-identical content and
 * therefore an identical hash; any two different events hash differently.
 */
export async function computeWebhookIdempotencyKey(rawBody: string): Promise<string> {
  const encoder = new TextEncoder()
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(rawBody))
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}
