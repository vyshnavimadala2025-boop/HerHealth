import { useCallback, useEffect, useState } from 'react'
import { listAdminSubscriptions } from '@/features/admin/subscriptions/adminSubscriptionsService'
import type {
  AdminSubscriptionRow,
  SubscriptionProviderFilter,
  SubscriptionStatusFilter,
  SubscriptionsSort,
} from '@/features/admin/subscriptions/types'

export type AdminSubscriptionsStatus = 'loading' | 'ready' | 'error'

export const SUBSCRIPTIONS_PAGE_SIZE = 25
const SEARCH_DEBOUNCE_MS = 350

/** Mirrors useAdminUsers.ts's exact shape/debounce/reset-page-on-filter-change pattern. */
export function useAdminSubscriptions() {
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<SubscriptionStatusFilter>('all')
  const [providerFilter, setProviderFilter] = useState<SubscriptionProviderFilter>('all')
  const [sort, setSort] = useState<SubscriptionsSort>('newest')
  const [page, setPage] = useState(1)

  const [status, setStatus] = useState<AdminSubscriptionsStatus>('loading')
  const [rows, setRows] = useState<AdminSubscriptionRow[]>([])
  const [totalCount, setTotalCount] = useState(0)

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(searchInput.trim()), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timeout)
  }, [searchInput])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, statusFilter, providerFilter, sort])

  const load = useCallback(() => {
    setStatus('loading')
    listAdminSubscriptions({
      search: debouncedSearch,
      status: statusFilter,
      provider: providerFilter,
      sort,
      page,
      pageSize: SUBSCRIPTIONS_PAGE_SIZE,
    })
      .then((result) => {
        setRows(result.rows)
        setTotalCount(result.totalCount)
        setStatus('ready')
      })
      .catch(() => {
        setRows([])
        setTotalCount(0)
        setStatus('error')
      })
  }, [debouncedSearch, statusFilter, providerFilter, sort, page])

  useEffect(() => {
    load()
  }, [load])

  const totalPages = Math.max(1, Math.ceil(totalCount / SUBSCRIPTIONS_PAGE_SIZE))

  return {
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
    pageSize: SUBSCRIPTIONS_PAGE_SIZE,
    refresh: load,
  }
}
