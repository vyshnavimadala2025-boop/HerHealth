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

export function Panel({ className, children, ...rest }: React.ComponentProps<'section'>) {
  return (
    <section className={cn('rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6', className)} {...rest}>
      {children}
    </section>
  )
}

