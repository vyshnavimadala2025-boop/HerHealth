// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'

/**
 * Scoped to jsdom via the file-level pragma only, same reasoning as
 * ErrorBoundary.test.tsx (the one other file in this project that opts
 * into jsdom) — renderHook needs a DOM-shaped environment even though this
 * hook renders no visible markup itself.
 */

const useAuthMock = vi.fn()
vi.mock('@/features/auth/useAuth', () => ({
  useAuth: () => useAuthMock(),
}))

const getPlansMock = vi.fn()
vi.mock('@/features/subscription/plansService', () => ({
  getPlans: () => getPlansMock(),
}))

const { usePlans } = await import('@/features/subscription/usePlans')

beforeEach(() => {
  useAuthMock.mockReset()
  getPlansMock.mockReset()
})

describe('usePlans', () => {
  it('does not fetch when there is no authenticated user', () => {
    useAuthMock.mockReturnValue({ user: null })

    const { result } = renderHook(() => usePlans())

    expect(result.current.status).toBe('loading')
    expect(result.current.plans).toEqual([])
    expect(getPlansMock).not.toHaveBeenCalled()
  })

  it('fetches plans and merges presentation copy once a user is present', async () => {
    useAuthMock.mockReturnValue({ user: { id: 'user-1' } })
    getPlansMock.mockResolvedValue([
      {
        uuid: 'u-free',
        slug: 'free',
        name: 'Free',
        description: null,
        monthlyPrice: 0,
        yearlyPrice: 0,
        currency: 'USD',
        displayOrder: 0,
        isActive: true,
        features: [],
        limits: {},
      },
    ])

    const { result } = renderHook(() => usePlans())

    await waitFor(() => expect(result.current.status).toBe('ready'))

    expect(result.current.plans).toEqual([
      expect.objectContaining({
        uuid: 'u-free',
        slug: 'free',
        tagline: 'Essential wellness',
        ctaLabel: 'Continue Free',
        highlighted: false,
      }),
    ])
  })

  it('sets status to error when the fetch fails, without throwing', async () => {
    useAuthMock.mockReturnValue({ user: { id: 'user-1' } })
    getPlansMock.mockRejectedValue(new Error('boom'))

    const { result } = renderHook(() => usePlans())

    await waitFor(() => expect(result.current.status).toBe('error'))
  })

  it('refresh() re-invokes getPlans', async () => {
    useAuthMock.mockReturnValue({ user: { id: 'user-1' } })
    getPlansMock.mockResolvedValue([])

    const { result } = renderHook(() => usePlans())
    await waitFor(() => expect(result.current.status).toBe('ready'))

    getPlansMock.mockClear()
    result.current.refresh()

    await waitFor(() => expect(getPlansMock).toHaveBeenCalledTimes(1))
  })
})
