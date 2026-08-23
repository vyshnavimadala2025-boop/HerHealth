// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'

/**
 * Scoped to jsdom via the file-level pragma, matching AdminPlansPage.test.tsx's
 * exact convention. Assertion style (toBeTruthy()/toBeNull(), never
 * toBeInTheDocument()) matches this project's no-jest-dom setup.
 */

const useAdminSubscriptionsMock = vi.fn()
vi.mock('@/features/admin/subscriptions/useAdminSubscriptions', () => ({
  useAdminSubscriptions: () => useAdminSubscriptionsMock(),
}))

const { default: AdminSubscriptionsPage } = await import('@/pages/admin/AdminSubscriptionsPage')

function baseHookReturn(overrides: Partial<ReturnType<typeof useAdminSubscriptionsMock>> = {}) {
  return {
    status: 'ready',
    rows: [],
    totalCount: 0,
    totalPages: 1,
    page: 1,
    setPage: vi.fn(),
    searchInput: '',
    setSearchInput: vi.fn(),
    statusFilter: 'all',
    setStatusFilter: vi.fn(),
    providerFilter: 'all',
    setProviderFilter: vi.fn(),
    sort: 'newest',
    setSort: vi.fn(),
    pageSize: 25,
    refresh: vi.fn(),
    ...overrides,
  }
}

beforeEach(() => {
  useAdminSubscriptionsMock.mockReset()
})

afterEach(() => {
  cleanup()
})

const ACTIVE_ROW = {
  userId: 'user-1',
  fullName: 'Jane Doe',
  email: 'jane@example.com',
  planSlug: 'premium',
  planName: 'Premium',
  status: 'active' as const,
  billingInterval: 'monthly' as const,
  provider: 'razorpay' as const,
  providerSubscriptionId: 'sub_123',
  currentPeriodStart: '2026-01-01T00:00:00Z',
  currentPeriodEnd: '2026-02-01T00:00:00Z',
  cancelAtPeriodEnd: false,
  cancelledAt: null,
  updatedAt: '2026-01-15T00:00:00Z',
}

const CANCELLED_ROW = {
  ...ACTIVE_ROW,
  userId: 'user-2',
  fullName: 'John Smith',
  email: 'john@example.com',
  status: 'cancelled' as const,
  cancelAtPeriodEnd: false,
  cancelledAt: '2026-01-10T00:00:00Z',
}

describe('AdminSubscriptionsPage — loading state', () => {
  it('shows a status region and no table', () => {
    useAdminSubscriptionsMock.mockReturnValue(baseHookReturn({ status: 'loading' }))

    render(<AdminSubscriptionsPage />)

    expect(screen.getByRole('status')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })
})

describe('AdminSubscriptionsPage — error state', () => {
  it('shows an error message and a working retry that calls refresh', () => {
    const refresh = vi.fn()
    useAdminSubscriptionsMock.mockReturnValue(baseHookReturn({ status: 'error', refresh }))

    render(<AdminSubscriptionsPage />)

    expect(screen.getByRole('alert')).toBeTruthy()
    screen.getByRole('button', { name: /try again/i }).click()
    expect(refresh).toHaveBeenCalledTimes(1)
  })
})

describe('AdminSubscriptionsPage — empty state', () => {
  it('shows the empty-state message when ready with zero rows', () => {
    useAdminSubscriptionsMock.mockReturnValue(baseHookReturn({ status: 'ready', rows: [] }))

    render(<AdminSubscriptionsPage />)

    expect(screen.getByText('No subscriptions found')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })
})

describe('AdminSubscriptionsPage — ready state with rows', () => {
  it('renders each row with user, plan, status, provider, and cancellation state', () => {
    useAdminSubscriptionsMock.mockReturnValue(
      baseHookReturn({ status: 'ready', rows: [ACTIVE_ROW, CANCELLED_ROW], totalCount: 2 }),
    )

    render(<AdminSubscriptionsPage />)

    const table = screen.getByRole('table')
    expect(table).toBeTruthy()
    expect(within(table).getByText('Jane Doe')).toBeTruthy()
    expect(within(table).getByText('jane@example.com')).toBeTruthy()
    expect(within(table).getByText('John Smith')).toBeTruthy()
    expect(within(table).getByText('Active')).toBeTruthy()
    expect(within(table).getByText('Cancelled')).toBeTruthy()
    expect(within(table).getByText('Cancelled 10 Jan 2026')).toBeTruthy()
    expect(within(table).getAllByText('Razorpay').length).toBe(2)
  })

  it('shows the pagination range/controls when results exist', () => {
    useAdminSubscriptionsMock.mockReturnValue(
      baseHookReturn({ status: 'ready', rows: [ACTIVE_ROW], totalCount: 1, page: 1, totalPages: 1 }),
    )

    render(<AdminSubscriptionsPage />)

    expect(screen.getByText('Showing 1–1 of 1')).toBeTruthy()
  })
})

describe('AdminSubscriptionsPage — READ-ONLY: no mutation affordance exists anywhere on this page', () => {
  it('renders no button whose name suggests activating, cancelling, editing, or refunding a subscription', () => {
    useAdminSubscriptionsMock.mockReturnValue(
      baseHookReturn({ status: 'ready', rows: [ACTIVE_ROW, CANCELLED_ROW], totalCount: 2 }),
    )

    render(<AdminSubscriptionsPage />)

    const buttons = screen.getAllByRole('button').map((button) => button.textContent?.toLowerCase() ?? '')
    for (const label of buttons) {
      expect(label).not.toMatch(/activate|cancel subscription|edit|refund|extend|grant|revoke/)
    }
  })
})
