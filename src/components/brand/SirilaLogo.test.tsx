// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import SirilaLogo from './SirilaLogo'
import { SIRILA_MARK_PATHS, SIRILA_MARK_VIEWBOX } from './sirilaLogoMark'

afterEach(() => cleanup())

/** Every `@media (prefers-reduced-motion: reduce)` block in a stylesheet. */
const reducedMotionBlocks = (css: string) =>
  css.split('@media (prefers-reduced-motion: reduce)').slice(1).map((b) => b.slice(0, b.indexOf('\n}')))

const css = readFileSync(path.resolve(__dirname, '../../index.css'), 'utf8')
const favicon = readFileSync(path.resolve(__dirname, '../../../public/favicon.svg'), 'utf8')
const indexHtml = readFileSync(path.resolve(__dirname, '../../../index.html'), 'utf8')

/** Body of the first top-level rule whose selector is exactly `selector`. */
function ruleBody(selector: string): string {
  const start = css.indexOf(`\n${selector} {`)
  expect(start).toBeGreaterThan(-1)
  return css.slice(start, css.indexOf('\n}', start))
}

describe('SirilaLogo', () => {
  it('renders the lockup: decorative mark + visible "SIRILA" wordmark', () => {
    const { container, getByText } = render(<SirilaLogo />)
    const svg = container.querySelector('svg')!
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(svg.getAttribute('role')).toBeNull()
    expect(svg.getAttribute('viewBox')).toBe(SIRILA_MARK_VIEWBOX)
    expect([...svg.querySelectorAll('path')].map((p) => p.getAttribute('data-part'))).toEqual(
      SIRILA_MARK_PATHS.map((p) => p.id),
    )
    expect(getByText('SIRILA')).toBeTruthy()
    // Accessible name comes from the text, so there is exactly one "SIRILA".
    expect(container.textContent).toBe('SIRILA')
  })

  it('mark-only variant is an image named "SIRILA" (alt equivalent)', () => {
    const { container } = render(<SirilaLogo variant="mark" />)
    const svg = container.querySelector('svg')!
    expect(svg.getAttribute('role')).toBe('img')
    expect(svg.getAttribute('aria-label')).toBe('SIRILA')
    expect(svg.getAttribute('aria-hidden')).toBeNull()
    expect(container.textContent).toBe('')
  })

  it.each([
    ['sm', 'h-6', 'text-base'],
    ['md', 'h-8', 'text-lg'],
    ['lg', 'h-11', 'text-2xl'],
  ] as const)('size %s sets mark %s and wordmark %s', (size, markClass, textClass) => {
    const { container } = render(<SirilaLogo size={size} />)
    expect(container.querySelector('svg')!.classList.contains(markClass)).toBe(true)
    expect(container.querySelector('span > span')!.classList.contains(textClass)).toBe(true)
  })

  it('auto tone carries no override; on-dark tone pins the luminous ink', () => {
    const { container, rerender } = render(<SirilaLogo />)
    const root = container.firstElementChild!
    expect(root.getAttribute('data-tone')).toBe('auto')
    expect(root.classList.contains('logo-tone-on-dark')).toBe(false)
    rerender(<SirilaLogo tone="on-dark" />)
    expect(root.getAttribute('data-tone')).toBe('on-dark')
    expect(root.classList.contains('logo-tone-on-dark')).toBe(true)
  })

  it('switches Light/Dark grade through the theme tokens (no JS, no flash)', () => {
    // The mark is filled from --logo-ink ...
    expect(ruleBody('.sirila-logo-mark')).toMatch(/fill:\s*var\(--logo-ink\)/)
    // ... which both themes define from the sage token, whose value differs per theme.
    expect(ruleBody(':root')).toMatch(/--logo-ink:\s*var\(--support-foreground\)/)
    expect(ruleBody('.dark')).toMatch(/--logo-ink:\s*var\(--support-foreground\)/)
    const light = ruleBody(':root').match(/--support-foreground:\s*([^;]+);/)![1]
    const dark = ruleBody('.dark').match(/--support-foreground:\s*([^;]+);/)![1]
    expect(light).toBe('oklch(0.3 0.045 150)')
    expect(dark).toBe('oklch(0.88 0.04 150)')
    // on-dark surfaces use exactly the dark-mode grade.
    expect(ruleBody('.logo-tone-on-dark')).toContain(`--logo-ink: ${dark}`)
  })

  it('hover motion is disabled under prefers-reduced-motion', () => {
    const block = reducedMotionBlocks(css).join('\n')
    expect(block).toMatch(/\.sirila-logo-mark\s*\{[^}]*transition:\s*none/)
    expect(block).toMatch(/\.sirila-logo-mark\s*\{[^}]*transform:\s*none/)
  })
})

describe('favicon', () => {
  it('uses the same mark geometry, graded for light and dark browser UI', () => {
    for (const p of SIRILA_MARK_PATHS) expect(favicon).toContain(p.d)
    expect(favicon).toContain('fill:#1c3422')
    expect(favicon).toMatch(/prefers-color-scheme:dark\)\{path\{fill:#c6dfca\}/)
    expect(favicon.length).toBeLessThan(25 * 1024)
  })

  it('is wired in index.html with an apple-touch-icon', () => {
    expect(indexHtml).toContain('<link rel="icon" type="image/svg+xml" href="/favicon.svg" />')
    expect(indexHtml).toContain('<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />')
  })
})
