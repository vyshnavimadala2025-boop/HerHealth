import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import type { SceneLifecycle } from '../SceneSlot'

function FirstFrame({ onReady }: { onReady: () => void }) {
  const done = useRef(false)
  useFrame(() => {
    if (done.current) return
    done.current = true
    // Reveal on the frame AFTER the first draw, so the cross-fade never shows an empty canvas.
    requestAnimationFrame(onReady)
  })
  return null
}

interface SceneCanvasProps {
  lifecycle: SceneLifecycle
  children: ReactNode
  fov?: number
  cameraZ?: number
  /**
   * Shadow maps (off by default; only scenes that cast shadows need the cost).
   * 'percentage' = PCF filtering (PCFSoftShadowMap was removed in three r18x).
   */
  shadows?: boolean | 'percentage'
}

/**
 * Shared R3F canvas for SIRILA's signature scenes (redesign M5).
 * - DPR clamped to [1, 1.75]; low-power GPU preference; transparent.
 * - Rendering pauses (frameloop "never") while the canvas is off screen
 *   or the tab is hidden, so idle scenes cost nothing.
 * - webglcontextlost → lifecycle.onLost() → SceneSlot shows the 2D twin.
 */
function SceneCanvas({ lifecycle, children, fov = 35, cameraZ = 5, shadows = false }: SceneCanvasProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [onScreen, setOnScreen] = useState(true)
  const [tabVisible, setTabVisible] = useState(() => document.visibilityState !== 'hidden')

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver((entries) => setOnScreen(entries.some((e) => e.isIntersecting)))
    observer.observe(el)
    const onVisibility = () => setTabVisible(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return (
    <div ref={ref} className="size-full">
      <Canvas
        dpr={[1, 1.75]}
        shadows={shadows}
        frameloop={onScreen && tabVisible ? 'always' : 'never'}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        camera={{ fov, position: [0, 0, cameraZ], near: 0.1, far: 50 }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0)
          gl.domElement.addEventListener('webglcontextlost', (event) => {
            event.preventDefault()
            lifecycle.onLost()
          })
        }}
      >
        <FirstFrame onReady={lifecycle.onReady} />
        {children}
      </Canvas>
    </div>
  )
}

export default SceneCanvas
