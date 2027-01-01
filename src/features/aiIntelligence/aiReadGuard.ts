import { isFeatureEnabled } from '@/features/featureAvailability/featureAvailability'
import { FeatureUnavailableError } from '@/lib/supabaseErrors'

/**
 * Stops SIRILA Intelligence read calls before they reach the database while
 * the feature isn't enabled in the central feature-availability config.
 *
 * Without this, the visible-but-unavailable AI pages (and the admin AI
 * safety card) queried tables and functions from the held migrations on
 * every visit and got 404s. Throwing FeatureUnavailableError here gives the
 * hooks the same calm 'unavailable' state they already show for a missing
 * schema, with no network request. When the feature is enabled the reads
 * run as normal.
 */
export function assertAiReadsEnabled(): void {
  if (!isFeatureEnabled('aiConversation')) throw new FeatureUnavailableError()
}
