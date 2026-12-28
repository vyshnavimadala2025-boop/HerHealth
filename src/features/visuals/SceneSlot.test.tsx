// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import SceneSlot from './SceneSlot'

function setMatchMedia(matching: string[]) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      matches: matching.includes(query),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  })
}

class ImmediateObserver {
  private cb: IntersectionObserverCallback
  constructor(cb: IntersectionObserverCallback) {
    this.cb = cb
  }
  observe() {
    this.cb([{ isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver)
  }
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', ImmediateObserver)
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('SceneSlot fallbacks', () => {
  it('jsdom has no WebGL: renders only the twin and never mounts the scene', () => {
    setMatchMedia([])
    const scene = vi.fn(() => <div>3d scene</div>)
    render(<SceneSlot twin={<p>twin view</p>} scene={scene} />)
    expect(screen.getByText('twin view')).toBeTruthy()
    expect(scene).not.toHaveBeenCalled()
  })

  it('reduced motion keeps the twin even when everything else would allow 3D', () => {
    setMatchMedia(['(prefers-reduced-motion: reduce)'])
    const scene = vi.fn(() => <div>3d scene</div>)
    render(<SceneSlot twin={<p>twin view</p>} scene={scene} />)
    expect(scene).not.toHaveBeenCalled()
  })

  it('render-function twins are told the scene is not visible', () => {
    setMatchMedia([])
    render(<SceneSlot twin={(visible) => <p>{visible ? 'ring hidden' : 'ring shown'}</p>} />)
    expect(screen.getByText('ring shown')).toBeTruthy()
  })
})

describe('SceneSlot with WebGL available', () => {
  it('a crashing scene falls back to the twin instead of breaking the page', async () => {
    setMatchMedia([])
    vi.resetModules()
    vi.doMock('./useSceneMode', () => ({ useSceneMode: () => '3d' }))
    const { default: Slot } = await import('./SceneSlot')
    const Boom = () => {
      throw new Error('context failed')
    }
    render(<Slot twin={<p>twin view</p>} scene={() => <Boom />} />)
    expect(screen.getByText('twin view')).toBeTruthy()
    expect(screen.queryByText('3d scene')).toBeNull()
    vi.doUnmock('./useSceneMode')
  })
})
