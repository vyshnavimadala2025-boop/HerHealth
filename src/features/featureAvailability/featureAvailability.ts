/**
 * Central feature-availability configuration — the ONE place that decides
 * whether an unfinished or unapproved capability is reachable in the web
 * app. Components, route guards and navigation read these helpers; none of
 * them hardcode their own on/off flag.
 *
 * WHAT THIS IS NOT:
 * - It is not authorization. A frontend switch only decides what the UI
 *   offers. Anything a disabled feature would touch on the server must be
 *   protected server-side (RLS, SECURITY DEFINER checks), regardless of
 *   what this file says.
 * - It is not an entitlement check. Subscription plans/entitlements are
 *   never read here, and nothing in the client treats a plan as a trusted
 *   security decision.
 *
 * STATES:
 * - 'enabled'     — fully available.
 * - 'unavailable' — the surface stays reachable but explains honestly that
 *                   the capability isn't ready; nothing that depends on the
 *                   unfinished backend is invoked. Existing user data stays
 *                   viewable.
 * - 'paused'      — deliberately switched off by a product decision; entry
 *                   points are hidden and routes show a calm notice.
 * - 'disabled'    — off by default; entry points are hidden and routes
 *                   redirect away.
 *
 * Changing a value here is a product decision that needs approval — and
 * for every feature below, also a backend restoration step (see
 * supabase/MIGRATIONS.md). Flipping a flag alone does not make a feature
 * safe to use.
 */
export type FeatureKey = 'interactionIntelligence' | 'payments' | 'aiConversation' | 'carebox'

export type FeatureAvailabilityState = 'enabled' | 'unavailable' | 'paused' | 'disabled'

const FEATURE_AVAILABILITY: Readonly<Record<FeatureKey, FeatureAvailabilityState>> = Object.freeze({
  /**
   * Interaction Intelligence (typing-rhythm baseline). Disabled by default:
   * its server tables live in held migration 0041 (pending an architecture
   * decision), and its former route gate depended on held subscription
   * migrations 0042–0046. Local consent and baseline data already stored on
   * a device are left untouched (still cleared on sign-out, as before).
   */
  interactionIntelligence: 'disabled',

  /**
   * Subscriptions, checkout and billing. Paused by management decision:
   * the plan/subscription schema (0042–0046) and payment integration
   * (0047–0054) are held. Purchase, checkout, plan management and
   * payment-status UI are hidden. Existing subscription code and payment
   * drafts are kept, not deleted.
   */
  payments: 'paused',

  /**
   * SIRILA Intelligence conversational chat. Unavailable until an AI
   * provider and a secure server-side implementation are approved — the
   * current ai_send_message() (0029) only returns scripted test replies.
   * Pages stay reachable to explain this and to keep existing
   * conversations and saved items viewable; sending is never offered.
   */
  aiConversation: 'unavailable',

  /**
   * SIRILA CareBox (physical care packages for eligible subscribers).
   * Disabled: Stage 2 UI prototype only (docs/product/carebox/). No CareBox
   * schema, entitlement issuance or orders exist, and it depends on the held
   * subscription/payment migrations. Production builds register no CareBox
   * route. In development builds only, the prototype is previewed with
   * illustrative data at /carebox (member app), /admin/carebox (admin) and
   * /design-system/carebox, all registered behind import.meta.env.DEV in
   * App.tsx, independent of this flag.
   */
  carebox: 'disabled',
})

export function getFeatureAvailability(feature: FeatureKey): FeatureAvailabilityState {
  return FEATURE_AVAILABILITY[feature]
}

/** True only when the feature is fully available — the gate for any action that would call its backend. */
export function isFeatureEnabled(feature: FeatureKey): boolean {
  return getFeatureAvailability(feature) === 'enabled'
}

/**
 * True when the feature's pages and entry points should be shown at all —
 * 'enabled', or 'unavailable' (shown with an honest explanation). 'paused'
 * and 'disabled' features are hidden.
 */
export function isFeatureVisible(feature: FeatureKey): boolean {
  const state = getFeatureAvailability(feature)
  return state === 'enabled' || state === 'unavailable'
}

/** Thrown by service-layer guards when code tries to reach a feature's backend while it isn't enabled. */
export class FeatureUnavailableError extends Error {
  readonly feature: FeatureKey

  constructor(feature: FeatureKey) {
    super(`This feature isn't available right now.`)
    this.name = 'FeatureUnavailableError'
    this.feature = feature
  }
}

/** Defense in depth for service functions: refuses to proceed unless the feature is enabled. */
export function assertFeatureEnabled(feature: FeatureKey): void {
  if (!isFeatureEnabled(feature)) {
    throw new FeatureUnavailableError(feature)
  }
}
