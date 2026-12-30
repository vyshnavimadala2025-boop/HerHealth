import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface NotEnoughDataProps {
  title: string
  /** How many qualifying records the user has so far. */
  have: number
  /** How many are needed before the view can be shown. */
  need: number
  /** Plural noun for the records, e.g. "cycles" or "nights". */
  unit: string
  action?: ReactNode
  className?: string
}

/**
 * Shared "not enough data yet" state. Shows real progress toward the
 * threshold a view needs (e.g. "1 of 3 cycles logged") instead of an
 * empty chart, a placeholder number or a zero.
 */
function NotEnoughData({ title, have, need, unit, action, className }: NotEnoughDataProps) {
  const clampedHave = Math.max(0, Math.min(have, need))
  const remaining = need - clampedHave
  const percent = need > 0 ? Math.round((clampedHave / need) * 100) : 0

  return (
    <div className={cn('flex flex-col gap-3 rounded-xl border border-dashed border-border p-6', className)}>
      <p className="text-sm font-medium text-foreground">{title}</p>
      <div
        role="progressbar"
        aria-label={`${clampedHave} of ${need} ${unit} logged`}
        aria-valuemin={0}
        aria-valuemax={need}
        aria-valuenow={clampedHave}
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
      </div>
      <p className="text-caption text-muted-foreground">
        {clampedHave} of {need} {unit} logged
        {remaining > 0 ? ` — ${remaining} more to go.` : '.'}
      </p>
      {action}
    </div>
  )
}

export default NotEnoughData
