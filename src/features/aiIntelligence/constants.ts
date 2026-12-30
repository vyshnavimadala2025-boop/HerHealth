import type { AiCapability } from '@/features/aiIntelligence/types'
import { isFeatureEnabled, isFeatureVisible } from '@/features/featureAvailability/featureAvailability'

/**
 * SIRILA Intelligence conversational chat — now driven by the central
 * feature-availability config (src/features/featureAvailability/
 * featureAvailability.ts, key 'aiConversation'), not a local constant.
 *
 * Current decision: 'unavailable'. ai_send_message() (0029) returns only
 * scripted test replies, and no AI provider or secure server-side
 * implementation has been approved. The /ai pages stay reachable to say so
 * honestly and to keep existing conversations, saved journal entries and
 * remembered items viewable — but sending, starting conversations and the
 * per-message write prompts are not offered.
 *
 * - FEATURE_SIRILA_CHAT: true only when chat is fully enabled. Gates every
 *   action that would call the chat backend.
 * - SIRILA_CHAT_VISIBLE: true while the pages should be shown at all
 *   ('enabled' or 'unavailable'). Gates the routes.
 * - SIRILA_CHAT_IN_NAV: true only when chat is fully enabled. Gates the
 *   navigation and footer links, so an unavailable feature is not
 *   advertised in primary navigation (owner decision O2, 30 Dec 2026).
 *   The pages stay reachable by URL and explain that chat is unavailable.
 *
 * KNOWN, STILL-OPEN GAP (Phase 5 safety-wording audit — unchanged by this
 * file): the emergency-tier override in
 * supabase/migrations/0029_ai_send_message.sql substitutes an explicitly
 * unreviewed placeholder string for emergency-tier messages. Replacing it
 * requires a new migration carrying reviewed, approved wording (never
 * invent that wording in code). It must be resolved before chat is enabled.
 *
 * Visual Insight (image upload/analysis) is a SEPARATE flag —
 * FEATURE_VISUAL_INSIGHT below — and remains disabled regardless.
 */
export const FEATURE_SIRILA_CHAT = isFeatureEnabled('aiConversation')

export const SIRILA_CHAT_VISIBLE = isFeatureVisible('aiConversation')

export const SIRILA_CHAT_IN_NAV = FEATURE_SIRILA_CHAT

/**
 * Visual Insight — disabled for the initial launch. The full
 * architecture (provider abstraction, mock provider, server-side
 * boundary, migrations, tests) is preserved untouched; only the UI entry
 * points (route, nav link) and the processing kill switches are turned
 * off. Re-enabling later is a matter of flipping this back to true plus
 * the two VISUAL_INSIGHT_PROCESSING_ENABLED switches
 * (src/features/visualInsight/provider/config.ts and
 * supabase/functions/visual-insight-process/provider/config.ts) — no
 * rebuild required.
 */
export const FEATURE_VISUAL_INSIGHT = false

/** Matches the server-enforced limit in ai_send_message() (0029) — display copy only, not the enforcement. */
export const AI_DAILY_MESSAGE_LIMIT = 50

export const AI_MESSAGE_MAX_LENGTH = 4000

export interface AiCapabilityMeta {
  value: AiCapability
  label: string
  tagline: string
  description: string
}

export const AI_CAPABILITIES: AiCapabilityMeta[] = [
  {
    value: 'ask_sirila',
    label: 'Ask SIRILA',
    tagline: 'Understand what you’re experiencing.',
    description:
      'Share what you’re noticing, and SIRILA can help you make sense of it — grounded in general wellness information, never a diagnosis.',
  },
  {
    value: 'symptom_insight',
    label: 'Symptom Insight',
    tagline: 'Let’s understand what you’re noticing.',
    description:
      'Describe a symptom — what, when, how severe — and SIRILA will help you organize it into something clearer.',
  },
]

export const AI_FEEDBACK_REASON_OPTIONS: { value: string; label: string }[] = [
  { value: 'inaccurate', label: 'Inaccurate' },
  { value: 'confusing', label: 'Confusing' },
  { value: 'too_generic', label: 'Too generic' },
  { value: 'unsafe', label: 'Felt unsafe' },
  { value: 'irrelevant', label: 'Not relevant' },
  { value: 'missing_information', label: 'Missing information' },
  { value: 'other', label: 'Something else' },
]
