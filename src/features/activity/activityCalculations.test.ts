import { describe, expect, it } from 'vitest'
import {
  buildRecentDays,
  calculateStepStreak,
  describeToday,
  formatCount,
  formatDistance,
  goalProgressPercent,
  pickDisplayRow,
  summarizeSteps,
} from './activityCalculations'
import type { ActivityDay, ActivitySource } from './types'

let seq = 0
function row(date: string, source: ActivitySource, steps: number | null, syncedAt = '2026-12-30T08:00:00Z', extra: Partial<ActivityDay> = {}): ActivityDay {
  seq += 1
  return { id: `r${seq}`, activityDate: date, source, steps, distanceM: null, activeMinutes: null, syncedAt, ...extra }
}

describe('pickDisplayRow', () => {
  it('prefers device data over manual entry and never sums them', () => {
    const picked = pickDisplayRow([row('2026-12-30', 'manual', 9000), row('2026-12-30', 'healthkit', 4000)])
    expect(picked?.source).toBe('healthkit')
    expect(picked?.steps).toBe(4000)
  })

  it('uses the most recently synced device row when there are two', () => {
    const picked = pickDisplayRow([
      row('2026-12-30', 'health_connect', 100, '2026-12-30T07:00:00Z'),
      row('2026-12-30', 'healthkit', 200, '2026-12-30T09:00:00Z'),
    ])
    expect(picked?.steps).toBe(200)
  })

  it('falls back to manual, and to null with no rows', () => {
    expect(pickDisplayRow([row('2026-12-30', 'manual', 50)])?.source).toBe('manual')
    expect(pickDisplayRow([])).toBeNull()
  })
})

describe('buildRecentDays', () => {
  it('returns 7 dates oldest first, with null for days without data', () => {
    const days = buildRecentDays([row('2026-12-30', 'manual', 10), row('2026-12-27', 'manual', 20)], '2026-12-30')
    expect(days.map((day) => day.date)).toEqual([
      '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30',
    ])
    expect(days[3].row?.steps).toBe(20)
    expect(days[4].row).toBeNull()
  })

  it('crosses month and year boundaries', () => {
    expect(buildRecentDays([], '2027-01-02', 3).map((day) => day.date)).toEqual(['2026-12-31', '2027-01-01', '2027-01-02'])
  })
})

describe('summarizeSteps', () => {
  it('averages only over days with step data', () => {
    const days = buildRecentDays([row('2026-12-30', 'manual', 3000), row('2026-12-29', 'manual', 5000)], '2026-12-30')
    expect(summarizeSteps(days)).toEqual({ totalSteps: 8000, daysWithData: 2, averageSteps: 4000 })
  })

  it('reports null, not zero, when there is no data', () => {
    expect(summarizeSteps(buildRecentDays([], '2026-12-30'))).toEqual({ totalSteps: null, daysWithData: 0, averageSteps: null })
  })

  it('counts a recorded 0 as data', () => {
    const days = buildRecentDays([row('2026-12-30', 'manual', 0)], '2026-12-30')
    expect(summarizeSteps(days)).toEqual({ totalSteps: 0, daysWithData: 1, averageSteps: 0 })
  })

  it('ignores rows that have distance but no steps', () => {
    const days = buildRecentDays([row('2026-12-30', 'manual', null, undefined, { distanceM: 1000 })], '2026-12-30')
    expect(summarizeSteps(days).daysWithData).toBe(0)
  })
})

describe('calculateStepStreak', () => {
  const goal = 5000
  it('does not break the streak before today is met', () => {
    const days = buildRecentDays(
      [row('2026-12-28', 'manual', 6000), row('2026-12-29', 'manual', 5000), row('2026-12-30', 'manual', 1000)],
      '2026-12-30',
    )
    expect(calculateStepStreak(days, goal)).toBe(2)
  })

  it('includes today once met', () => {
    const days = buildRecentDays([row('2026-12-29', 'manual', 7000), row('2026-12-30', 'manual', 5000)], '2026-12-30')
    expect(calculateStepStreak(days, goal)).toBe(2)
  })

  it('a day without data ends the streak', () => {
    const days = buildRecentDays([row('2026-12-27', 'manual', 9000), row('2026-12-29', 'manual', 9000)], '2026-12-30')
    expect(calculateStepStreak(days, goal)).toBe(1)
  })

  it('is 0 without a goal', () => {
    expect(calculateStepStreak(buildRecentDays([row('2026-12-30', 'manual', 9000)], '2026-12-30'), null)).toBe(0)
  })
})

describe('formatting and progress', () => {
  it('shows a dash, never 0, for missing values', () => {
    expect(formatCount(null)).toBe('—')
    expect(formatDistance(undefined)).toBe('—')
    expect(formatCount(0)).toBe('0')
    expect(formatDistance(3250)).toBe('3.3 km')
    expect(formatCount(12345)).toBe('12,345')
  })

  it('caps progress at 100 and needs both value and goal', () => {
    expect(goalProgressPercent(3000, 6000)).toBe(50)
    expect(goalProgressPercent(9000, 6000)).toBe(100)
    expect(goalProgressPercent(null, 6000)).toBeNull()
    expect(goalProgressPercent(3000, null)).toBeNull()
  })

  it('describes today as no-data when nothing is recorded', () => {
    expect(describeToday(buildRecentDays([], '2026-12-30')).kind).toBe('no-data')
  })
})
