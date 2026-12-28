import { BookOpen, CalendarClock, ListChecks, PenLine, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Honest Intelligence provenance chip (redesign M4).
 *
 * Every insight-like statement says where it came from. There is
 * deliberately NO "ai" kind: SIRILA's insight modules are rule-based or
 * educational, and conversational AI is unavailable — so nothing here can
 * label a rule-based result as AI, and no sparkle iconography is used.
 */
export type ProvenanceKind = 'rule-based' | 'education' | 'your-data' | 'estimate'

const KINDS: Record<ProvenanceKind, { icon: LucideIcon; label: string; className: string }> = {
  'rule-based': { icon: ListChecks, label: 'Rule-based', className: 'bg-secondary text-secondary-foreground' },
  education: { icon: BookOpen, label: 'General education · not personalised', className: 'bg-support text-support-foreground' },
  'your-data': { icon: PenLine, label: 'Your log', className: 'bg-accent text-accent-foreground' },
  estimate: { icon: CalendarClock, label: 'Estimate', className: 'bg-lavender text-lavender-foreground' },
}

interface InsightProvenanceProps {
  kind: ProvenanceKind
  /** Optional factual qualifier, e.g. "from 12 check-ins · last 28 days". Never invented. */
  detail?: string
  className?: string
}

function InsightProvenance({ kind, detail, className }: InsightProvenanceProps) {
  const { icon: Icon, label, className: tone } = KINDS[kind]
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-caption font-medium', tone, className)}>
      <Icon className="size-3.5" aria-hidden="true" />
      <span>
        {label}
        {detail ? <span className="font-normal opacity-80"> · {detail}</span> : null}
      </span>
    </span>
  )
}

export default InsightProvenance
