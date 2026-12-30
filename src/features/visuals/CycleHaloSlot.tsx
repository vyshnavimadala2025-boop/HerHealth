import { lazy } from 'react'
import { cn } from '@/lib/utils'
import SceneSlot from './SceneSlot'
import { CycleHaloDial, CycleHaloLegend } from './CycleHalo2D'
import type { CycleHaloModel } from './cycleHaloModel'

const CycleHaloScene = lazy(() => import('./three/CycleHaloScene'))

interface CycleHaloSlotProps {
  model: CycleHaloModel
  size?: number
  showLegend?: boolean
  className?: string
}

/**
 * Cycle Halo with its optional 3D layer. Only the dial sits in the
 * SceneSlot (so the canvas aligns with the ring); in 3D mode the SVG ring
 * hides while the dial's HTML centre text — the accessible content — stays.
 */
function CycleHaloSlot({ model, size = 220, showLegend = true, className }: CycleHaloSlotProps) {
  return (
    <figure className={cn('flex flex-col items-center gap-4', className)}>
      <SceneSlot
        twin={(sceneVisible) => <CycleHaloDial model={model} size={size} ringHidden={sceneVisible} />}
        scene={(lifecycle) => <CycleHaloScene lifecycle={lifecycle} model={model} />}
      />
      {showLegend && <CycleHaloLegend />}
    </figure>
  )
}

export default CycleHaloSlot
