import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { PackageSlug } from '../model/preferences'
import { tierAccent } from './careboxFormat'
import type { PackagePrice } from '../types'

export function TierChip({ slug, children }: { slug: PackageSlug; children: ReactNode }) {
  const accent = tierAccent(slug)
  return (
    <span className={cn('inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-xs font-medium', accent.className)} style={accent.style}>
      {children}
    </span>
  )
}

/** Honest price display: nothing is shown until a price is verified (FR-03). */
export function PriceLine({ price }: { price: PackagePrice }) {
  if (!price.verified) {
    return <p className="text-caption text-muted-foreground">Pricing will appear here once it&apos;s confirmed.</p>
  }
  return (
    <p className="font-medium tabular-nums text-foreground">
      {new Intl.NumberFormat('en-IN', { style: 'currency', currency: price.currency }).format(price.amount)}
    </p>
  )
}

/** `relative` keeps absolutely positioned descendants (e.g. sr-only text) inside the panel's overflow. */
export function Panel({ className, children, ...rest }: React.ComponentProps<'section'>) {
  return (
    <section className={cn('relative rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6', className)} {...rest}>
      {children}
    </section>
  )
}

/**
 * Horizontally scrollable table container that keyboard users can reach and
 * scroll (WCAG 2.1.1): a focusable, named region with its own focus ring.
 */
export function ScrollRegion({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <section
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn(
        'relative overflow-x-auto rounded-2xl border border-border bg-card shadow-sm',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        className,
      )}
    >
      {children}
    </section>
  )
}


/** Stock quantity whose low state is shown by text and weight, not colour alone (WCAG 1.4.1). */
export function StockCell({ onHand, reorderLevel }: { onHand: number; reorderLevel: number }) {
  const low = onHand < reorderLevel
  return (
    <td className={cn('px-4 py-2.5 tabular-nums', low ? 'font-medium text-destructive' : 'text-foreground')}>
      <span className="inline-flex items-center gap-1.5">
        {onHand}
        {low && (
          <span className="rounded-full border border-current px-1.5 text-[0.7rem] font-semibold uppercase leading-4 tracking-wide">
            Low<span className="sr-only">, below reorder level {reorderLevel}</span>
          </span>
        )}
      </span>
    </td>
  )
}
