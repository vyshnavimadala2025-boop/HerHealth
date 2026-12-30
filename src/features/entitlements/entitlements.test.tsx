// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import Entitled from '@/features/entitlements/Entitled'
import { resolveEntitlement } from '@/features/entitlements/resolveEntitlement'

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

describe('resolveEntitlement', () => {
  it('allows premium features only in development builds', () => {
    expect(resolveEntitlement('advanced_activity', { isDevBuild: true })).toEqual({ allowed: true, reason: 'dev_preview' })
    expect(resolveEntitlement('advanced_activity', { isDevBuild: false })).toEqual({ allowed: false, reason: 'unavailable' })
  })
})

describe('<Entitled>', () => {
  it('shows the feature, labelled as a preview, in development', () => {
    render(<Entitled feature="advanced_activity"><p>trend card</p></Entitled>)
    expect(screen.getByText('trend card')).toBeTruthy()
    expect(screen.getByText(/Development preview of a planned premium feature: Activity trends/)).toBeTruthy()
  })

  it('renders nothing in production: no feature, no Premium badge, no upgrade card', () => {
    vi.stubEnv('DEV', false)
    const { container } = render(<Entitled feature="advanced_activity"><p>trend card</p></Entitled>)
    expect(container.innerHTML).toBe('')
  })
})

describe('plan checks stay in the subscription module', () => {
  // Doc 04 §3: pages ask useEntitlement, never compare plan IDs. Only the
  // subscription module and its own two screens may read the plan.
  const isAllowed = (path: string) =>
    path.startsWith('features/subscription/') || path === 'pages/SubscriptionPage.tsx' || path === 'pages/BillingHistoryPage.tsx'
  const PLAN_CHECK = /\b(?:planId|plan\.id|plan\.slug|planSlug)\s*[!=]==\s*['"](?:premium|free)['"]/

  function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name)
      if (statSync(path).isDirectory()) return sourceFiles(path)
      return /\.(ts|tsx)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name) ? [path] : []
    })
  }

  it('finds no plan-ID comparison anywhere else in src', () => {
    const root = join(process.cwd(), 'src')
    const offenders = sourceFiles(root)
      .map((path) => relative(root, path))
      .filter((path) => !isAllowed(path))
      .filter((path) =>
        readFileSync(join(root, path), 'utf8')
          .split('\n')
          .some((line) => !/^\s*(\*|\/\/)/.test(line) && PLAN_CHECK.test(line)),
      )
    expect(offenders).toEqual([])
  })
})
