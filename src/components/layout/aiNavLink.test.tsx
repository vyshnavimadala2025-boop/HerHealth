// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ThemeProvider from '@/features/theme/ThemeProvider'
import AuthenticatedNav from '@/components/layout/AuthenticatedNav'
import PublicFooter from '@/features/marketing/PublicFooter'
import { getFeatureAvailability } from '@/features/featureAvailability/featureAvailability'
import { SIRILA_CHAT_IN_NAV, SIRILA_CHAT_VISIBLE } from '@/features/aiIntelligence/constants'

/**
 * Owner decision O2 (30 Dec 2026): while SIRILA Intelligence chat is not
 * enabled, it is not advertised in the navigation or footer. Its pages
 * stay reachable by URL and explain that chat is unavailable.
 */

vi.mock('@/features/auth/useAuth', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: { id: 'example-user', email: 'member@example.test' },
    profile: { fullName: 'Example Member' },
  }),
}))
vi.mock('@/features/auth/useLogout', () => ({
  useLogout: () => ({ logout: vi.fn(), isLoggingOut: false }),
}))

afterEach(cleanup)

describe('SIRILA Intelligence links while chat is unavailable', () => {
  it('matches the current availability config', () => {
    expect(getFeatureAvailability('aiConversation')).toBe('unavailable')
    expect(SIRILA_CHAT_IN_NAV).toBe(false)
    // The /ai pages themselves are still shown (with the unavailable notice).
    expect(SIRILA_CHAT_VISIBLE).toBe(true)
  })

  it('is not in the member navigation', () => {
    render(
      <ThemeProvider>
        <MemoryRouter>
          <AuthenticatedNav />
        </MemoryRouter>
      </ThemeProvider>,
    )
    expect(screen.queryByRole('link', { name: /SIRILA Intelligence/ })).toBeNull()
    expect(screen.getAllByRole('link', { name: 'Insights' }).length).toBeGreaterThan(0)
  })

  it('is not in the public footer', () => {
    render(
      <MemoryRouter>
        <PublicFooter />
      </MemoryRouter>,
    )
    expect(screen.queryByRole('link', { name: /SIRILA Intelligence/ })).toBeNull()
  })
})
