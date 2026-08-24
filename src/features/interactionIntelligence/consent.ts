/**
 * Consent for SIRILA Interaction Intelligence — a single, explicit,
 * off-by-default toggle (unlike SIRILA Intelligence's multi-category
 * consent, this feature has exactly one thing to consent to: "let SIRILA
 * measure interaction timing"). Stored in localStorage, same rationale as
 * aiIntelligence/consent.ts — no new consent table for this MVP. Nothing
 * this module gates ever touches message content; see timingMath.ts and
 * useInteractionCapture.ts for the actual collection boundary.
 */
const STORAGE_KEY = 'sirila-interaction-intelligence-consent'

export function isInteractionIntelligenceEnabled(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

export function setInteractionIntelligenceEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? 'true' : 'false')
  } catch {
    // Storage can be unavailable (private browsing, quota) — worst case the
    // preference doesn't persist for next time; never a functional failure.
  }
}

/**
 * Stage 7A (P1-2) — called on logout so a subsequent user on a shared
 * device sees no trace of the previous user's consent state. Removes the
 * key entirely (not merely sets it to 'false'), matching baselineStore.ts's
 * clearBaseline() approach — a fresh user should see the same first-time
 * state as someone who never touched this feature, not an explicit "off".
 */
export function resetInteractionIntelligenceConsent(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Non-fatal — same reasoning as setInteractionIntelligenceEnabled above.
  }
}
