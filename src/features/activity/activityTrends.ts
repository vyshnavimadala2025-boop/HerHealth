import type { DisplayDay } from '@/features/activity/activityCalculations'

/** Days with step data needed in the 30-day window before any trend is shown. */
export const TREND_MIN_DAYS = 14
/** Each 15-day half needs this many days with steps before its average is shown. */
export const HALF_MIN_DAYS = 5
/** Changes smaller than this (percent) read as "about the same". */
export const SAME_BAND_PERCENT = 5

export type TrendDirection = 'higher' | 'lower' | 'same'

export type ActivityTrend =
  | { kind: 'not_enough_data'; daysWithSteps: number; need: number }
  | {
      kind: 'ready'
      daysWithSteps: number
      recentAverage: number | null
      earlierAverage: number | null
      /** null when either half is short of data. */
      changePercent: number | null
      direction: TrendDirection | null
      /** null when there's no step goal. Counts only days that have step data. */
      goalMetDays: number | null
    }

function average(values: number[]): number | null {
  if (values.length < HALF_MIN_DAYS) return null
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
}

function steps(days: DisplayDay[]): number[] {
  return days.map((day) => day.row?.steps).filter((value): value is number => typeof value === 'number')
}

/**
 * 30-day step trend (P2 advanced_activity, doc 05). `days` are the last 30
 * local dates, oldest first, as built by buildRecentDays(rows, today, 30).
 * Days without data are left out of every average, never counted as 0.
 */
export function summarizeActivityTrend(days: DisplayDay[], dailyStepGoal: number | null): ActivityTrend {
  const all = steps(days)
  if (all.length < TREND_MIN_DAYS) return { kind: 'not_enough_data', daysWithSteps: all.length, need: TREND_MIN_DAYS }

  const middle = Math.floor(days.length / 2)
  const earlierAverage = average(steps(days.slice(0, middle)))
  const recentAverage = average(steps(days.slice(middle)))

  let changePercent: number | null = null
  let direction: TrendDirection | null = null
  if (earlierAverage !== null && recentAverage !== null && earlierAverage > 0) {
    changePercent = Math.round(((recentAverage - earlierAverage) / earlierAverage) * 100)
    direction = Math.abs(changePercent) < SAME_BAND_PERCENT ? 'same' : changePercent > 0 ? 'higher' : 'lower'
  }

  return {
    kind: 'ready',
    daysWithSteps: all.length,
    recentAverage,
    earlierAverage,
    changePercent,
    direction,
    goalMetDays: dailyStepGoal ? all.filter((value) => value >= dailyStepGoal).length : null,
  }
}
