// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import ThemeProvider from '@/features/theme/ThemeProvider'
import AppShell from '@/components/layout/AppShell'
import AdminShell from '@/components/layout/AdminShell'
import AuthenticatedNav from '@/components/layout/AuthenticatedNav'
import { getVisibleAdminNavItems } from '@/components/layout/adminNavCatalog'
import CareBoxPrototypePage from '@/pages/CareBoxPrototypePage'
import CareBoxPreviewEntry from '@/features/carebox/preview/CareBoxPreviewEntry'
import { getFeatureAvailability } from '@/features/featureAvailability/featureAvailability'

/**
 * CareBox dev-preview integration: /carebox inside the member AppShell and
 * /admin/carebox inside the AdminShell, plus the nav links and entry cards
 * that lead there. Vitest runs with import.meta.env.DEV = true, so these
 * cover the development build; the production build check (no CareBox
 * routes, nav items or copy) is a separate build-output grep.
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

const MEMBER_LABELS = ['Landing', 'Package details', 'Preferences', 'Benefit', 'Claim review', 'Order tracking', 'History']
const ADMIN_LABELS = ['Overview', 'Products', 'Packages', 'Orders', 'Inventory', 'Analytics', 'Audit']

function renderMember(path: string) {
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<AppShell variant="authenticated" />}>
            <Route path="/carebox" element={<CareBoxPrototypePage mode="member" />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  )
}

function renderAdmin(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<AdminShell />}>
          <Route path="/admin/carebox" element={<CareBoxPrototypePage mode="admin" />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

const screenButtons = () => {
  const nav = screen.getByText(/^CareBox (admin )?screens$/).parentElement!
  return within(nav).getAllByRole('button').map((b) => b.textContent)
}

describe('/carebox in the member AppShell (dev preview)', () => {
  it('renders with exactly one main landmark and the illustrative-preview banner', () => {
    renderMember('/carebox')
    expect(document.querySelectorAll('main')).toHaveLength(1)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    const note = screen.getByRole('note')
    expect(note.textContent).toContain('Illustrative preview')
    expect(note.textContent).toContain(`CareBox is ${getFeatureAvailability('carebox')}`)
    expect(note.textContent).toContain(`payments are ${getFeatureAvailability('payments')}`)
  })

  it('offers member screens only, with no admin screens or design-system back link', () => {
    renderMember('/carebox')
    expect(screenButtons()).toEqual(MEMBER_LABELS)
    expect(screen.queryByText('Design system')).toBeNull()
  })

  it('opens a member screen from ?screen=, and ignores admin screen keys', () => {
    renderMember('/carebox?screen=preferences')
    expect(screen.getByRole('heading', { level: 1, name: 'Your CareBox preferences' })).toBeTruthy()
    cleanup()
    renderMember('/carebox?screen=admin-orders')
    expect(screen.queryByText('Viewing as')).toBeNull()
    expect(screen.getByRole('button', { name: 'Landing' }).getAttribute('aria-current')).toBe('page')
  })

  it('shows CareBox with a Preview tag in the member navigation', () => {
    renderMember('/carebox')
    const primary = screen.getByRole('navigation', { name: 'Primary' })
    const link = within(primary).getByRole('link', { name: /CareBox/ })
    expect(link.getAttribute('href')).toBe('/carebox')
    expect(link.textContent).toContain('Preview')
  })
})

describe('/admin/carebox in the AdminShell (dev preview)', () => {
  it('renders with exactly one main landmark and an admin heading', () => {
    renderAdmin('/admin/carebox')
    expect(document.querySelectorAll('main')).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1, name: 'CareBox admin · Overview' })).toBeTruthy()
  })

  it('offers admin screens only', () => {
    renderAdmin('/admin/carebox')
    expect(screenButtons()).toEqual(ADMIN_LABELS)
  })

  it('keeps the "Viewing as" role switch, including the privacy role, on Orders', () => {
    renderAdmin('/admin/carebox?screen=admin-orders')
    const select = screen.getByLabelText('Viewing as') as HTMLSelectElement
    const roles = Array.from(select.options).map((o) => o.textContent)
    expect(roles).toEqual(expect.arrayContaining(['Privacy (logged access)']))
    expect(roles.length).toBeGreaterThanOrEqual(4)
  })

  it('lists CareBox with a Preview tag in the admin sidebar', () => {
    renderAdmin('/admin/carebox')
    const navs = screen.getAllByRole('navigation', { name: 'Admin' })
    const link = within(navs[0]).getByRole('link', { name: /CareBox/ })
    expect(link.getAttribute('href')).toBe('/admin/carebox')
    expect(link.textContent).toContain('Preview')
  })
})

describe('admin nav catalog', () => {
  it('includes the CareBox preview entry in development and keeps every existing entry', () => {
    const items = getVisibleAdminNavItems()
    const carebox = items.find((i) => i.key === 'carebox')
    expect(carebox).toMatchObject({ href: '/admin/carebox', preview: true })
    expect(items.map((i) => i.key)).toEqual(
      expect.arrayContaining(['dashboard', 'users', 'activity', 'feedback', 'feature-usage', 'platform-health', 'settings']),
    )
    expect(items.at(-1)?.key).toBe('settings')
  })
})

describe('/design-system/carebox (dev shortcut kept)', () => {
  it('still shows every screen and links to the in-app member and admin views', () => {
    render(
      <MemoryRouter initialEntries={['/design-system/carebox']}>
        <CareBoxPrototypePage />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: 'member view' }).getAttribute('href')).toBe('/carebox')
    expect(screen.getByRole('link', { name: 'admin view' }).getAttribute('href')).toBe('/admin/carebox')
    expect(screen.getByRole('button', { name: 'Audit' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'History' })).toBeTruthy()
  })
})

describe('CareBoxPreviewEntry (Dashboard, /subscription, Profile)', () => {
  const renderEntry = (variant: 'dashboard' | 'subscription' | 'profile') =>
    render(
      <MemoryRouter>
        <CareBoxPreviewEntry variant={variant} />
      </MemoryRouter>,
    )

  it.each(['dashboard', 'subscription'] as const)('%s card links to /carebox as an upcoming paid add-on, with no price', (variant) => {
    renderEntry(variant)
    const link = screen.getByRole('link')
    expect(link.getAttribute('href')).toBe('/carebox')
    expect(link.textContent).toContain('Preview')
    expect(link.textContent).toContain('optional paid add-on for active subscribers')
    expect(link.textContent).toContain('Not available yet')
    expect(link.textContent).not.toMatch(/₹|Rs\.?\s?\d|\d+\s?%|free/i)
  })

  it('profile section links straight to CareBox preferences', () => {
    renderEntry('profile')
    expect(screen.getByRole('heading', { level: 2, name: 'CareBox preferences' })).toBeTruthy()
    expect(screen.getByRole('link', { name: /Open CareBox preferences/ }).getAttribute('href')).toBe('/carebox?screen=preferences')
    expect(document.body.textContent).toContain('Nothing is saved')
  })
})

describe('AuthenticatedNav', () => {
  it('keeps its existing top-level links alongside the CareBox preview link', () => {
    render(
      <ThemeProvider>
        <MemoryRouter>
          <AuthenticatedNav />
        </MemoryRouter>
      </ThemeProvider>,
    )
    const primary = screen.getByRole('navigation', { name: 'Primary' })
    for (const name of ['Dashboard', 'Insights', 'Learn']) {
      expect(within(primary).getByRole('link', { name })).toBeTruthy()
    }
    expect(within(primary).getByRole('link', { name: /CareBox/ })).toBeTruthy()
  })
})
