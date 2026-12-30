import { cn } from '@/lib/utils'

interface PageHeaderProps {
  id?: string
  title: string
  description?: string
  /** What information the page uses, e.g. "Your period logs. 2+ logged periods for an estimate." */
  uses?: string
  captions?: string[]
  className?: string
}

/**
 * Shared page-title block used across every authenticated page, so the
 * same title/description/disclaimer-caption hierarchy (font-display
 * title, body description, caption-sized disclaimers) doesn't get
 * hand-rolled slightly differently on each page. `description` answers
 * what the page is and why to use it; `uses` answers what information it
 * needs. Purely presentational —
 * no data, no behavior.
 */
function PageHeader({ id, title, description, uses, captions, className }: PageHeaderProps) {
  return (
    <div id={id} className={cn('flex scroll-mt-24 flex-col gap-2', className)}>
      <h1 className="text-title font-display text-foreground">{title}</h1>
      {description && <p className="text-body text-muted-foreground">{description}</p>}
      {uses && (
        <p className="text-caption text-foreground">
          <span className="font-medium">Uses: </span>
          {uses}
        </p>
      )}
      {captions?.map((caption) => (
        <p key={caption} className="text-caption text-muted-foreground">
          {caption}
        </p>
      ))}
    </div>
  )
}

export default PageHeader
