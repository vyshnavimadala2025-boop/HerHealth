// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import WomanLineArt from './WomanLineArt'
import { LINE_ART, LINE_ART_VARIANTS, type LineArtVariant } from './lineArtVariants'

afterEach(() => cleanup())

const EXPECTED: LineArtVariant[] = [
  'hero-poise',
  'serene-rest',
  'botanical-flow',
  'maternal-bloom',
  'mindful-reflection',
  'gentle-empty',
]

describe('WomanLineArt variants', () => {
  it('ships exactly the six editorial variants', () => {
    expect([...LINE_ART_VARIANTS].sort()).toEqual([...EXPECTED].sort())
  })

  it.each(EXPECTED)('%s renders as a decorative, theme-coloured outline', (variant) => {
    const { container } = render(<WomanLineArt variant={variant} />)
    const svg = container.querySelector('svg')!
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(svg.getAttribute('role')).toBeNull()
    expect(svg.getAttribute('stroke')).toBe('currentColor')
    expect(svg.getAttribute('fill')).toBe('none')
    const paths = svg.querySelectorAll('path')
    expect(paths.length).toBe(LINE_ART[variant].strokes.length)
    paths.forEach((p) => {
      expect(p.getAttribute('pathLength')).toBe('1')
      expect(p.getAttribute('d')).toMatch(/^M/)
    })
  })

  it.each(EXPECTED)('%s path data stays under 5 KB', (variant) => {
    const bytes = LINE_ART[variant].strokes.reduce((sum, s) => sum + new TextEncoder().encode(s.d).length, 0)
    expect(bytes).toBeLessThan(5 * 1024)
  })

  it('uses no fixed colours — only currentColor or the --line-accent token', () => {
    const { container } = render(<WomanLineArt variant="botanical-flow" />)
    const strokes = [...container.querySelectorAll('path')].map((p) => p.getAttribute('stroke'))
    expect(new Set(strokes)).toEqual(new Set(['currentColor', 'var(--line-accent, currentColor)']))
  })
})

describe('WomanLineArt motion', () => {
  it('draws in by default and can add the ambient breathe', () => {
    const { container, rerender } = render(<WomanLineArt variant="hero-poise" />)
    expect(container.querySelector('svg')!.classList.contains('line-art-draw')).toBe(true)
    expect(container.querySelector('svg')!.classList.contains('line-art-breathe')).toBe(false)
    rerender(<WomanLineArt variant="hero-poise" motion="draw-breathe" />)
    expect(container.querySelector('svg')!.classList.contains('line-art-breathe')).toBe(true)
  })

  it('motion="none" renders a static outline with no animation classes', () => {
    const { container } = render(<WomanLineArt variant="gentle-empty" motion="none" />)
    const svg = container.querySelector('svg')!
    expect(svg.classList.contains('line-art-draw')).toBe(false)
    expect(svg.classList.contains('line-art-breathe')).toBe(false)
  })

  it('staggers strokes via CSS variables and honours delayMs', () => {
    const { container } = render(<WomanLineArt variant="serene-rest" delayMs={250} />)
    const svg = container.querySelector('svg')!
    expect(svg.style.getPropertyValue('--line-art-delay')).toBe('250ms')
    const second = container.querySelectorAll('path')[1] as SVGPathElement
    expect(second.style.getPropertyValue('--line-art-i')).toBe('1')
  })

  it('the stylesheet renders reduced-motion outlines complete and still (no dash, no animation)', () => {
    const css = readFileSync(path.resolve(import.meta.dirname, '../../index.css'), 'utf8')
    const block = css.match(/@media \(prefers-reduced-motion: reduce\) \{\s*\.line-art-draw path \{([^}]*)\}\s*\.line-art-breathe \{([^}]*)\}/)
    expect(block, 'reduced-motion block for line art').not.toBeNull()
    expect(block![1]).toMatch(/stroke-dasharray:\s*none/)
    expect(block![1]).toMatch(/stroke-dashoffset:\s*0/)
    expect(block![1]).toMatch(/animation:\s*none/)
    expect(block![2]).toMatch(/animation:\s*none/)
  })
})

describe('WomanLineArt accessibility', () => {
  it('becomes a named image only when a label is given', () => {
    const { container } = render(<WomanLineArt variant="maternal-bloom" label={LINE_ART['maternal-bloom'].description} />)
    const svg = container.querySelector('svg')!
    expect(svg.getAttribute('role')).toBe('img')
    expect(svg.getAttribute('aria-label')).toBe(LINE_ART['maternal-bloom'].description)
    expect(svg.getAttribute('aria-hidden')).toBeNull()
  })
})
