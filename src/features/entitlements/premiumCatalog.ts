/**
 * Premium (P2) feature keys, platform-enhancement doc 04 §3 (Layer 2).
 *
 * Kept apart from subscription/entitlements.ts on purpose: that file is
 * pinned by a drift test to the held 0044 seed, so new keys can't be added
 * there until the subscription restoration migration seeds them too.
 *
 * Never put export, deletion, privacy, consent, education, safety or the
 * logging of any tracker in this list: those stay free for everyone.
 */
export const PREMIUM_FEATURES = {
  advanced_activity: {
    label: 'Activity trends',
    shows: 'How your steps over the last 30 days compare with the weeks before.',
  },
  advanced_reports: {
    label: 'Printable reports',
    shows: 'A summary of what you have logged, laid out to print or take to an appointment.',
  },
  dashboard_custom_widgets: {
    label: 'Dashboard layout',
    shows: 'Choose which cards appear on your dashboard and in what order.',
  },
} as const

export type PremiumFeatureKey = keyof typeof PREMIUM_FEATURES
