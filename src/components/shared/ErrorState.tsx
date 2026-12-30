import { AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface ErrorStateProps {
  /** What failed, in plain words, e.g. "We couldn't load your sleep entries." */
  message: string
  onRetry?: () => void
  className?: string
}

/**
 * Shared error state: says what failed, offers a retry, never shows raw
 * error codes. Announced to assistive technology via role="alert".
 */
function ErrorState({ message, onRetry, className }: ErrorStateProps) {
  return (
    <div role="alert" className={cn('flex flex-col items-center gap-3 rounded-xl border border-border p-6 text-center', className)}>
      <AlertCircle className="size-5 text-destructive" aria-hidden="true" />
      <p className="text-sm text-foreground">{message}</p>
      {onRetry && (
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

export default ErrorState
