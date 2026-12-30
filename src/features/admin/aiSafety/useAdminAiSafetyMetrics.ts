import { useCallback, useEffect, useState } from 'react'
import { isFeatureUnavailableError } from '@/lib/supabaseErrors'
import { getAdminAiSafetyMetrics } from '@/features/admin/aiSafety/adminAiSafetyService'
import type { AdminAiSafetyMetrics } from '@/features/admin/aiSafety/types'

/** 'unavailable': admin_ai_safety_metrics() isn't in this database (0038 not applied, RQ-05). */
export type AdminAiSafetyStatus = 'loading' | 'ready' | 'error' | 'unavailable'

export function useAdminAiSafetyMetrics() {
  const [status, setStatus] = useState<AdminAiSafetyStatus>('loading')
  const [metrics, setMetrics] = useState<AdminAiSafetyMetrics | null>(null)

  const load = useCallback(() => {
    setStatus('loading')
    getAdminAiSafetyMetrics()
      .then((result) => {
        setMetrics(result)
        setStatus('ready')
      })
      .catch((error: unknown) => {
        setMetrics(null)
        setStatus(isFeatureUnavailableError(error) ? 'unavailable' : 'error')
      })
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return { status, metrics, refresh: load }
}
