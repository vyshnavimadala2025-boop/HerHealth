import { describe, expect, it } from 'vitest'
import { periodDaySet } from './cycleCalendarDays'
import type { PeriodRecord } from './types'

function record(startDate: string, endDate: string | null): PeriodRecord {
  return { id: startDate, startDate, endDate, note: null, createdAt: '', updatedAt: '' } as PeriodRecord
}

describe('periodDaySet', () => {
  it('includes every day from start to end inclusive, across months', () => {
    expect([...periodDaySet([record('2026-11-29', '2026-12-02')])]).toEqual(['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'])
  })

  it('marks only the start date when there is no end date', () => {
    expect([...periodDaySet([record('2026-12-10', null)])]).toEqual(['2026-12-10'])
  })

  it('treats an end before the start as start-only', () => {
    expect([...periodDaySet([record('2026-12-10', '2026-12-01')])]).toEqual(['2026-12-10'])
  })
})
