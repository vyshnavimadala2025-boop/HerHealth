import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface UntrackedFactor {
  key: string
  icon: LucideIcon
  label: string
  /** General, educational context — never a reading, score or claim about the user. */
  caption: string
}

interface UntrackedFactorsPanelProps {
  title: string
  description: string
  factors: UntrackedFactor[]
  /** Optional content under the grid, e.g. links to what can already be tracked. */
  footer?: ReactNode
  columnsClassName?: string
}

/**
 * Honest presentation for factors SIRILA has no data source for. Instead
 * of a grid of metric cards that each read "Not yet tracked" — which looks
 * like an empty dashboard and can be mistaken for "zero" — this lists them
 * once, under a single plain explanation, as educational context only. No
 * value, status or trend is ever shown for them, so nothing can be read as
 * zero activity.
 */
function UntrackedFactorsPanel({ title, description, factors, footer, columnsClassName }: UntrackedFactorsPanelProps) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-dashed border-border bg-muted/20 p-5">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="text-caption text-muted-foreground">{description}</p>
      </div>
      <ul className={cn('grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3', columnsClassName)}>
        {factors.map((factor) => (
          <li key={factor.key} className="flex items-start gap-3 rounded-xl border border-border bg-card p-3.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <factor.icon className="size-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">{factor.label}</p>
              <p className="text-caption text-muted-foreground">{factor.caption}</p>
            </div>
          </li>
        ))}
      </ul>
      {footer}
    </div>
  )
}

export default UntrackedFactorsPanel
