// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import MoodCalendar from './MoodCalendar'
import { getLocalDateString } from './types'

const getCheckInsInRange = vi.hoisted(() => vi.fn())
vi.mock('@/features/checkins/checkinService', () => ({ getCheckInsInRange }))
vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }))

afterEach(cleanup)

describe('MoodCalendar', () => {
  it("describes each day's mood in text and leaves days without check-ins blank", async () => {
    const today = getLocalDateString()
    getCheckInsInRange.mockResolvedValue([
      { id: 'c', checkinDate: today, mood: 'good', energyLevel: 'moderate', wellbeing: 'feeling_well', note: null, createdAt: '', updatedAt: '' },
    ])
    render(<MoodCalendar />)
    expect(await screen.findByText(/: mood Good$/)).toBeTruthy()
    expect(screen.getAllByText(/: no check-in$/).length).toBeGreaterThan(0)
    expect(getCheckInsInRange).toHaveBeenCalledWith('u1', { startDate: `${today.slice(0, 7)}-01`, endDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) })
  })

  it('shows an error with retry when loading fails', async () => {
    getCheckInsInRange.mockRejectedValue(new Error('x'))
    render(<MoodCalendar />)
    expect((await screen.findByRole('alert')).textContent).toMatch(/couldn't load your check-ins/)
  })
})
