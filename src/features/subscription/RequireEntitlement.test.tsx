// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

/**
 * Scoped to jsdom via the file-level pragma, same reasoning as
 * ErrorBoundary.test.tsx / usePlans.test.ts — the only other two files in
 * this project that opt into it. RequireEntitlement is rendered inside a
 * real MemoryRouter (not just renderHook) because its behavior IS the
 * routing decision (Outlet vs. Navigate) — that can't be observed without
 * an actual router context.
 *
 * Assertion style matches ErrorBoundary.test.tsx exactly (toBeTruthy() /
 * toBeNull() on getBy / queryBy query results) — this project has no
 * @testing-library/jest-dom setup, so toBeInTheDocument() is not available.
 */

const useEntitlementsMock = vi.fn()
vi.mock('@/features/subscription/useEntitlements', () => ({
  useEntitlements: () => useEntitlementsMock(),
}))

const { default: RequireEntitlement } = await import('@/features/subscription/RequireEntitlement')

function renderGuard() {
  return render(
    <MemoryRouter initialEntries={['/interaction-intelligence']}>
      <Routes>
        <Route element={<RequireEntitlement feature="interaction_intelligence" />}>
          <Route path="/interaction-intelligence" element={<div>Protected content</div>} />
        </Route>
        <Route path="/subscription" element={<div>Subscription page</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  useEntitlementsMock.mockReset()
})

afterEach(() => {
  cleanup()
})

describe('RequireEntitlement', () => {
  it('loading: shows FullScreenLoader, renders neither the protected content nor the redirect target', () => {
    useEntitlementsMock.mockReturnValue({ status: 'loading', hasFeature: () => false, refresh: vi.fn() })

    renderGuard()

    expect(screen.getByRole('status')).toBeTruthy()
    expect(screen.queryByText('Protected content')).toBeNull()
    expect(screen.queryByText('Subscription page')).toBeNull()
  })

  it('error: shows FullScreenError, and retry calls refresh — an error is never treated as "not entitled"', () => {
    const refresh = vi.fn()
    useEntitlementsMock.mockReturnValue({ status: 'error', hasFeature: () => false, refresh })

    renderGuard()

    expect(screen.getByRole('alert')).toBeTruthy()
    expect(screen.queryByText('Subscription page')).toBeNull()

    screen.getByRole('button', { name: /try again/i }).click()
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('entitled: renders the protected route content (Outlet)', () => {
    useEntitlementsMock.mockReturnValue({
      status: 'ready',
      hasFeature: (feature: string) => feature === 'interaction_intelligence',
      refresh: vi.fn(),
    })

    renderGuard()

    expect(screen.getByText('Protected content')).toBeTruthy()
  })

  it('not entitled: redirects to /subscription instead of rendering the protected route', () => {
    useEntitlementsMock.mockReturnValue({ status: 'ready', hasFeature: () => false, refresh: vi.fn() })

    renderGuard()

    expect(screen.getByText('Subscription page')).toBeTruthy()
    expect(screen.queryByText('Protected content')).toBeNull()
  })

  it('checks the exact feature it was given, not a hardcoded one', () => {
    const hasFeature = vi.fn().mockReturnValue(true)
    useEntitlementsMock.mockReturnValue({ status: 'ready', hasFeature, refresh: vi.fn() })

    renderGuard()

    expect(hasFeature).toHaveBeenCalledWith('interaction_intelligence')
  })
})
