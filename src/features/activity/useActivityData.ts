import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/features/auth/useAuth'
import { addDays, getLocalDateString } from '@/features/periods/dateUtils'
import {
  getActivityDays,
  getHydrationDays,
  getMovementGoal,
  saveHydration,
  saveManualActivity,
  saveMovementGoal,
  type ManualActivityInput,
} from '@/features/activity/activityService'
import type { ActivityDay, HydrationDay, MovementGoal } from '@/features/activity/types'

type Status = 'loading' | 'ready' | 'error'

/**
 * Loads the last 30 days of activity (the 30-day trend needs them; the
 * weekly views use the last 7), the last 7 days of water and the movement
 * goal, and exposes save actions.
 */
export function useActivityData() {
  const { user } = useAuth()
  const today = getLocalDateString()
  const [status, setStatus] = useState<Status>('loading')
  const [activity, setActivity] = useState<ActivityDay[]>([])
  const [hydration, setHydration] = useState<HydrationDay[]>([])
  const [goal, setGoal] = useState<MovementGoal | null>(null)

  const load = useCallback(async () => {
    if (!user) return
    setStatus('loading')
    try {
      const [activityRows, hydrationRows, goalRow] = await Promise.all([
        getActivityDays(user.id, addDays(today, -29)),
        getHydrationDays(user.id, addDays(today, -6)),
        getMovementGoal(user.id),
      ])
      setActivity(activityRows)
      setHydration(hydrationRows)
      setGoal(goalRow)
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [user, today])

  useEffect(() => {
    load()
  }, [load])

  const saveActivity = useCallback(
    async (input: ManualActivityInput) => {
      if (!user) return
      const saved = await saveManualActivity(user.id, input)
      setActivity((rows) => [saved, ...rows.filter((row) => !(row.activityDate === saved.activityDate && row.source === 'manual'))])
    },
    [user],
  )

  const saveGoal = useCallback(
    async (next: MovementGoal) => {
      if (!user) return
      await saveMovementGoal(user.id, next)
      setGoal(next)
    },
    [user],
  )

  const setWater = useCallback(
    async (day: HydrationDay) => {
      if (!user) return
      await saveHydration(user.id, day)
      setHydration((rows) => [day, ...rows.filter((row) => row.entryDate !== day.entryDate)])
    },
    [user],
  )

  return { status, today, activity, hydration, goal, retry: load, saveActivity, saveGoal, setWater }
}
