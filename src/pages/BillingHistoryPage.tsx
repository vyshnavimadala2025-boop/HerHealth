import { Link } from 'react-router-dom'
import { Receipt } from 'lucide-react'
import PageHeader from '@/components/shared/PageHeader'
import EmptyState from '@/components/shared/EmptyState'
import Skeleton from '@/components/shared/Skeleton'
import { Button } from '@/components/ui/button'
import { useSubscription } from '@/features/subscription/useSubscription'
import { useBillingHistory } from '@/features/subscription/useBillingHistory'
import { describeBillingEvent, formatBillingDate } from '@/features/subscription/billingHistoryPresentation'
import { SUBSCRIPTION_STATUSES } from '@/features/subscription/types'
import Main from '@/components/shared/Main'

/**
 * Stage 6E-4 (P0) — READ-ONLY subscription/billing history for the
 * signed-in user. Calls only public.list_own_subscription_events()
 * (0053_billing_history_visibility.sql) via useBillingHistory() — no
 * mutation RPC of any kind is imported or called anywhere in this file.
 * The "current subscription" summary above the history list reuses
 * useSubscription() (unchanged) rather than duplicating that read.
 */
function BillingHistoryPage() {
  const { subscription, planId, plan, status: subscriptionStatus } = useSubscription()
  const { status, rows, totalCount, totalPages, page, setPage, pageSize, refresh } = useBillingHistory()

  const rangeStart = totalCount === 0 ? 0 : (page - 1) * pageSize + 1
  const rangeEnd = Math.min(page * pageSize, totalCount)
  const statusLabel = SUBSCRIPTION_STATUSES.find((s) => s.value === subscription?.status)?.label ?? 'Free'

  return (
    <Main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 py-8 animate-in fade-in duration-500 motion-reduce:animate-none sm:p-6">
      <div className="flex flex-col items-start gap-4">
        <div className="flex size-14 items-center justify-center rounded-full bg-lavender text-lavender-foreground">
          <Receipt className="size-6" aria-hidden="true" />
        </div>
        <PageHeader
          title="Billing History"
          description="A record of your subscription activity on SIRILA."
          captions={['This history is private and visible only to you.']}
        />
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <p className="text-caption font-medium tracking-wide text-muted-foreground uppercase">Current subscription</p>
        {subscriptionStatus === 'loading' ? (
          <Skeleton className="h-6 w-2/3 rounded-md" />
        ) : (
          <div className="flex flex-col gap-1 text-sm text-foreground">
            <p>
              <span className="font-medium">{plan?.name ?? (planId === 'free' ? 'Free' : planId)}</span>
              {subscription?.billingInterval ? ` · ${subscription.billingInterval}` : ''} · {statusLabel}
            </p>
            {subscription?.cancelAtPeriodEnd && subscription.currentPeriodEnd && (
              <p className="text-caption text-attention">
                Ends {formatBillingDate(subscription.currentPeriodEnd)}, then moves to Free.
              </p>
            )}
          </div>
        )}
        <Button asChild variant="outline" size="sm" className="self-start">
          <Link to="/subscription">Manage subscription</Link>
        </Button>
      </div>

      {status === 'error' && (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-destructive/30 bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <p role="alert" className="text-sm text-foreground">
            We couldn&rsquo;t load your billing history.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={refresh}>
            Try again
          </Button>
        </div>
      )}

      {status === 'loading' && (
        <div role="status" className="flex flex-col gap-2">
          <span className="sr-only">Loading billing history…</span>
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-12 w-full rounded-xl" />
          ))}
        </div>
      )}

      {status === 'ready' && rows.length === 0 && (
        <EmptyState icon={Receipt} title="No billing history yet" description="Your subscription activity will appear here once there's something to show." />
      )}

      {status === 'ready' && rows.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-sm">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-caption font-medium tracking-wide text-muted-foreground uppercase">
                <th scope="col" className="px-4 py-3">
                  When
                </th>
                <th scope="col" className="px-4 py-3">
                  Activity
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((event, index) => (
                <tr key={`${event.eventType}-${event.occurredAt}-${index}`} className="border-b border-border last:border-b-0">
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{formatBillingDate(event.occurredAt)}</td>
                  <td className="px-4 py-3 text-foreground">
                    {describeBillingEvent(event.eventType)}
                    {event.providerPaymentId && (
                      <span className="block text-caption text-muted-foreground">Reference: {event.providerPaymentId}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {status === 'ready' && totalCount > 0 && (
        <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
          <p className="text-caption text-muted-foreground" aria-live="polite">
            Showing {rangeStart}–{rangeEnd} of {totalCount}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1}
            >
              Previous
            </Button>
            <span className="text-caption text-muted-foreground">
              Page {page} of {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              disabled={page >= totalPages}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </Main>
  )
}

export default BillingHistoryPage
