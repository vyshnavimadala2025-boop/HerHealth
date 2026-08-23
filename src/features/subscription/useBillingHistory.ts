import { useCallback, useEffect, useState } from 'react'
import { listBillingHistory } from '@/features/subscription/billingHistoryService'
import type { BillingHistoryEvent } from '@/features/subscription/billingHistoryTypes'

export type BillingHistoryStatus = 'loading' | 'ready' | 'error'

export const BILLING_HISTORY_PAGE_SIZE = 25

/** Same loading/error/refresh/pagination shape as useAdminSubscriptions.ts, minus search/filter/sort — this is a personal history, not a directory. */
export function useBillingHistory() {
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<BillingHistoryStatus>('loading')
  const [rows, setRows] = useState<BillingHistoryEvent[]>([])
  const [totalCount, setTotalCount] = useState(0)

  const load = useCallback(() => {
    setStatus('loading')
    listBillingHistory(page, BILLING_HISTORY_PAGE_SIZE)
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
  }, [page])

  useEffect(() => {
    load()
  }, [load])

  const totalPages = Math.max(1, Math.ceil(totalCount / BILLING_HISTORY_PAGE_SIZE))

  return {
    status,
    rows,
    totalCount,
    totalPages,
    page,
    setPage,
    pageSize: BILLING_HISTORY_PAGE_SIZE,
    refresh: load,
  }
}
