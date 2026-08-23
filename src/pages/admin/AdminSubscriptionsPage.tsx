import { CheckCircle2, Circle, CreditCard, MinusCircle, X } from 'lucide-react'
import PageHeader from '@/components/shared/PageHeader'
import EmptyState from '@/components/shared/EmptyState'
import Skeleton from '@/components/shared/Skeleton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAdminSubscriptions } from '@/features/admin/subscriptions/useAdminSubscriptions'
import {
  formatAdminDate,
  type AdminSubscriptionRow,
  type SubscriptionProviderFilter,
  type SubscriptionStatusFilter,
  type SubscriptionsSort,
} from '@/features/admin/subscriptions/types'

const STATUS_OPTIONS: { value: SubscriptionStatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'trial', label: 'Trial' },
  { value: 'past_due', label: 'Past due' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'expired', label: 'Expired' },
  { value: 'free', label: 'Free' },
]

const PROVIDER_OPTIONS: { value: SubscriptionProviderFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'razorpay', label: 'Razorpay' },
  { value: 'none', label: 'None' },
]

interface FilterGroupProps<T extends string> {
  label: string
  value: T
  onChange: (value: T) => void
  options: { value: T; label: string }[]
}

/** Same generic filter-pill group as AdminUsersPage.tsx — no shared component exists yet for this across admin pages, matching that page's own precedent. */
function FilterGroup<T extends string>({ label, value, onChange, options }: FilterGroupProps<T>) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-caption font-medium tracking-wide text-muted-foreground uppercase">{label}</span>
      <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <Button
            key={option.value}
            type="button"
            variant={value === option.value ? 'default' : 'outline'}
            size="sm"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: AdminSubscriptionRow['status'] }) {
  if (status === 'active' || status === 'trial') {
    return (
      <Badge className="gap-1 bg-support text-support-foreground">
        <CheckCircle2 className="size-3" aria-hidden="true" />
        {status === 'active' ? 'Active' : 'Trial'}
      </Badge>
    )
  }
  if (status === 'past_due') {
    return (
      <Badge variant="outline" className="gap-1 text-attention">
        <MinusCircle className="size-3" aria-hidden="true" />
        Past due
      </Badge>
    )
  }
  if (status === 'cancelled' || status === 'expired') {
    return (
      <Badge variant="outline" className="gap-1 text-muted-foreground">
        <Circle className="size-3" aria-hidden="true" />
        {status === 'cancelled' ? 'Cancelled' : 'Expired'}
      </Badge>
    )
  }
  return (
    <Badge variant="outline" className="gap-1 text-muted-foreground/70">
      Free
    </Badge>
  )
}

/**
 * Stage 6E-1 — Admin Subscription Visibility. READ-ONLY: this page has no
 * edit/activate/cancel/refund action of any kind, and calls no mutation
 * RPC — server-side search/filter/sort/pagination via the admin-gated
 * public.admin_list_subscriptions() RPC (0052), same convention as
 * AdminUsersPage.tsx/admin_list_users (0022). The one existing
 * subscription-mutation RPC, admin_set_user_subscription (0046), is not
 * called anywhere in this file or its supporting service/hook.
 */
function AdminSubscriptionsPage() {
  const {
    status,
    rows,
    totalCount,
    totalPages,
    page,
    setPage,
    searchInput,
    setSearchInput,
    statusFilter,
    setStatusFilter,
    providerFilter,
    setProviderFilter,
    sort,
    setSort,
    pageSize,
    refresh,
  } = useAdminSubscriptions()

  const rangeStart = totalCount === 0 ? 0 : (page - 1) * pageSize + 1
  const rangeEnd = Math.min(page * pageSize, totalCount)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Subscriptions" description="Read-only view of user subscription and billing state." />

      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-1.5 sm:max-w-sm">
          <Label htmlFor="subscriptions-search">Search</Label>
          <div className="relative">
            <Input
              id="subscriptions-search"
              type="text"
              placeholder="Search by name, email, user ID, or provider subscription ID"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              className="pr-9"
            />
            {searchInput && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Clear search"
                onClick={() => setSearchInput('')}
                className="absolute inset-y-0 right-0.5 my-auto"
              >
                <X />
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
          <div className="flex flex-wrap gap-4">
            <FilterGroup label="Status" value={statusFilter} onChange={setStatusFilter} options={STATUS_OPTIONS} />
            <FilterGroup label="Provider" value={providerFilter} onChange={setProviderFilter} options={PROVIDER_OPTIONS} />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="subscriptions-sort">Sort by</Label>
            <select
              id="subscriptions-sort"
              value={sort}
              onChange={(event) => setSort(event.target.value as SubscriptionsSort)}
              className="border-input h-9 rounded-lg border bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="newest">Recently updated</option>
              <option value="oldest">Least recently updated</option>
              <option value="period_end_asc">Period ends soonest</option>
              <option value="period_end_desc">Period ends latest</option>
            </select>
          </div>
        </div>
      </div>

      {status === 'error' && (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-destructive/30 bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <p role="alert" className="text-sm text-foreground">
            We couldn&rsquo;t load subscriptions.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={refresh}>
            Try again
          </Button>
        </div>
      )}

      {status === 'loading' && (
        <div role="status" className="flex flex-col gap-2">
          <span className="sr-only">Loading subscriptions…</span>
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      )}

      {status === 'ready' && rows.length === 0 && (
        <EmptyState
          icon={CreditCard}
          title="No subscriptions found"
          description="No subscriptions match your current search and filters."
        />
      )}

      {status === 'ready' && rows.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-sm">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-caption font-medium tracking-wide text-muted-foreground uppercase">
                <th scope="col" className="px-4 py-3">
                  User
                </th>
                <th scope="col" className="px-4 py-3">
                  Plan
                </th>
                <th scope="col" className="px-4 py-3">
                  Status
                </th>
                <th scope="col" className="px-4 py-3">
                  Provider
                </th>
                <th scope="col" className="px-4 py-3">
                  Period ends
                </th>
                <th scope="col" className="px-4 py-3">
                  Cancellation
                </th>
                <th scope="col" className="px-4 py-3">
                  Last updated
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.userId} className="border-b border-border last:border-b-0 hover:bg-muted/50">
                  <td className="px-4 py-3">
                    <div className="font-medium text-foreground">{row.fullName || '—'}</div>
                    <div className="text-caption text-muted-foreground">{row.email || '—'}</div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {row.planName}
                    {row.billingInterval ? ` (${row.billingInterval})` : ''}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={row.status} />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                    {row.provider === 'razorpay' ? 'Razorpay' : '—'}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                    {formatAdminDate(row.currentPeriodEnd)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                    {row.cancelAtPeriodEnd
                      ? 'Ends at period close'
                      : row.cancelledAt
                        ? `Cancelled ${formatAdminDate(row.cancelledAt)}`
                        : '—'}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{formatAdminDate(row.updatedAt)}</td>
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
    </div>
  )
}

export default AdminSubscriptionsPage
