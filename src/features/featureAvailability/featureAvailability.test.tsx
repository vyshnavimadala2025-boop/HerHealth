// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import {
  assertFeatureEnabled,
  FeatureUnavailableError,
  getFeatureAvailability,
  isFeatureEnabled,
  isFeatureVisible,
} from '@/features/featureAvailability/featureAvailability'
import RequireFeature from '@/features/featureAvailability/RequireFeature'
import PaymentsPausedPage from '@/features/featureAvailability/PaymentsPausedPage'
import { getVisibleAdminNavItems } from '@/components/layout/adminNavCatalog'
import { FEATURE_SIRILA_CHAT, SIRILA_CHAT_VISIBLE } from '@/features/aiIntelligence/constants'

/**
 * Locks in the Phase 1 availability decisions against the REAL central
 * config (no mocks): changing any of them should be a deliberate,
 * reviewed edit that also updates this test.
 */

afterEach(() => {
  cleanup()
})

describe('central feature-availability config — current decisions', () => {
  it('Interaction Intelligence is disabled by default', () => {
    expect(getFeatureAvailability('interactionIntelligence')).toBe('disabled')
    expect(isFeatureEnabled('interactionIntelligence')).toBe(false)
    expect(isFeatureVisible('interactionIntelligence')).toBe(false)
  })

  it('payments are paused (hidden, never enabled)', () => {
    expect(getFeatureAvailability('payments')).toBe('paused')
    expect(isFeatureEnabled('payments')).toBe(false)
    expect(isFeatureVisible('payments')).toBe(false)
  })

  it('AI conversation is unavailable: pages visible with an honest state, but not enabled', () => {
    expect(getFeatureAvailability('aiConversation')).toBe('unavailable')
    expect(isFeatureEnabled('aiConversation')).toBe(false)
    expect(isFeatureVisible('aiConversation')).toBe(true)
  })

  it('CareBox is disabled (Stage 2 prototype only; depends on held payments)', () => {
    expect(getFeatureAvailability('carebox')).toBe('disabled')
    expect(isFeatureEnabled('carebox')).toBe(false)
    expect(isFeatureVisible('carebox')).toBe(false)
  })

  it('the AI constants derive from the central config rather than a separate hardcoded flag', () => {
    expect(FEATURE_SIRILA_CHAT).toBe(isFeatureEnabled('aiConversation'))
    expect(SIRILA_CHAT_VISIBLE).toBe(isFeatureVisible('aiConversation'))
  })
})

describe('assertFeatureEnabled', () => {
  it.each(['interactionIntelligence', 'payments', 'aiConversation', 'carebox'] as const)(
    'throws FeatureUnavailableError for %s while it is not enabled',
    (feature) => {
      expect(() => assertFeatureEnabled(feature)).toThrow(FeatureUnavailableError)
    },
  )
})

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<RequireFeature feature="payments" fallback={<PaymentsPausedPage />} />}>
          <Route path="/subscription" element={<div>Real subscription page</div>} />
          <Route path="/subscription/history" element={<div>Real billing history</div>} />
        </Route>
        <Route element={<RequireFeature feature="interactionIntelligence" redirectTo="/dashboard" />}>
          <Route path="/interaction-intelligence" element={<div>Interaction Intelligence page</div>} />
        </Route>
        <Route element={<RequireFeature feature="payments" redirectTo="/admin" />}>
          <Route path="/admin/plans" element={<div>Admin plans</div>} />
        </Route>
        <Route path="/dashboard" element={<div>Dashboard</div>} />
        <Route path="/admin" element={<div>Admin home</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('RequireFeature routing with the real config', () => {
  it.each(['/subscription', '/subscription/history'])('%s shows the paused notice, never the subscription UI', (path) => {
    renderAt(path)
    expect(screen.getByText("Plans aren't available right now")).toBeTruthy()
    expect(screen.getByText('Paused')).toBeTruthy()
    expect(screen.queryByText('Real subscription page')).toBeNull()
    expect(screen.queryByText('Real billing history')).toBeNull()
  })

  it('the paused notice makes no Premium or payment-status claim', () => {
    renderAt('/subscription')
    const text = document.body.textContent ?? ''
    expect(text).not.toMatch(/premium/i)
    expect(text).not.toMatch(/past due|payment failed|trial|renew|upgrade/i)
  })

  it('/interaction-intelligence redirects to the dashboard', () => {
    renderAt('/interaction-intelligence')
    expect(screen.getByText('Dashboard')).toBeTruthy()
    expect(screen.queryByText('Interaction Intelligence page')).toBeNull()
  })

  it('admin plan management redirects to the admin home', () => {
    renderAt('/admin/plans')
    expect(screen.getByText('Admin home')).toBeTruthy()
    expect(screen.queryByText('Admin plans')).toBeNull()
  })
})

describe('admin navigation', () => {
  it('hides Plans and Subscriptions while payments are paused, keeps everything else', () => {
    const keys = getVisibleAdminNavItems().map((item) => item.key)
    expect(keys).not.toContain('plans')
    expect(keys).not.toContain('subscriptions')
    expect(keys).toEqual(expect.arrayContaining(['dashboard', 'users', 'activity', 'feedback', 'settings']))
  })
})
