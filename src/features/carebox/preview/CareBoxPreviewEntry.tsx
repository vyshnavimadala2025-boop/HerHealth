import { Link } from 'react-router-dom'
import { ChevronRight, Gift } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Entry points into the dev-only CareBox preview (/carebox) from existing
 * member pages. Callers load this module lazily behind import.meta.env.DEV,
 * so production builds contain none of it. No prices, no availability
 * claims: CareBox is disabled and payments are paused.
 */
export type CareBoxPreviewEntryVariant = 'dashboard' | 'subscription' | 'profile'

interface CareBoxPreviewEntryProps {
  variant: CareBoxPreviewEntryVariant
}

export function PreviewTag({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'rounded-full border border-current/40 px-1.5 py-px text-[0.65rem] leading-tight font-medium tracking-wide uppercase',
        className,
      )}
    >
      Preview
    </span>
  )
}

const ADDON_LINE = 'An upcoming optional paid add-on for active subscribers. Not available yet.'

function CareBoxPreviewEntry({ variant }: CareBoxPreviewEntryProps) {
  if (variant === 'profile') {
    return (
      <section aria-labelledby="carebox-profile-heading" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center gap-2">
          <h2 id="carebox-profile-heading" className="font-display text-lg text-foreground">
            CareBox preferences
          </h2>
          <PreviewTag className="text-muted-foreground" />
        </div>
        <p className="text-sm text-muted-foreground">
          {ADDON_LINE} In the preview you can try the preference questions. Nothing is saved.
        </p>
        <Link
          to="/carebox?screen=preferences"
          className="flex min-h-11 w-fit items-center gap-1 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Open CareBox preferences
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      </section>
    )
  }

  return (
    <Link
      to="/carebox"
      className={cn(
        'flex items-center gap-3 rounded-xl border border-dashed border-border bg-card p-3.5 transition-shadow hover:shadow-md',
        variant === 'dashboard' ? 'min-w-[13rem] flex-1' : 'mx-auto w-full max-w-2xl',
      )}
    >
      <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-attention text-attention-foreground">
        <Gift className="size-4" aria-hidden="true" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-2 text-sm font-medium text-foreground">
          SIRILA CareBox
          <PreviewTag className="text-muted-foreground" />
        </span>
        <span className="text-caption text-muted-foreground">{ADDON_LINE}</span>
      </div>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  )
}

export default CareBoxPreviewEntry
