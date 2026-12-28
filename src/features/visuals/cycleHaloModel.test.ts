import { describe, expect, it } from 'vitest'
import { buildCycleHaloModel, describeCycleHalo } from './cycleHaloModel'
import type { PeriodRecord } from '@/features/periods/types'

function record(startDate: string, endDate: string | null = null): PeriodRecord {
  return { id: startDate, startDate, endDate, note: null, createdAt: startDate, updatedAt: startDate }
}

describe('buildCycleHaloModel', () => {
  it('returns null with no records (caller shows its existing empty state)', () => {
    expect(buildCycleHaloModel([], '2026-12-28')).toBeNull()
  })

  it('with one record: counts days but invents no cycle length or ring scale', () => {
    const model = buildCycleHaloModel([record('2026-12-20', '2026-12-24')], '2026-12-28')!
    expect(model.dayCount).toBe(9)
    expect(model.periodDays).toBe(5)
    expect(model.estimatedCycleLength).toBeNull()
    expect(model.estimatedNextPeriod).toBeNull()
    expect(model.ring).toBeNull()
  })

  it('uses the existing estimate for the ring scale', () => {
    const model = buildCycleHaloModel([record('2026-12-15', '2026-12-19'), record('2026-11-17')], '2026-12-28')!
    expect(model.estimatedCycleLength).toBe(28)
    expect(model.estimatedNextPeriod).toBe('2027-01-12')
    expect(model.dayCount).toBe(14)
    expect(model.ring).toEqual({ periodFraction: 5 / 28, todayFraction: 14 / 28 })
    expect(model.daysBeyondEstimate).toBe(0)
  })

  it('clamps the marker and reports days beyond the estimate instead of wrapping around', () => {
    const model = buildCycleHaloModel([record('2026-11-20'), record('2026-10-23')], '2026-12-28')!
    expect(model.estimatedCycleLength).toBe(28)
    expect(model.dayCount).toBe(39)
    expect(model.daysBeyondEstimate).toBe(11)
    expect(model.ring?.todayFraction).toBe(1)
  })

  it('treats a missing end date as unknown period length, not zero', () => {
    const model = buildCycleHaloModel([record('2026-12-15'), record('2026-11-17')], '2026-12-28')!
    expect(model.periodDays).toBeNull()
    expect(model.ring?.periodFraction).toBeNull()
  })

  it('does not count days for a start date in the future', () => {
    const model = buildCycleHaloModel([record('2026-12-30')], '2026-12-28')!
    expect(model.dayCount).toBeNull()
  })

  it('describes itself in plain text, labelling the estimate as an estimate', () => {
    const model = buildCycleHaloModel([record('2026-12-15', '2026-12-19'), record('2026-11-17')], '2026-12-28')!
    expect(describeCycleHalo(model)).toBe(
      'Day 14 since your last recorded period start, last period recorded as 5 days, estimated cycle length 28 days.',
    )
  })
})
