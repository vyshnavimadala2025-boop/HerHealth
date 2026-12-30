import { describe, expect, it } from 'vitest'
import type { DisplayDay } from '@/features/activity/activityCalculations'
import type { ActivityDay } from '@/features/activity/types'
import { summarizeActivityTrend, TREND_MIN_DAYS } from '@/features/activity/activityTrends'

function day(index: number, steps: number | null): DisplayDay {
  const date = `2026-12-${String(index + 1).padStart(2, '0')}`
  const row: ActivityDay | null =
    steps === null
      ? null
      : { id: date, activityDate: date, source: 'manual', steps, distanceM: null, activeMinutes: null, syncedAt: '2026-12-30T00:00:00Z' }
  return { date, row }
}

/** 30 days: earlier half then recent half. */
function month(earlier: (number | null)[], recent: (number | null)[]): DisplayDay[] {
  return [...earlier, ...recent].map((steps, index) => day(index, steps))
}

const gaps = (n: number) => Array<null>(n).fill(null)

describe('summarizeActivityTrend', () => {
  it('needs enough days with steps before showing anything', () => {
    const trend = summarizeActivityTrend(month(gaps(15), [...Array(13).fill(5000), null, null]), null)
    expect(trend).toEqual({ kind: 'not_enough_data', daysWithSteps: 13, need: TREND_MIN_DAYS })
  })

  it('averages only days with data, never counting gaps as zero', () => {
    const trend = summarizeActivityTrend(month([...Array(7).fill(4000), ...gaps(8)], [...Array(7).fill(6000), ...gaps(8)]), null)
    expect(trend).toMatchObject({ kind: 'ready', earlierAverage: 4000, recentAverage: 6000, changePercent: 50, direction: 'higher' })
  })

  it('does not compare when one half is short of data', () => {
    const trend = summarizeActivityTrend(month([5000, 5000, ...gaps(13)], Array(15).fill(5000)), null)
    expect(trend).toMatchObject({ kind: 'ready', earlierAverage: null, recentAverage: 5000, changePercent: null, direction: null })
  })

  it('calls small changes "about the same"', () => {
    const trend = summarizeActivityTrend(month(Array(15).fill(5000), Array(15).fill(5200)), null)
    expect(trend).toMatchObject({ changePercent: 4, direction: 'same' })
  })

  it('counts goal-met days only when a goal is set', () => {
    const days = month(Array(15).fill(4000), Array(15).fill(8000))
    expect(summarizeActivityTrend(days, 6000)).toMatchObject({ goalMetDays: 15, daysWithSteps: 30 })
    expect(summarizeActivityTrend(days, null)).toMatchObject({ goalMetDays: null })
  })
})
