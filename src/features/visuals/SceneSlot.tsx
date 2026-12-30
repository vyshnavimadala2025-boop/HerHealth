import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import SceneErrorBoundary from './SceneErrorBoundary'
import { useSceneMode } from './useSceneMode'

export interface SceneLifecycle {
  /** Call after the first frame has rendered, to cross-fade from the 2D twin. */
  onReady: () => void
  /** Call on webglcontextlost (or any unrecoverable state) to fall back to 2D. */
  onLost: () => void
}

interface SceneSlotProps {
  /**
   * Canonical 2D/SVG view — always rendered, always in the accessibility
   * tree. Pass a function to receive `sceneVisible` and hide only the parts
   * the 3D layer replaces (e.g. keep a dial's centre text, hide its ring);
   * a plain node is cross-faded out as a whole.
   */
  twin: ReactNode | ((sceneVisible: boolean) => ReactNode)
  /** Optional 3D layer (a React.lazy scene). Never receives focus; aria-hidden. */
  scene?: (lifecycle: SceneLifecycle) => ReactNode
  className?: string
}

/**
 * Hosts a signature visual (redesign M4/M5).
 *
 * The twin renders immediately — it is what tests, screen readers,
 * reduced-motion users, low-end devices and small screens get. A 3D scene
 * is only mounted when useSceneMode() allows it AND the slot is on screen;
 * its chunk loads lazily, and any error or lost WebGL context drops back
 * to the twin. The scene layer is absolutely positioned over the twin, so
 * the twin alone defines the box (a canvas's intrinsic 300px width can't
 * stretch it) and swapping never shifts layout. When the scene is ready the
 * twin fades to transparent but stays in the DOM, so its text remains the
 * accessible content.
 */
function SceneSlot({ twin, scene, className }: SceneSlotProps) {
  const mode = useSceneMode()
  const ref = useRef<HTMLDivElement>(null)
  const [inView, setInView] = useState(false)
  const [ready, setReady] = useState(false)
  const [lost, setLost] = useState(false)
  const wants3d = Boolean(scene) && mode === '3d' && !lost

  useEffect(() => {
    if (!wants3d || inView) return
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true)
          observer.disconnect()
        }
      },
      { rootMargin: '200px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [wants3d, inView])

  const showScene = wants3d && inView
  const sceneVisible = showScene && ready

  return (
    <div ref={ref} className={cn('relative', className)}>
      <div
        className={cn(
          'relative z-10 transition-opacity duration-500 ease-soft',
          typeof twin !== 'function' && sceneVisible ? 'opacity-0' : 'opacity-100',
        )}
      >
        {typeof twin === 'function' ? twin(sceneVisible) : twin}
      </div>
      {showScene && scene && (
        <div
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-0 z-0 transition-opacity duration-700 ease-soft',
            sceneVisible ? 'opacity-100' : 'opacity-0',
          )}
        >
          <SceneErrorBoundary
            fallback={null}
            onError={() => {
              setReady(false)
              setLost(true)
            }}
          >
            <Suspense fallback={null}>
              {scene({
                onReady: () => setReady(true),
                onLost: () => {
                  setReady(false)
                  setLost(true)
                },
              })}
            </Suspense>
          </SceneErrorBoundary>
        </div>
      )}
    </div>
  )
}

export default SceneSlot
