// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import HowThisWorks from './HowThisWorks'
import NotEnoughData from './NotEnoughData'
import ErrorState from './ErrorState'
import PageHeader from './PageHeader'

afterEach(() => cleanup())

describe('HowThisWorks', () => {
  it('is a native, collapsed-by-default disclosure', () => {
    render(
      <HowThisWorks summary="How this score is calculated">
        <p>Average of your entries.</p>
      </HowThisWorks>,
    )
    const summary = screen.getByText('How this score is calculated').closest('summary')
    expect(summary).not.toBeNull()
    const details = summary!.closest('details')!
    expect(details.open).toBe(false)
    expect(details.textContent).toContain('Average of your entries.')
  })
})

describe('NotEnoughData', () => {
  it('reports real progress toward the threshold', () => {
    render(<NotEnoughData title="Cycle variability" have={1} need={3} unit="cycles" />)
    const bar = screen.getByRole('progressbar', { name: '1 of 3 cycles logged' })
    expect(bar.getAttribute('aria-valuenow')).toBe('1')
    expect(bar.getAttribute('aria-valuemax')).toBe('3')
    expect(screen.getByText(/2 more to go/)).toBeTruthy()
  })

  it('clamps values outside the range', () => {
    render(<NotEnoughData title="x" have={5} need={3} unit="nights" />)
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('3')
  })
})

describe('ErrorState', () => {
  it('announces the failure and offers a retry', () => {
    const onRetry = vi.fn()
    render(<ErrorState message="We couldn't load your sleep entries." onRetry={onRetry} />)
    expect(screen.getByRole('alert').textContent).toContain("We couldn't load your sleep entries.")
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('omits the retry button when no handler is given', () => {
    render(<ErrorState message="Failed." />)
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('PageHeader', () => {
  it('shows what the page uses when given', () => {
    render(<PageHeader title="Sleep Tracker" uses="The nights you log." />)
    expect(screen.getByRole('heading', { level: 1, name: 'Sleep Tracker' })).toBeTruthy()
    expect(screen.getByText('The nights you log.')).toBeTruthy()
  })
})
