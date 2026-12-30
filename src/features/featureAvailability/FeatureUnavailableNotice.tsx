import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import PageHeader from '@/components/shared/PageHeader'
import Main from '@/components/shared/Main'

interface FeatureUnavailableNoticeProps {
  icon: LucideIcon
  eyebrow: string
  title: string
  description: string
  /** Short status chip, e.g. "Paused" or "Being prepared". */
  statusLabel: string
  backTo?: string
  backLabel?: string
  children?: ReactNode
}

/**
 * Full-page, calm "not available right now" state for a route whose
 * feature is paused or not ready. Same visual language as ComingSoonPage
 * (centred icon, eyebrow, PageHeader, dashed status chip) so it reads as
 * part of SIRILA, not as an error.
 */
function FeatureUnavailableNotice({
  icon: Icon,
  eyebrow,
  title,
  description,
  statusLabel,
  backTo = '/dashboard',
  backLabel = 'Back to Dashboard',
  children,
}: FeatureUnavailableNoticeProps) {
  return (
    <Main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center gap-6 p-4 py-16 text-center animate-in fade-in duration-500 motion-reduce:animate-none sm:p-6">
      <div className="flex size-16 items-center justify-center rounded-full bg-lavender text-lavender-foreground">
        <Icon className="size-7" aria-hidden="true" />
      </div>
      <p className="text-caption font-medium tracking-wide text-primary uppercase">{eyebrow}</p>
      <PageHeader title={title} description={description} className="items-center" />
      <p className="rounded-full border border-dashed border-border px-4 py-1.5 text-caption font-medium tracking-wide text-muted-foreground uppercase">
        {statusLabel}
      </p>
      {children}
      <Button asChild variant="outline">
        <Link to={backTo}>
          <ArrowLeft aria-hidden="true" />
          {backLabel}
        </Link>
      </Button>
    </Main>
  )
}

export default FeatureUnavailableNotice
