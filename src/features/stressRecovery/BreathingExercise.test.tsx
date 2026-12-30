// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import BreathingExercise from './BreathingExercise'
import { BREATHING_ROUNDS } from './breathingPhases'

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

function tick(seconds: number) {
  for (let i = 0; i < seconds; i += 1) {
    act(() => {
      vi.advanceTimersByTime(1000)
    })
  }
}

describe('BreathingExercise', () => {
  it('moves through in/out phases and finishes after six rounds (one minute)', () => {
    render(<BreathingExercise />)
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(screen.getByText('Breathe in')).toBeTruthy()
    expect(screen.getByText(`· Round 1 of ${BREATHING_ROUNDS}`, { exact: false })).toBeTruthy()
    tick(4)
    expect(screen.getByText('Breathe out')).toBeTruthy()
    tick(6)
    expect(screen.getByText('Breathe in')).toBeTruthy()
    expect(screen.getByText(/Round 2 of 6/)).toBeTruthy()
    tick(50)
    expect(screen.getByText('Done. Notice how you feel.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Start again' })).toBeTruthy()
  })

  it('can be stopped at any time', () => {
    render(<BreathingExercise />)
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    tick(2)
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }))
    expect(screen.getByText('Ready when you are')).toBeTruthy()
  })

  it('includes the safety note', () => {
    render(<BreathingExercise />)
    expect(screen.getByText(/stop if you feel dizzy or unwell/)).toBeTruthy()
  })
})
