// @vitest-environment jsdom
import { act } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

/**
 * Uses the REAL baselineStore/consent modules (not mocked) so the
 * localStorage assertions below prove the actual Stage 7A (P1-2)
 * shared-device invariant end-to-end — "after logout, the previous user's
 * Interaction Intelligence local data is gone" — rather than merely that a
 * function was called. Only the external boundaries (Supabase auth,
 * toast, routing) are mocked.
 */

const signOutMock = vi.fn()
vi.mock('@/features/auth/authService', () => ({
  signOut: () => signOutMock(),
}))

const toastSuccessMock = vi.fn()
const toastErrorMock = vi.fn()
vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccessMock(...args),
    error: (...args: unknown[]) => toastErrorMock(...args),
  },
}))

const navigateMock = vi.fn()
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => navigateMock }
})

const { useLogout } = await import('@/features/auth/useLogout')
const { recordSessionSummary, getBaselineSummary } = await import('@/features/interactionIntelligence/baselineStore')
const { setInteractionIntelligenceEnabled, isInteractionIntelligenceEnabled } = await import(
  '@/features/interactionIntelligence/consent'
)

function renderUseLogout() {
  return renderHook(() => useLogout(), {
    wrapper: ({ children }) => <MemoryRouter>{children}</MemoryRouter>,
  })
}

function sampleSummary() {
  return { medianDwellMs: 80, medianFlightMs: 100, dwellVariability: 0.1, flightVariability: 0.1, consistency: 90, sampleCount: 10 }
}

beforeEach(() => {
  signOutMock.mockReset()
  toastSuccessMock.mockReset()
  toastErrorMock.mockReset()
  navigateMock.mockReset()
  window.localStorage.clear()
})

describe('useLogout — existing behavior preserved', () => {
  it('performs the Supabase auth logout, shows the success toast, and navigates to /login', async () => {
    signOutMock.mockResolvedValue(undefined)
    const { result } = renderUseLogout()

    await act(async () => {
      await result.current.logout()
    })

    expect(signOutMock).toHaveBeenCalledTimes(1)
    expect(toastSuccessMock).toHaveBeenCalledWith('You have been logged out.')
    expect(navigateMock).toHaveBeenCalledWith('/login', { replace: true })
  })

  it('shows an error toast and does not navigate when signOut fails', async () => {
    signOutMock.mockRejectedValue(new Error('network error'))
    const { result } = renderUseLogout()

    await act(async () => {
      await result.current.logout()
    })

    expect(toastErrorMock).toHaveBeenCalledWith('network error')
    expect(navigateMock).not.toHaveBeenCalled()
  })
})

describe('useLogout — Stage 7A (P1-2): shared-device Interaction Intelligence cleanup', () => {
  it('clears a previously-recorded baseline on successful logout', async () => {
    recordSessionSummary(sampleSummary())
    expect(getBaselineSummary().sessionCount).toBe(1)

    signOutMock.mockResolvedValue(undefined)
    const { result } = renderUseLogout()
    await act(async () => {
      await result.current.logout()
    })

    expect(getBaselineSummary().sessionCount).toBe(0)
    expect(getBaselineSummary().status).toBe('no-data')
  })

  it('clears Interaction Intelligence consent on successful logout', async () => {
    setInteractionIntelligenceEnabled(true)
    expect(isInteractionIntelligenceEnabled()).toBe(true)

    signOutMock.mockResolvedValue(undefined)
    const { result } = renderUseLogout()
    await act(async () => {
      await result.current.logout()
    })

    expect(isInteractionIntelligenceEnabled()).toBe(false)
  })

  it('SHARED DEVICE: after logout, a "new" hook instance (simulating User B) sees no trace of the previous user\'s data', async () => {
    recordSessionSummary(sampleSummary())
    setInteractionIntelligenceEnabled(true)

    signOutMock.mockResolvedValue(undefined)
    const { result } = renderUseLogout()
    await act(async () => {
      await result.current.logout()
    })

    // Re-reads storage fresh, exactly as a subsequent login on the same
    // device/browser would.
    expect(getBaselineSummary()).toMatchObject({ status: 'no-data', sessionCount: 0 })
    expect(isInteractionIntelligenceEnabled()).toBe(false)
  })

  it('does not clear unrelated localStorage keys', async () => {
    window.localStorage.setItem('some-unrelated-app-key', 'keep-me')
    recordSessionSummary(sampleSummary())

    signOutMock.mockResolvedValue(undefined)
    const { result } = renderUseLogout()
    await act(async () => {
      await result.current.logout()
    })

    expect(window.localStorage.getItem('some-unrelated-app-key')).toBe('keep-me')
  })

  it('does NOT clear local data when signOut itself fails — a still-logged-in user\'s own state is untouched', async () => {
    recordSessionSummary(sampleSummary())
    setInteractionIntelligenceEnabled(true)
    signOutMock.mockRejectedValue(new Error('network error'))

    const { result } = renderUseLogout()
    await act(async () => {
      await result.current.logout()
    })

    expect(getBaselineSummary().sessionCount).toBe(1)
    expect(isInteractionIntelligenceEnabled()).toBe(true)
  })

  it('cleanup is safe when no Interaction Intelligence data was ever recorded', async () => {
    signOutMock.mockResolvedValue(undefined)
    const { result } = renderUseLogout()

    await act(async () => {
      await result.current.logout()
    })

    expect(toastSuccessMock).toHaveBeenCalledWith('You have been logged out.')
    expect(navigateMock).toHaveBeenCalledWith('/login', { replace: true })
  })
})
