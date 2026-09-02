import { getLocalDateString, formatFriendlyDate, formatFriendlyTime } from './types'

describe('getLocalDateString', () => {
  it('formats a date as local YYYY-MM-DD', () => {
    const date = new Date(2026, 7, 27) // 27 August 2026, local time
    expect(getLocalDateString(date)).toBe('2026-08-27')
  })

  it('pads single-digit months and days', () => {
    const date = new Date(2026, 0, 5) // 5 January 2026
    expect(getLocalDateString(date)).toBe('2026-01-05')
  })

  it('does not shift across the UTC day boundary near local midnight', () => {
    // 11:30 PM local time — a UTC-based formatter (toISOString) could roll
    // this into the next calendar day depending on the runtime's offset.
    const date = new Date(2026, 7, 27, 23, 30)
    expect(getLocalDateString(date)).toBe('2026-08-27')
  })
})

describe('formatFriendlyDate', () => {
  it('formats a date with weekday, day, and month', () => {
    const date = new Date(2026, 7, 27) // Thursday, 27 August 2026
    expect(formatFriendlyDate(date)).toBe('Thursday 27 August')
  })
})

describe('formatFriendlyTime', () => {
  it('formats an ISO timestamp as a short local time', () => {
    const result = formatFriendlyTime('2026-08-27T14:15:00Z')
    expect(result).toMatch(/\d{1,2}:\d{2}\s?(AM|PM)/i)
  })
})
