import { calculateCycleLength, calculateEstimatedNextPeriod, calculatePeriodDuration } from './cycleCalculations'
import { diffInCalendarDays, addDays, isValidDateString } from './types'

describe('diffInCalendarDays', () => {
  it('computes a normal same-month difference', () => {
    expect(diffInCalendarDays('2026-08-15', '2026-08-01')).toBe(14)
  })

  it('handles a month boundary', () => {
    expect(diffInCalendarDays('2026-09-03', '2026-08-28')).toBe(6)
  })

  it('handles a year boundary', () => {
    expect(diffInCalendarDays('2027-01-05', '2026-12-29')).toBe(7)
  })

  it('handles a leap-year February correctly', () => {
    // 2028 is a leap year — Feb has 29 days.
    expect(diffInCalendarDays('2028-03-01', '2028-02-28')).toBe(2)
  })

  it('returns 0 for the same date', () => {
    expect(diffInCalendarDays('2026-08-30', '2026-08-30')).toBe(0)
  })
})

describe('addDays', () => {
  it('adds days within the same month', () => {
    expect(addDays('2026-08-01', 5)).toBe('2026-08-06')
  })

  it('rolls over a month boundary', () => {
    expect(addDays('2026-08-28', 6)).toBe('2026-09-03')
  })

  it('rolls over a year boundary', () => {
    expect(addDays('2026-12-29', 7)).toBe('2027-01-05')
  })

  it('rolls into a leap-year February 29th correctly', () => {
    expect(addDays('2028-02-27', 2)).toBe('2028-02-29')
  })

  it('subtracts days with a negative offset', () => {
    expect(addDays('2026-09-03', -6)).toBe('2026-08-28')
  })
})

describe('isValidDateString', () => {
  it('accepts a valid date', () => {
    expect(isValidDateString('2026-08-30')).toBe(true)
  })

  it('rejects an impossible calendar date (Feb 30)', () => {
    expect(isValidDateString('2026-02-30')).toBe(false)
  })

  it('rejects a non-leap-year Feb 29', () => {
    expect(isValidDateString('2026-02-29')).toBe(false)
  })

  it('accepts a leap-year Feb 29', () => {
    expect(isValidDateString('2028-02-29')).toBe(true)
  })

  it('rejects malformed input', () => {
    expect(isValidDateString('30-08-2026')).toBe(false)
    expect(isValidDateString('2026/08/30')).toBe(false)
    expect(isValidDateString('not a date')).toBe(false)
  })
})

describe('calculateCycleLength', () => {
  it('returns null with fewer than two distinct dates', () => {
    expect(calculateCycleLength([])).toBeNull()
    expect(calculateCycleLength(['2026-08-01'])).toBeNull()
  })

  it('computes the average interval across consecutive start dates (newest first)', () => {
    // 28-day intervals: Aug 1 -> Jul 4 -> Jun 6
    expect(calculateCycleLength(['2026-08-01', '2026-07-04', '2026-06-06'])).toBe(28)
  })

  it('ignores duplicate consecutive dates', () => {
    expect(calculateCycleLength(['2026-08-01', '2026-08-01', '2026-07-04'])).toBe(28)
  })

  it('caps at the 6 most recent intervals, ignoring an older outlier interval entirely', () => {
    // 7 dates with consistent 28-day gaps (indices 0-6) give exactly 6
    // intervals — MAX_INTERVALS. An 8th, far-older date is appended: since
    // intervalCount = min(7, 6) = 6, the pair involving index 7 is never
    // computed at all, so its value (however skewed) cannot affect the
    // average — proving the cap actually excludes it, not just de-weights it.
    const dates = [
      '2026-08-01',
      '2026-07-04',
      '2026-06-06',
      '2026-05-09',
      '2026-04-11',
      '2026-03-14',
      '2026-02-14',
      '2020-01-01',
    ]
    expect(calculateCycleLength(dates)).toBe(28)
  })
})

describe('calculateEstimatedNextPeriod', () => {
  it('returns null when either input is missing', () => {
    expect(calculateEstimatedNextPeriod(null, 28)).toBeNull()
    expect(calculateEstimatedNextPeriod('2026-08-01', null)).toBeNull()
  })

  it('adds the cycle length to the most recent start date', () => {
    expect(calculateEstimatedNextPeriod('2026-08-01', 28)).toBe('2026-08-29')
  })

  it('rolls over a month/year boundary correctly', () => {
    expect(calculateEstimatedNextPeriod('2026-12-10', 28)).toBe('2027-01-07')
  })
})

describe('calculatePeriodDuration', () => {
  it('returns null with no end date', () => {
    expect(calculatePeriodDuration('2026-08-01', null)).toBeNull()
  })

  it('is inclusive of both start and end day', () => {
    expect(calculatePeriodDuration('2026-08-01', '2026-08-05')).toBe(5)
  })

  it('handles a single-day period', () => {
    expect(calculatePeriodDuration('2026-08-01', '2026-08-01')).toBe(1)
  })
})
