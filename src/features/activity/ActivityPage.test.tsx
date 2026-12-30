// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ActivityPage from '@/pages/ActivityPage'
import { getLocalDateString } from '@/features/periods/dateUtils'

const service = vi.hoisted(() => ({
  getActivityDays: vi.fn(),
  getHydrationDays: vi.fn(),
  getMovementGoal: vi.fn(),
  saveManualActivity: vi.fn(),
  saveMovementGoal: vi.fn(),
  saveHydration: vi.fn(),
}))

vi.mock('@/features/activity/activityService', () => service)
vi.mock('@/features/auth/useAuth', () => ({
  useAuth: () => ({ status: 'authenticated', user: { id: 'u1', email: 'member@example.test' } }),
}))

const today = getLocalDateString()

function renderPage() {
  return render(
    <MemoryRouter>
      <ActivityPage />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  for (const fn of Object.values(service)) fn.mockReset()
  service.getActivityDays.mockResolvedValue([])
  service.getHydrationDays.mockResolvedValue([])
  service.getMovementGoal.mockResolvedValue(null)
})
afterEach(cleanup)

describe('ActivityPage', () => {
  it('shows the development-preview note and one main landmark', async () => {
    const { container } = renderPage()
    expect(screen.getByRole('note').textContent).toMatch(/Development preview/)
    expect(container.querySelectorAll('main')).toHaveLength(1)
    await screen.findByText('Today')
  })

  it('loads 30 days of activity and shows the trend card as a dev preview', async () => {
    renderPage()
    await screen.findByText('Your last 30 days')
    expect(screen.getByText(/Development preview of a planned premium feature: Activity trends/)).toBeTruthy()
    expect(screen.getByText('0 of 14 days with steps logged — 14 more to go.')).toBeTruthy()
    const [, since] = service.getActivityDays.mock.calls[0]
    const [, waterSince] = service.getHydrationDays.mock.calls[0]
    expect(Math.round((Date.parse(today) - Date.parse(since)) / 86_400_000)).toBe(29)
    expect(Math.round((Date.parse(today) - Date.parse(waterSince)) / 86_400_000)).toBe(6)
  })

  it('shows dashes, not zeros, when nothing is recorded', async () => {
    renderPage()
    await screen.findByText(/No activity recorded yet today/)
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(3)
    expect(screen.getByText('No steps recorded in the last 7 days.')).toBeTruthy()
    expect(screen.getByText(/Nothing logged yet today/)).toBeTruthy()
  })

  it('labels the source and shows progress toward the goal', async () => {
    service.getActivityDays.mockResolvedValue([
      { id: 'a', activityDate: today, source: 'manual', steps: 3000, distanceM: 2100, activeMinutes: 25, syncedAt: new Date().toISOString() },
    ])
    service.getMovementGoal.mockResolvedValue({ dailySteps: 6000, dailyActiveMinutes: null })
    renderPage()
    await screen.findByText(/Entered by you/)
    expect(screen.getByLabelText('3,000 of 6,000 steps')).toBeTruthy()
    expect(screen.getByText('2.1 km')).toBeTruthy()
  })

  it('shows an honest error with retry when the tables are not available', async () => {
    service.getActivityDays.mockRejectedValue(new Error('missing table'))
    renderPage()
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toMatch(/couldn't load your activity/)
    service.getActivityDays.mockResolvedValue([])
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await screen.findByText('Today')
  })

  it('validates and saves a manual entry', async () => {
    service.saveManualActivity.mockImplementation(async (_user: string, input: { activityDate: string; steps: number | null }) => ({
      id: 'n', activityDate: input.activityDate, source: 'manual', steps: input.steps, distanceM: null, activeMinutes: null, syncedAt: new Date().toISOString(),
    }))
    renderPage()
    await screen.findByText('Add activity')
    fireEvent.click(screen.getByRole('button', { name: 'Save activity' }))
    expect((await screen.findByText('Enter at least one value.')).getAttribute('role')).toBe('alert')
    fireEvent.change(screen.getByLabelText('Steps'), { target: { value: '4500' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save activity' }))
    await waitFor(() => expect(service.saveManualActivity).toHaveBeenCalledWith('u1', { activityDate: today, steps: 4500, distanceM: null, activeMinutes: null }))
    await screen.findByText(/Entered by you/)
  })

  it('adds a glass of water', async () => {
    service.saveHydration.mockResolvedValue(undefined)
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Add a glass' }))
    await waitFor(() => expect(service.saveHydration).toHaveBeenCalledWith('u1', { entryDate: today, glasses: 1, dailyGoalGlasses: null }))
    await screen.findByText('1 of 8 glasses')
  })
})
