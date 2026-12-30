import Skeleton from '@/components/shared/Skeleton'

/**
 * Suspense fallback while a lazily-loaded route chunk downloads. A calm
 * page-shaped skeleton (title + two cards) instead of a spinner, so the
 * layout doesn't jump when the real page arrives. The surrounding shell
 * (nav, footer) stays mounted — only the page area waits.
 */
function RouteFallback() {
  return (
    <div role="status" aria-live="polite" className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 py-8 sm:p-6">
      <span className="sr-only">Loading page…</span>
      <Skeleton className="h-9 w-56 rounded-lg" />
      <Skeleton className="h-4 w-80 max-w-full rounded-md" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-40 rounded-2xl" />
      </div>
    </div>
  )
}

export default RouteFallback
