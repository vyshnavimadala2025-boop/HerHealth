import type { ReactNode } from 'react'
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react'

/**
 * App-wide Motion setup (redesign M4).
 * - LazyMotion + domAnimation keeps Motion's runtime small; components use
 *   the lightweight `m.*` elements, never the full `motion.*` bundle.
 * - reducedMotion="user" makes every Motion animation honour the OS
 *   "reduce motion" setting (transform/layout animations are skipped),
 *   matching the global CSS override in src/index.css.
 */
function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user" transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
        {children}
      </MotionConfig>
    </LazyMotion>
  )
}

export default MotionProvider
