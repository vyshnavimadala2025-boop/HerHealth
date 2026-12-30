// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { Box3 } from 'three'
import SirilaLotusProfile2D from './SirilaLotusProfile2D'
import {
  LOTUS_AXIS_X,
  LOTUS_LAYER_ORDER,
  LOTUS_LAYERS,
  LOTUS_RIBBONS,
  LOTUS_VIEWBOX,
} from './sirilaLotusProfileGeometry'
import { extrudeLotusPath } from '@/features/visuals/three/lotusExtrusion'

afterEach(() => cleanup())

/** Every `@media (prefers-reduced-motion: reduce)` block in a stylesheet. */
const reducedMotionBlocks = (css: string) =>
  css.split('@media (prefers-reduced-motion: reduce)').slice(1).map((b) => b.slice(0, b.indexOf('\n}')))

const numbers = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number)

describe('canonical lotus geometry', () => {
  it('has the four Z layers back-to-front with increasing depth offsets', () => {
    expect(LOTUS_LAYERS.map((l) => l.id)).toEqual(['outerPetals', 'innerPetals', 'hair', 'profile'])
    expect(LOTUS_LAYER_ORDER).toEqual(LOTUS_LAYERS.map((l) => l.id))
    LOTUS_LAYERS.forEach((layer, i) => {
      expect(layer.zIndex).toBe(i)
      expect(layer.depth).toBeGreaterThan(0)
      if (i > 0) expect(layer.z).toBeGreaterThan(LOTUS_LAYERS[i - 1].z)
    })
  })

  it('contains the profile, three hair ribbons and four two-edged petals', () => {
    const count = (id: string) => LOTUS_LAYERS.find((l) => l.id === id)!.paths.length
    expect(count('profile')).toBe(1)
    expect(count('hair')).toBe(3)
    expect(count('innerPetals')).toBe(4)
    expect(count('outerPetals')).toBe(4)
  })

  it('emits closed, finite paths that stay inside the viewBox', () => {
    const [x, y, w, h] = LOTUS_VIEWBOX.split(' ').map(Number)
    for (const layer of LOTUS_LAYERS) {
      for (const p of layer.paths) {
        expect(p.d).toMatch(/^M[^MZ]+Z$/)
        const n = numbers(p.d)
        expect(n.every(Number.isFinite)).toBe(true)
        for (let i = 0; i < n.length; i += 2) {
          expect(n[i]).toBeGreaterThanOrEqual(x)
          expect(n[i]).toBeLessThanOrEqual(x + w)
          expect(n[i + 1]).toBeGreaterThanOrEqual(y)
          expect(n[i + 1]).toBeLessThanOrEqual(y + h)
        }
      }
    }
  })

  it('mirrors the right-hand petals exactly about the lotus axis', () => {
    for (const side of ['lower', 'upper']) {
      const left = LOTUS_RIBBONS.filter((r) => r.id.startsWith(`${side}-left`))
      for (const l of left) {
        const r = LOTUS_RIBBONS.find((x) => x.id === l.id.replace('left', 'right'))!
        expect(r.points).toEqual(l.points.map(([px, py]) => [2 * LOTUS_AXIS_X - px, py]))
        expect(r.taper).toEqual(l.taper)
      }
    }
  })

  it('stays lightweight (< 8 KB of path data per layer, < 20 KB total)', () => {
    let total = 0
    for (const layer of LOTUS_LAYERS) {
      const size = layer.paths.reduce((sum, p) => sum + p.d.length, 0)
      expect(size).toBeLessThan(8 * 1024)
      total += size
    }
    expect(total).toBeLessThan(20 * 1024)
  })
})

describe('SirilaLotusProfile2D', () => {
  it('renders every layer and path from the canonical geometry', () => {
    const { container } = render(<SirilaLotusProfile2D />)
    const groups = [...container.querySelectorAll('g[data-layer]')]
    expect(groups.map((g) => g.getAttribute('data-layer'))).toEqual([...LOTUS_LAYER_ORDER])
    const drawn = [...container.querySelectorAll('g[data-layer] path:not(.lotus-sheen)')].map((p) => p.getAttribute('d'))
    expect(drawn).toEqual(LOTUS_LAYERS.flatMap((l) => l.paths.map((p) => p.d)))
  })

  it('is decorative by default and named when given a label', () => {
    const { container, rerender } = render(<SirilaLotusProfile2D />)
    const svg = container.querySelector('svg')!
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(svg.getAttribute('role')).toBeNull()
    rerender(<SirilaLotusProfile2D label="SIRILA lotus emblem" />)
    expect(svg.getAttribute('aria-hidden')).toBeNull()
    expect(svg.getAttribute('role')).toBe('img')
    expect(svg.getAttribute('aria-label')).toBe('SIRILA lotus emblem')
  })

  it('fills with a theme-token gold gradient that is unique per instance', () => {
    const { container } = render(
      <>
        <SirilaLotusProfile2D />
        <SirilaLotusProfile2D />
      </>,
    )
    const gradients = [...container.querySelectorAll('linearGradient')]
    const ids = gradients.map((g) => g.id)
    expect(new Set(ids).size).toBe(ids.length)
    const stops = [...gradients[0].querySelectorAll('stop')].map((s) => s.getAttribute('stop-color'))
    expect(stops.every((c) => c?.startsWith('var(--lotus-gold-'))).toBe(true)
    const fill = container.querySelector('g[data-layer] path')!.getAttribute('fill')
    expect(fill).toBe(`url(#${ids[0]})`)
  })

  it('opts into bloom + float classes, or none when animated={false}', () => {
    const { container, rerender } = render(<SirilaLotusProfile2D />)
    const svg = container.querySelector('svg')!
    expect(svg.classList.contains('lotus-bloom')).toBe(true)
    expect(svg.classList.contains('lotus-float')).toBe(true)
    rerender(<SirilaLotusProfile2D animated={false} />)
    expect(svg.classList.contains('lotus-bloom')).toBe(false)
    expect(svg.classList.contains('lotus-float')).toBe(false)
  })

  it('has a reduced-motion rule that renders it filled and still', () => {
    const css = readFileSync(path.resolve(__dirname, '../../index.css'), 'utf8')
    const block = reducedMotionBlocks(css).join('\n')
    expect(block).toMatch(/\.lotus-bloom g\[data-layer\][^{]*\{[^}]*fill-opacity:\s*1;[^}]*animation:\s*none/)
    expect(block).toMatch(/\.lotus-float\s*\{[^}]*animation:\s*none/)
    // Both themes define the gold tokens.
    expect(css.match(/--lotus-gold-2:/g)?.length).toBeGreaterThanOrEqual(3)
  })
})

describe('3D parity', () => {
  it('extrudes every canonical path via SVGLoader with the same 2D footprint', () => {
    for (const layer of LOTUS_LAYERS) {
      for (const p of layer.paths) {
        const geometries = extrudeLotusPath(p.d, layer.depth)
        expect(geometries.length).toBeGreaterThanOrEqual(1)
        const box = new Box3()
        for (const g of geometries) {
          g.computeBoundingBox()
          box.union(g.boundingBox!)
          expect(g.getAttribute('position').count).toBeGreaterThan(0)
        }
        const n = numbers(p.d)
        const xs = n.filter((_, i) => i % 2 === 0)
        const ys = n.filter((_, i) => i % 2 === 1)
        // The bevel grows the outline by bevelSize (1.1), mitred a little further at sharp tips.
        const tol = 2.5
        expect(Math.abs(box.min.x - Math.min(...xs))).toBeLessThan(tol)
        expect(Math.abs(box.max.x - Math.max(...xs))).toBeLessThan(tol)
        expect(Math.abs(box.min.y - Math.min(...ys))).toBeLessThan(tol)
        expect(Math.abs(box.max.y - Math.max(...ys))).toBeLessThan(tol)
        for (const g of geometries) g.dispose()
      }
    }
  })
})
