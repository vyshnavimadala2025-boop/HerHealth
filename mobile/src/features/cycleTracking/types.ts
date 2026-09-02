import { getLocalDateString } from '../checkins/types'

export { getLocalDateString }

export const NOTE_MAX_LENGTH = 500

export interface PeriodRecord {
  id: string
  startDate: string
  endDate: string | null
  note: string | null
  createdAt: string
  updatedAt: string
}

/**
 * Date-only utilities for period tracking — ported verbatim from the web
 * app's src/features/periods/dateUtils.ts. Deliberately avoid
 * `new Date('YYYY-MM-DD')` (parses as UTC midnight, can land on the wrong
 * local day) and `toISOString()` (same problem in reverse). Day-difference
 * math uses Date.UTC on each date's own calendar components so it can
 * never be skewed by a daylight-saving transition.
 */

/** Parses a 'YYYY-MM-DD' string as a local-midnight Date (not UTC). */
export function parseLocalDate(dateString: string): Date {
  const [year, month, day] = dateString.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/** Difference in whole calendar days between two 'YYYY-MM-DD' dates. */
export function diffInCalendarDays(laterDate: string, earlierDate: string): number {
  const [ly, lm, ld] = laterDate.split('-').map(Number)
  const [ey, em, ed] = earlierDate.split('-').map(Number)
  const laterUtc = Date.UTC(ly, lm - 1, ld)
  const earlierUtc = Date.UTC(ey, em - 1, ed)
  return Math.round((laterUtc - earlierUtc) / 86_400_000)
}

/** Adds (or subtracts) whole days to a 'YYYY-MM-DD' date, returning 'YYYY-MM-DD'. */
export function addDays(dateString: string, days: number): string {
  const date = parseLocalDate(dateString)
  date.setDate(date.getDate() + days)
  return getLocalDateString(date)
}

/** Formats a 'YYYY-MM-DD' date as e.g. "12 July". */
export function formatFriendlyDate(dateString: string): string {
  return parseLocalDate(dateString).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
  })
}

const DATE_FORMAT_REGEX = /^\d{4}-\d{2}-\d{2}$/

/**
 * Validates a 'YYYY-MM-DD' string is both correctly formatted AND a real
 * calendar date (rejects e.g. '2026-02-30') — needed because mobile has no
 * date-picker dependency installed (see PeriodForm.tsx's scope comment);
 * free-text entry needs this check that a native <input type="date"> gets
 * for free on web.
 */
export function isValidDateString(value: string): boolean {
  if (!DATE_FORMAT_REGEX.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}
