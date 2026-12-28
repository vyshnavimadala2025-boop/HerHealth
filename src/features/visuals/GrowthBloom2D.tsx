import { m } from 'motion/react'
import { cn } from '@/lib/utils'
import type { GrowthBloomModel, Petal } from './growthBloomModel'

const VIEW = 200
const C = VIEW / 2
const SPREAD = 78

const TRIMESTER_TONE: Record<1 | 2 | 3, { fill: string; label: string }> = {
  1: { fill: 'color-mix(in oklch, var(--blush), var(--blush-foreground) 30%)', label: 'First trimester' },
  2: { fill: 'color-mix(in oklch, var(--peach), var(--peach-foreground) 30%)', label: 'Second trimester' },
  3: { fill: 'color-mix(in oklch, var(--lavender), var(--lavender-foreground) 30%)', label: 'Third trimester' },
}

function PetalShape({ petal, index }: { petal: Petal; index: number }) {
  const rad = (petal.angle * Math.PI) / 180
  const r = petal.radius * SPREAD
  const x = C + r * Math.cos(rad)
  const y = C + r * Math.sin(rad)
  const length = 8 + petal.radius * 13
  const tone = TRIMESTER_TONE[petal.trimester].fill
  const upcoming = petal.state === 'upcoming'
  // Rotation lives on a plain <g>: Motion's scale animation writes a CSS
  // transform, which would otherwise override an SVG rotate() attribute.
  return (
    <g transform={`translate(${x} ${y}) rotate(${petal.angle + 90})`}>
      <m.ellipse
        cx={0}
        cy={0}
        rx={length / 2.1}
        ry={length}
        fill={upcoming ? 'none' : tone}
        fillOpacity={petal.state === 'current' ? 1 : 0.82}
        stroke={upcoming ? 'var(--muted-foreground)' : petal.state === 'current' ? 'var(--primary)' : 'var(--card)'}
        strokeOpacity={upcoming ? 0.28 : 1}
        strokeWidth={petal.state === 'current' ? 2.25 : 1}
        initial={{ opacity: 0, scale: 0.3 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: index * 0.018, duration: 0.55 }}
      />
    </g>
  )
}

interface GrowthBloom2DProps {
  model: GrowthBloomModel
  size?: number
  className?: string
}

/**
 * Growth Bloom — canonical 2D/SVG view (redesign M4). One abstract petal
 * per week: filled = weeks passed, outlined = weeks ahead, plum outline =
 * this week. Colour shifts by trimester. Purely symbolic — not anatomy.
 */
function GrowthBloom2D({ model, size = 200, className }: GrowthBloom2DProps) {
  const label = `Week ${model.currentWeek} of 40, ${TRIMESTER_TONE[model.trimester].label.toLowerCase()}${
    model.isPastDue ? ', past the estimated due date' : ''
  }. ${model.currentWeek - 1} of 40 weeks shown as opened petals.`

  return (
    <div role="img" aria-label={label} className={cn('relative', className)} style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${VIEW} ${VIEW}`} width={size} height={size} aria-hidden="true" className="overflow-visible">
        <defs>
          <radialGradient id="bloom-heart" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--peach)" stopOpacity="0.9" />
            <stop offset="100%" stopColor="var(--peach)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx={C} cy={C} r={SPREAD + 18} fill="url(#bloom-heart)" opacity={0.35} />
        {[...model.petals].reverse().map((petal, i) => (
          <PetalShape key={petal.week} petal={petal} index={model.petals.length - 1 - i} />
        ))}
        <circle cx={C} cy={C} r={5} fill="var(--primary)" />
      </svg>
    </div>
  )
}

export default GrowthBloom2D
