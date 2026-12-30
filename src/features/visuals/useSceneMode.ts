import { useEffect, useState } from 'react'
import { decideSceneMode, type SceneMode } from './sceneMode'

const NARROW_QUERY = '(max-width: 767px)'
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)'

let webglProbe: boolean | undefined

/** Creates a throwaway WebGL context once per page, then releases it. */
export function probeWebGL(): boolean {
  if (webglProbe !== undefined) return webglProbe
  try {
    const canvas = document.createElement('canvas')
    const gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as WebGLRenderingContext | null
    webglProbe = Boolean(gl)
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    webglProbe = false
  }
  return webglProbe
}

function matches(query: string): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches
}

function readMode(): SceneMode {
  if (typeof window === 'undefined') return '2d'
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  // Cheap signals first: if any of them already rules 3D out, skip the WebGL probe entirely.
  const cheap = {
    prefersReducedMotion: matches(REDUCED_QUERY),
    saveData: Boolean(nav.connection?.saveData),
    deviceMemory: nav.deviceMemory,
    hardwareConcurrency: nav.hardwareConcurrency || undefined,
    narrowViewport: matches(NARROW_QUERY),
  }
  if (decideSceneMode({ ...cheap, webglAvailable: true }) === '2d') return '2d'
  return decideSceneMode({ ...cheap, webglAvailable: probeWebGL() })
}

/**
 * Live scene mode: re-evaluates when reduced-motion or viewport width
 * changes, so turning on "reduce motion" mid-session drops back to 2D.
 */
export function useSceneMode(): SceneMode {
  const [mode, setMode] = useState<SceneMode>(readMode)

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const queries = [window.matchMedia(REDUCED_QUERY), window.matchMedia(NARROW_QUERY)]
    const update = () => setMode(readMode())
    queries.forEach((q) => q.addEventListener('change', update))
    return () => queries.forEach((q) => q.removeEventListener('change', update))
  }, [])

  return mode
}
