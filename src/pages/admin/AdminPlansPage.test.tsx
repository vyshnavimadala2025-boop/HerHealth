// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'

/**
 * Scoped to jsdom via the file-level pragma, same reasoning as
 * ErrorBoundary.test.tsx / usePlans.test.ts / RequireEntitlement.test.tsx.
 * This is the first UI test for any admin page in this codebase (confirmed
 * during the Stage 5 audit: zero *.test.tsx files exist for the other 8
 * admin pages) — scoped deliberately to the core list states (loading/
 * error/empty/ready) rather than every mutation flow, matching "tests
 * throughout, not postponed" without inventing a full form/dialog-testing
 * harness this codebase has no other precedent for.
 */

const useAdminPlansMock = vi.fn()
vi.mock('@/features/admin/plans/useAdminPlans', () => ({
  useAdminPlans: () => useAdminPlansMock(),
}))

// PlanEntitlementsSheet does its own data fetching on open — irrelevant to
// the list-page states under test here, and both sheets stay closed
// (plan={null}) for every case below, so no further mocking is needed for
// them to render safely.

const { default: AdminPlansPage } = await import('@/pages/admin/AdminPlansPage')

function baseHookReturn(overrides: Partial<ReturnType<typeof useAdminPlansMock>> = {}) {
  return {
    status: 'ready',
    plans: [],
    create: vi.fn(),
    update: vi.fn(),
    setActive: vi.fn(),
    refresh: vi.fn(),
    ...overrides,
  }
}

beforeEach(() => {
  useAdminPlansMock.mockReset()
})

afterEach(() => {
  cleanup()
})

const FREE_PLAN = {
  id: 'plan-free',
  name: 'Free',
  slug: 'free',
  description: 'Essential wellness',
  monthlyPrice: 0,
  yearlyPrice: 0,
  currency: 'USD',
  trialDays: null,
  displayOrder: 0,
  isActive: true,
  entitlementCount: 4,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
}

const PREMIUM_PLAN = {
  ...FREE_PLAN,
  id: 'plan-premium',
  name: 'Premium',
  slug: 'premium',
  monthlyPrice: 9.99,
  yearlyPrice: 89,
  isActive: false,
  entitlementCount: 8,
}

describe('AdminPlansPage — loading state', () => {
  it('shows a status region and no table', () => {
    useAdminPlansMock.mockReturnValue(baseHookReturn({ status: 'loading' }))

    render(<AdminPlansPage />)

    expect(screen.getByRole('status')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })
})

describe('AdminPlansPage — error state', () => {
  it('shows an error message and a working retry that calls refresh', () => {
    const refresh = vi.fn()
    useAdminPlansMock.mockReturnValue(baseHookReturn({ status: 'error', refresh }))

    render(<AdminPlansPage />)

    expect(screen.getByRole('alert')).toBeTruthy()
    screen.getByRole('button', { name: /try again/i }).click()
    expect(refresh).toHaveBeenCalledTimes(1)
  })
})

describe('AdminPlansPage — empty state', () => {
  it('shows the empty-state message when ready with zero plans', () => {
    useAdminPlansMock.mockReturnValue(baseHookReturn({ status: 'ready', plans: [] }))

    render(<AdminPlansPage />)

    expect(screen.getByText('No plans yet')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })
})

describe('AdminPlansPage — ready state with plans', () => {
  it('renders every plan as a table row with its name, slug, and status', () => {
    useAdminPlansMock.mockReturnValue(baseHookReturn({ status: 'ready', plans: [FREE_PLAN, PREMIUM_PLAN] }))

    render(<AdminPlansPage />)

    expect(screen.getByRole('table')).toBeTruthy()
    expect(screen.getByText('Free')).toBeTruthy()
    expect(screen.getByText('free')).toBeTruthy()
    expect(screen.getByText('Premium')).toBeTruthy()
    expect(screen.getByText('premium')).toBeTruthy()
    expect(screen.getByText('Active')).toBeTruthy()
    expect(screen.getByText('Inactive')).toBeTruthy()
  })

  it('shows a Deactivate action for an active plan and an Activate action for an inactive one', () => {
    useAdminPlansMock.mockReturnValue(baseHookReturn({ status: 'ready', plans: [FREE_PLAN, PREMIUM_PLAN] }))

    render(<AdminPlansPage />)

    expect(screen.getByRole('button', { name: 'Deactivate' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Activate' })).toBeTruthy()
  })

  it('has a Create plan action', () => {
    useAdminPlansMock.mockReturnValue(baseHookReturn({ status: 'ready', plans: [FREE_PLAN] }))

    render(<AdminPlansPage />)

    expect(screen.getByRole('button', { name: /create plan/i })).toBeTruthy()
  })
})
