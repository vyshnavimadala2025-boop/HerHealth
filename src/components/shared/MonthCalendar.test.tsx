// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import MonthCalendar from './MonthCalendar'
import { monthEnd, monthGrid, monthStart, shiftMonth } from './monthCalendarUtils'

afterEach(cleanup)

describe('month helpers', () => {
  it('builds Monday-first weeks with padding', () => {
    const weeks = monthGrid('2026-12-01') // 1 Dec 2026 is a Tuesday
    expect(weeks[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'])
    expect(weeks.flat().filter(Boolean)).toHaveLength(31)
    expect(weeks.every((week) => week.length === 7)).toBe(true)
  })

  it('handles leap-year February and year boundaries', () => {
    expect(monthEnd('2028-02-01')).toBe('2028-02-29')
    expect(shiftMonth('2026-12-01', 1)).toBe('2027-01-01')
    expect(shiftMonth('2027-01-01', -1)).toBe('2026-12-01')
    expect(monthStart('2026-12-30')).toBe('2026-12-01')
  })
})

describe('MonthCalendar', () => {
  it('renders a captioned table with per-day descriptions and marks today', () => {
    const onNext = vi.fn()
    render(
      <MonthCalendar
        month="2026-12-01"
        today="2026-12-30"
        caption="Mood from daily check-ins"
        renderDay={(date) => ({ description: `${date}: no check-in` })}
        onPrevious={() => {}}
        onNext={onNext}
        canGoNext={false}
      />,
    )
    expect(screen.getByRole('table', { name: /Mood from daily check-ins, December 2026/ })).toBeTruthy()
    expect(screen.getAllByRole('columnheader')).toHaveLength(7)
    expect(screen.getByText('2026-12-30: no check-in').closest('td')?.getAttribute('aria-current')).toBe('date')
    const next = screen.getByRole('button', { name: 'Next month' }) as HTMLButtonElement
    expect(next.disabled).toBe(true)
    fireEvent.click(next)
    expect(onNext).not.toHaveBeenCalled()
  })
})
