// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import type { SceneLifecycle } from '@/features/visuals/SceneSlot'

/**
 * CareBox hero visual: the 3D gift box where the device and person allow it,
 * a still render of the same scene everywhere else, and a safe fallback.
 * jsdom has no WebGL, so the scene itself is stubbed; the real scene was
 * checked in a browser.
 */

const mode = vi.hoisted(() => ({ value: '2d' as '2d' | '3d' }))
const lifecycleRef = vi.hoisted(() => ({ current: null as SceneLifecycle | null }))

vi.mock('@/features/visuals/useSceneMode', () => ({ useSceneMode: () => mode.value }))
vi.mock('./CareBoxGiftScene', () => ({
  default: ({ lifecycle }: { lifecycle: SceneLifecycle }) => {
    lifecycleRef.current = lifecycle
    return <canvas data-testid="gift-scene" />
  },
}))

const { default: CareBoxGiftVisual, CAREBOX_GIFT_LABEL } = await import('./CareBoxGiftVisual')

beforeEach(() => {
  mode.value = '2d'
  lifecycleRef.current = null
})
afterEach(cleanup)

describe('CareBoxGiftVisual', () => {
  it('is one labelled image to assistive tech', () => {
    render(<CareBoxGiftVisual />)
    const img = screen.getByRole('img', { name: CAREBOX_GIFT_LABEL })
    expect(img.getAttribute('aria-label')).toMatch(/SIRILA CareBox/)
    expect(img.getAttribute('aria-label')).toMatch(/Sample contents; final items may vary/)
  })

  it('shows the still render (with a responsive srcset) when 3D is not allowed', () => {
    render(<CareBoxGiftVisual />)
    const still = screen.getByTestId('carebox-gift-still') as HTMLImageElement
    expect(still.getAttribute('srcset')).toMatch(/560w.*1120w/)
    expect(still.getAttribute('alt')).toBe('')
    expect(still.getAttribute('width')).toBe('1120')
    expect(still.getAttribute('height')).toBe('896')
    expect(still.className).toContain('carebox-gift-float')
    expect(screen.queryByTestId('gift-scene')).toBeNull()
  })

  it('in 3D mode shows a loading glow, then reveals the scene when its first frame is ready', async () => {
    mode.value = '3d'
    render(<CareBoxGiftVisual />)
    expect(screen.queryByTestId('carebox-gift-still')).toBeNull()
    const loading = screen.getByTestId('carebox-gift-loading')
    expect(loading.className).toContain('opacity-100')
    const scene = await screen.findByTestId('gift-scene')
    expect(scene.closest('[aria-hidden="true"]')!.className).toContain('opacity-0')
    act(() => lifecycleRef.current!.onReady())
    expect(loading.className).toContain('opacity-0')
    expect(scene.closest('[aria-hidden="true"]')!.className).toContain('opacity-100')
  })

  it('falls back to the still render if WebGL is lost', async () => {
    mode.value = '3d'
    render(<CareBoxGiftVisual />)
    await screen.findByTestId('gift-scene')
    act(() => lifecycleRef.current!.onLost())
    expect(screen.getByTestId('carebox-gift-still')).toBeTruthy()
    expect(screen.queryByTestId('gift-scene')).toBeNull()
  })

  it('keeps the still render motionless under prefers-reduced-motion', () => {
    const css = readFileSync(join(import.meta.dirname, 'careBoxGift.css'), 'utf8')
    const reduced = css.slice(css.indexOf('@keyframes carebox-gift-float'))
    expect(reduced).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*{\s*\.carebox-gift-float\s*{\s*animation: none;/)
  })
})

describe('CareBox landing hero', () => {
  it('uses the gift box instead of the woman outline and keeps the hero copy', async () => {
    const { default: CareBoxLanding } = await import('../components/CareBoxLanding')
    const { EXAMPLE_PACKAGES } = await import('../prototype/illustrativeData')
    const { container } = render(<CareBoxLanding packages={EXAMPLE_PACKAGES} cta="none" notYetAvailable />)
    const hero = container.querySelector('section')!
    expect(hero.querySelector('.line-art-draw, .line-art-breathe, [data-variant="botanical-flow"]')).toBeNull()
    expect(hero.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe(CAREBOX_GIFT_LABEL)
    expect(screen.getByRole('heading', { level: 1, name: 'A Little Care, Delivered to You.' })).toBeTruthy()
    expect(hero.textContent).toContain("CareBox isn't available yet. We'll let you know when it is.")
  })
})
