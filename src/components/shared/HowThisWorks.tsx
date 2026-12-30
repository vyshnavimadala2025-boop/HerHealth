import type { ReactNode } from 'react'
import { Info } from 'lucide-react'
import { cn } from '@/lib/utils'

interface HowThisWorksProps {
  /** Summary text on the toggle. Defaults to "How this works". */
  summary?: string
  children: ReactNode
  className?: string
}

/**
 * Shared "How this works" disclosure placed next to any number, estimate
 * or score, so every rule-based value can explain which data it uses and
 * how it is derived. Built on native <details>/<summary>, so it is
 * keyboard- and screen-reader-operable with no script.
 */
function HowThisWorks({ summary = 'How this works', children, className }: HowThisWorksProps) {
  return (
    <details className={cn('group rounded-xl border border-border bg-card/60 text-sm', className)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-4 py-2 font-medium text-foreground marker:hidden [&::-webkit-details-marker]:hidden">
        <Info className="size-4 shrink-0 text-primary" aria-hidden="true" />
        <span>{summary}</span>
        <span aria-hidden="true" className="ml-auto text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none">
          ▾
        </span>
      </summary>
      <div className="flex flex-col gap-2 px-4 pb-4 text-caption text-muted-foreground">{children}</div>
    </details>
  )
}

export default HowThisWorks
