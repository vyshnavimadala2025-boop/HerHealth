import { lazy } from 'react'
import SceneSlot from './SceneSlot'
import GrowthBloom2D from './GrowthBloom2D'
import type { GrowthBloomModel } from './growthBloomModel'

const GrowthBloomScene = lazy(() => import('./three/GrowthBloomScene'))

/** Growth Bloom with its optional 3D layer (SVG bloom is the accessible view). */
function GrowthBloomSlot({ model, size = 200, className }: { model: GrowthBloomModel; size?: number; className?: string }) {
  return (
    <SceneSlot
      className={className}
      twin={<GrowthBloom2D model={model} size={size} />}
      scene={(lifecycle) => <GrowthBloomScene lifecycle={lifecycle} model={model} />}
    />
  )
}

export default GrowthBloomSlot
