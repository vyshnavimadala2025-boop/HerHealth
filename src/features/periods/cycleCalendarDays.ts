import { addDays } from '@/features/periods/dateUtils'
import type { PeriodRecord } from '@/features/periods/types'

/**
 * Dates that fall inside a logged period. A period without an end date
 * marks only its start date: SIRILA doesn't guess how long it lasted.
 */
export function periodDaySet(records: PeriodRecord[]): Set<string> {
  const days = new Set<string>()
  for (const record of records) {
    if (!record.endDate || record.endDate < record.startDate) {
      days.add(record.startDate)
      continue
    }
    let date = record.startDate
    let guard = 0
    while (date <= record.endDate && guard < 60) {
      days.add(date)
      date = addDays(date, 1)
      guard += 1
    }
  }
  return days
}
