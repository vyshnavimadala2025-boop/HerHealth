// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import PlanCard from '@/features/subscription/PlanCard'
import type { SubscriptionPlan } from '@/features/subscription/subscriptionPlans'

/**
 * Stage 6E-3 — covers the new processingLabel prop (the "Verifying your
 * payment…" state) alongside baseline rendering. Same jsdom pragma /
 * testing-library conventions as AdminSubscriptionsPage.test.tsx.
 */

afterEach(() => {
  cleanup()
})

const PREMIUM_PLAN: SubscriptionPlan = {
  uuid: 'plan-premium-uuid',
  slug: 'premium',
  name: 'Premium',
  description: 'Deeper intelligence',
  monthlyPrice: 999,
  yearlyPrice: 9999,
  currency: 'USD',
  displayOrder: 2,
  isActive: true,
  features: [],
  limits: {},
  tagline: 'Deeper SIRILA intelligence',
  ctaLabel: 'Start Premium',
  highlighted: true,
}

describe('PlanCard', () => {
  it('renders the plan ctaLabel when idle', () => {
    render(
      <PlanCard plan={PREMIUM_PLAN} billingInterval="monthly" isCurrentPlan={false} isProcessing={false} onSelect={vi.fn()} />,
    )
    expect(screen.getByRole('button', { name: /start premium/i })).toBeTruthy()
  })

  it('still renders ctaLabel while processing if no processingLabel is given', () => {
    render(
      <PlanCard plan={PREMIUM_PLAN} billingInterval="monthly" isCurrentPlan={false} isProcessing={true} onSelect={vi.fn()} />,
    )
    expect(screen.getByRole('button', { name: /start premium/i })).toBeTruthy()
  })

  it('Stage 6E-3: shows processingLabel instead of ctaLabel while processing', () => {
    render(
      <PlanCard
        plan={PREMIUM_PLAN}
        billingInterval="monthly"
        isCurrentPlan={false}
        isProcessing={true}
        processingLabel="Verifying your payment…"
        onSelect={vi.fn()}
      />,
    )
    expect(screen.getByRole('button', { name: /verifying your payment/i })).toBeTruthy()
    expect(screen.queryByText('Start Premium')).toBeNull()
  })

  it('ignores processingLabel when not actually processing', () => {
    render(
      <PlanCard
        plan={PREMIUM_PLAN}
        billingInterval="monthly"
        isCurrentPlan={false}
        isProcessing={false}
        processingLabel="Verifying your payment…"
        onSelect={vi.fn()}
      />,
    )
    expect(screen.getByRole('button', { name: /start premium/i })).toBeTruthy()
  })

  it('shows a disabled "Current plan" button, ignoring processing/processingLabel entirely', () => {
    render(
      <PlanCard
        plan={PREMIUM_PLAN}
        billingInterval="monthly"
        isCurrentPlan={true}
        isProcessing={true}
        processingLabel="Verifying your payment…"
        onSelect={vi.fn()}
      />,
    )
    const button = screen.getByRole('button', { name: /current plan/i })
    expect(button).toBeTruthy()
    expect((button as HTMLButtonElement).disabled).toBe(true)
  })
})
