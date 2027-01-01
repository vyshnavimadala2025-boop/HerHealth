import type { LucideIcon } from 'lucide-react'

/**
 * Hormone Balance is a presentation-layer feature: it reuses existing,
 * already-tracked SIRILA data (daily check-ins, period records) for the
 * fields that data genuinely supports. Fields logged in another tracker
 * but not yet shown here point to that tracker (`link`); fields SIRILA
 * doesn't track at all say so, rather than inventing values.
 */
export interface HormoneWellnessCard {
  key: string
  icon: LucideIcon
  label: string
  value: string
  caption: string
  accentClassName: string
  tracked: boolean
  /** Where this value is logged, when it's tracked elsewhere but not shown on this page yet. */
  link?: { to: string; label: string }
}

export interface LifestyleFactor {
  key: string
  icon: LucideIcon
  title: string
  summary: string
  detail: string
}

export interface LearningTopic {
  key: string
  title: string
  summary: string
  body: string[]
}
