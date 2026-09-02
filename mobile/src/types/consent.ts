/**
 * Mirrors the web app's Stage 8A landing-page consent contract
 * (src/features/interactionIntelligence/landing/landingTelemetryContract.ts's
 * LandingConsentState) exactly, for the same reason: consent state is a
 * genuinely shared concept (Section 13), but there is no shared package
 * yet to import it from. Three states, not a boolean — "never explicitly
 * decided" and "explicitly declined" are different, both product-relevant
 * states (Section 16).
 */
export const CONSENT_STATES = ['not_consented', 'consent_granted', 'consent_revoked'] as const
export type ConsentState = (typeof CONSENT_STATES)[number]

/**
 * Per-purpose consent record — Stage 1 only defines the one purpose this
 * foundation actually needs a placeholder for. A future Interaction
 * Intelligence stage adds more entries here rather than inventing a
 * parallel consent system (Section 15/16: the architecture must leave
 * room for consent to be enforced at the actual capture boundary, not
 * implement that capture yet).
 */
export type ConsentPurpose = 'interaction_intelligence'
