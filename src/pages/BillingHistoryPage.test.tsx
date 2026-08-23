// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

/**
 * Scoped to jsdom via the file-level pragma, matching
 * AdminSubscriptionsPage.test.tsx/RequireEntitlement.test.tsx's exact
 * conventions. Wrapped in MemoryRouter because this page renders a
 * react-router <Link> (RequireEntitlement.test.tsx established this
 * pattern first). Assertion style: toBeTruthy()/toBeNull(), no jest-dom.
 */

const useBillingHistoryMock = vi.fn()
vi.mock('@/features/subscription/useBillingHistory', () => ({
  useBillingHistory: () => useBillingHistoryMock(),
}))

const useSubscriptionMock = vi.fn()
vi.mock('@/features/subscription/useSubscription', () => ({
  useSubscription: () => useSubscriptionMock(),
}))

const { default: BillingHistoryPage } = await import('@/pages/BillingHistoryPage')

function baseBillingHistoryReturn(overrides: Partial<ReturnType<typeof useBillingHistoryMock>> = {}) {
  return {
    status: 'ready',
    rows: [],
    totalCount: 0,
    totalPages: 1,
    page: 1,
    setPage: vi.fn(),
    pageSize: 25,
    refresh: vi.fn(),
    ...overrides,
  }
}

function baseSubscriptionReturn(overrides: Partial<ReturnType<typeof useSubscriptionMock>> = {}) {
  return {
    subscription: { status: 'free', billingInterval: null, cancelAtPeriodEnd: false, currentPeriodEnd: null },
    status: 'ready',
    planId: 'free',
    plan: { name: 'Free' },
    hasActiveAccess: true,
    hasPendingCheckout: false,
    hasFeature: () => false,
    getLimit: () => undefined,
    refresh: vi.fn(),
    ...overrides,
  }
}

function renderPage() {
  return render(
    <MemoryRouter>
      <BillingHistoryPage />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  useBillingHistoryMock.mockReset()
  useSubscriptionMock.mockReset()
  useSubscriptionMock.mockReturnValue(baseSubscriptionReturn())
})

afterEach(() => {
  cleanup()
})

describe('BillingHistoryPage — loading state', () => {
  it('shows a status region and no table', () => {
    useBillingHistoryMock.mockReturnValue(baseBillingHistoryReturn({ status: 'loading' }))
    renderPage()
    expect(screen.getByRole('status')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })
})

describe('BillingHistoryPage — error state', () => {
  it('shows an error message and a working retry that calls refresh', () => {
    const refresh = vi.fn()
    useBillingHistoryMock.mockReturnValue(baseBillingHistoryReturn({ status: 'error', refresh }))
    renderPage()
    expect(screen.getByRole('alert')).toBeTruthy()
    screen.getByRole('button', { name: /try again/i }).click()
    expect(refresh).toHaveBeenCalledTimes(1)
  })
})

describe('BillingHistoryPage — empty state', () => {
  it('shows the empty-state message when ready with zero rows', () => {
    useBillingHistoryMock.mockReturnValue(baseBillingHistoryReturn({ status: 'ready', rows: [] }))
    renderPage()
    expect(screen.getByText('No billing history yet')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })
})

describe('BillingHistoryPage — ready state with rows', () => {
  const ROWS = [
    { eventType: 'payment_verified', occurredAt: '2026-01-01T00:00:00Z', providerPaymentId: 'pay_abc123' },
    { eventType: 'subscription.charged', occurredAt: '2026-02-01T00:00:00Z', providerPaymentId: null },
  ]

  it('renders each row with a curated label, never the raw event_type string', () => {
    useBillingHistoryMock.mockReturnValue(baseBillingHistoryReturn({ status: 'ready', rows: ROWS, totalCount: 2 }))
    renderPage()

    const table = screen.getByRole('table')
    expect(table).toBeTruthy()
    expect(screen.getByText('Payment verified')).toBeTruthy()
    expect(screen.getByText('Payment charged')).toBeTruthy()
    expect(screen.queryByText('payment_verified')).toBeNull()
    expect(screen.queryByText('subscription.charged')).toBeNull()
  })

  it('shows the payment reference only for the row that has one', () => {
    useBillingHistoryMock.mockReturnValue(baseBillingHistoryReturn({ status: 'ready', rows: ROWS, totalCount: 2 }))
    renderPage()
    expect(screen.getByText(/Reference: pay_abc123/)).toBeTruthy()
  })

  it('never displays an amount or currency anywhere on the page', () => {
    useBillingHistoryMock.mockReturnValue(baseBillingHistoryReturn({ status: 'ready', rows: ROWS, totalCount: 2 }))
    renderPage()
    expect(screen.queryByText(/\$\d/)).toBeNull()
    expect(screen.queryByText(/USD|INR/)).toBeNull()
  })

  it('shows the pagination range when results exist', () => {
    useBillingHistoryMock.mockReturnValue(
      baseBillingHistoryReturn({ status: 'ready', rows: [ROWS[0]], totalCount: 1, page: 1, totalPages: 1 }),
    )
    renderPage()
    expect(screen.getByText('Showing 1–1 of 1')).toBeTruthy()
  })
})

describe('BillingHistoryPage — current subscription summary', () => {
  it('shows the current plan name from useSubscription, not a new fetch', () => {
    useSubscriptionMock.mockReturnValue(
      baseSubscriptionReturn({
        subscription: { status: 'active', billingInterval: 'monthly', cancelAtPeriodEnd: false, currentPeriodEnd: null },
        planId: 'premium',
        plan: { name: 'Premium' },
      }),
    )
    useBillingHistoryMock.mockReturnValue(baseBillingHistoryReturn({ status: 'ready', rows: [] }))
    renderPage()
    expect(screen.getByText(/Premium/)).toBeTruthy()
  })
})

describe('BillingHistoryPage — READ-ONLY: no mutation affordance exists anywhere on this page', () => {
  it('renders no button whose name suggests activating, cancelling, editing, or granting a subscription', () => {
    useBillingHistoryMock.mockReturnValue(
      baseBillingHistoryReturn({
        status: 'ready',
        rows: [{ eventType: 'payment_verified', occurredAt: '2026-01-01T00:00:00Z', providerPaymentId: 'pay_abc123' }],
        totalCount: 1,
      }),
    )
    renderPage()

    const buttons = screen.getAllByRole('button').map((button) => button.textContent?.toLowerCase() ?? '')
    for (const label of buttons) {
      expect(label).not.toMatch(/activate|cancel subscription|edit|refund|extend|grant|revoke/)
    }
  })
})
