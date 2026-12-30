import { describe, expect, it } from 'vitest'
import { decideSceneMode, type SceneSignals } from './sceneMode'

const capable: SceneSignals = {
  prefersReducedMotion: false,
  webglAvailable: true,
  saveData: false,
  deviceMemory: 8,
  hardwareConcurrency: 8,
  narrowViewport: false,
}

describe('decideSceneMode', () => {
  it('allows 3D only on a capable, wide, motion-OK device', () => {
    expect(decideSceneMode(capable)).toBe('3d')
  })

  it.each([
    ['reduced motion', { prefersReducedMotion: true }],
    ['no WebGL', { webglAvailable: false }],
    ['Save-Data', { saveData: true }],
    ['narrow viewport', { narrowViewport: true }],
    ['low memory', { deviceMemory: 2 }],
    ['few cores', { hardwareConcurrency: 2 }],
  ] as const)('falls back to 2D for %s', (_label, override) => {
    expect(decideSceneMode({ ...capable, ...override })).toBe('2d')
  })

  it('does not penalise browsers that hide memory/core counts', () => {
    expect(decideSceneMode({ ...capable, deviceMemory: undefined, hardwareConcurrency: undefined })).toBe('3d')
  })
})
