import type { PremiumFeatureKey } from '@/features/entitlements/premiumCatalog'

export type Entitlement =
  /** Development build: every premium feature is shown so it can be built and reviewed. */
  | { allowed: true; reason: 'dev_preview' }
  /** Production: premium can't be bought yet (subscriptions held, payments paused). */
  | { allowed: false; reason: 'unavailable' }

export interface EntitlementContext {
  isDevBuild: boolean
}

/**
 * The single "can this person use premium feature X?" decision (doc 04 §3,
 * Layer 3). Owner decision, 30 Dec 2026: dev-only until gated.
 *
 * Production always answers "unavailable" for now. Subscriptions are held
 * and payments are paused, so nobody can be entitled, and showing these
 * features free today would mean taking them away later. Once the
 * subscription restoration migration lands and payments are approved, this
 * is where the plan check (useSubscription's resolveHasFeature) gets added:
 * no page changes.
 */
export function resolveEntitlement(_feature: PremiumFeatureKey, context: EntitlementContext): Entitlement {
  if (context.isDevBuild) return { allowed: true, reason: 'dev_preview' }
  return { allowed: false, reason: 'unavailable' }
}
