/**
 * Decides whether a signature visual may render in 3D (redesign M4).
 *
 * The 2D SVG twin is always the canonical, accessible view; 3D is an
 * optional enhancement layered on top only when every signal says the
 * device and the person want it. Pure so the policy is unit-testable
 * (jsdom has no WebGL, so the browser probe itself lives in useSceneMode).
 */
export type SceneMode = '2d' | '3d'

export interface SceneSignals {
  prefersReducedMotion: boolean
  webglAvailable: boolean
  saveData: boolean
  /** navigator.deviceMemory in GB; undefined where the API doesn't exist (Safari, Firefox). */
  deviceMemory?: number
  /** navigator.hardwareConcurrency; undefined where unavailable. */
  hardwareConcurrency?: number
  /** Viewport narrower than the small-screen breakpoint. */
  narrowViewport: boolean
}

export const MIN_DEVICE_MEMORY_GB = 4
export const MIN_CPU_CORES = 4

export function decideSceneMode(signals: SceneSignals): SceneMode {
  if (signals.prefersReducedMotion) return '2d'
  if (!signals.webglAvailable) return '2d'
  if (signals.saveData) return '2d'
  if (signals.narrowViewport) return '2d'
  // Unknown memory/cores (API missing) is not treated as "low end" — only a
  // reported low value opts out, so Safari/Firefox desktops still get 3D.
  if (signals.deviceMemory !== undefined && signals.deviceMemory < MIN_DEVICE_MEMORY_GB) return '2d'
  if (signals.hardwareConcurrency !== undefined && signals.hardwareConcurrency < MIN_CPU_CORES) return '2d'
  return '3d'
}
