import SceneSlot from './SceneSlot'
import CycleHalo2D from './CycleHalo2D'
import type { CycleHaloModel } from './cycleHaloModel'

interface CycleHaloSlotProps {
  model: CycleHaloModel
  size?: number
  showLegend?: boolean
  className?: string
}

/** Cycle Halo with its 3D enhancement slot (scene attached in M5). */
function CycleHaloSlot({ model, size, showLegend, className }: CycleHaloSlotProps) {
  return <SceneSlot className={className} twin={<CycleHalo2D model={model} size={size} showLegend={showLegend} />} />
}

export default CycleHaloSlot
