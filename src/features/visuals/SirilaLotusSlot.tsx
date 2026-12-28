import { lazy } from 'react'
import SirilaLotusProfile2D from '@/components/brand/SirilaLotusProfile2D'
import SceneSlot from './SceneSlot'

const SirilaLotusScene = lazy(() => import('./three/SirilaLotusScene'))

/**
 * The Lotus Woman Profile emblem with its optional 3D layer. The 2D SVG is
 * always rendered (and is all that small screens, low-end devices, reduced
 * motion, no-WebGL and error cases ever see); both draw the same canonical
 * geometry, so the cross-fade between them is seamless.
 */
function SirilaLotusSlot({ className, delayMs = 0 }: { className?: string; delayMs?: number }) {
  return (
    <SceneSlot
      className={className}
      twin={<SirilaLotusProfile2D delayMs={delayMs} className="block h-auto w-full" />}
      scene={(lifecycle) => <SirilaLotusScene lifecycle={lifecycle} />}
    />
  )
}

export default SirilaLotusSlot
