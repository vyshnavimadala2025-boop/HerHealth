import type { CSSProperties } from 'react'
import type { PackageSlug } from '../model/preferences'

const DATE = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

export function formatCareBoxDate(iso: string): string {
  return DATE.format(new Date(iso))
}

/** Tier accents from existing tokens (doc 02 §2): blush, peach, lotus gold, sage. */
export function tierAccent(slug: PackageSlug): { className: string; style?: CSSProperties } {
  switch (slug) {
    case 'mini':
      return { className: 'bg-blush text-blush-foreground' }
    case 'comfort':
      return { className: 'bg-peach text-peach-foreground' }
    case 'signature':
      return {
        className: 'text-[oklch(0.3_0.05_75)]',
        style: { background: 'linear-gradient(135deg, var(--lotus-gold-3), var(--lotus-gold-2) 55%, var(--lotus-gold-1))' },
      }
    case 'wellness':
      return { className: 'bg-support text-support-foreground' }
  }
}
