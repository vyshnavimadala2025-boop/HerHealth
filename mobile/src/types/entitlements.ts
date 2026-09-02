/**
 * Mirrors src/features/subscription/entitlements.ts (the web app's
 * FEATURE_IDS catalog) EXACTLY, value-for-value. This is a deliberate,
 * disclosed duplication, not an oversight — Section 13 asks for shared
 * concepts between web/mobile/backend, but Section 13 also says not to
 * touch the web implementation just to make mobile's architecture
 * convenient, and this mobile package cannot import directly from the
 * web app's src/ (different runtime, different package, no build-time
 * link between them today). The honest Stage 1 answer is: duplicate this
 * one small, stable, already-cross-referenced-with-the-database constant
 * list here, and say so plainly, rather than pretend a shared package
 * already exists.
 *
 * KEEP IN SYNC with src/features/subscription/entitlements.ts by hand
 * until a real shared package is extracted (see Stage 9/10 — Backend Sync
 * & Production Hardening). If this list and the web one ever diverge,
 * the web one (backed directly by public.feature_catalog) is authoritative.
 */
export const FEATURE_CORE_TRACKING = 'core_tracking'
export const FEATURE_BASIC_INSIGHTS = 'basic_insights'
export const FEATURE_BASIC_PERSONALIZATION = 'basic_personalization'
export const FEATURE_AI_CHAT = 'ai_chat'
export const FEATURE_ADVANCED_INSIGHTS = 'advanced_insights'
export const FEATURE_PERSONALIZED_INSIGHTS = 'personalized_insights'
export const FEATURE_INTERACTION_INTELLIGENCE = 'interaction_intelligence'
export const FEATURE_ADVANCED_REPORTS = 'advanced_reports'

export const FEATURE_IDS = [
  FEATURE_CORE_TRACKING,
  FEATURE_BASIC_INSIGHTS,
  FEATURE_BASIC_PERSONALIZATION,
  FEATURE_AI_CHAT,
  FEATURE_ADVANCED_INSIGHTS,
  FEATURE_PERSONALIZED_INSIGHTS,
  FEATURE_INTERACTION_INTELLIGENCE,
  FEATURE_ADVANCED_REPORTS,
] as const

export type FeatureId = (typeof FEATURE_IDS)[number]
