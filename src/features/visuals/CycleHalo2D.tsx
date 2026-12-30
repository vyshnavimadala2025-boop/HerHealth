import { m } from 'motion/react'
import { cn } from '@/lib/utils'
import { describeCycleHalo, type CycleHaloModel } from './cycleHaloModel'

const VIEW = 200
const C = VIEW / 2
const R = 82
const STROKE = 11

function pointOnRing(fraction: number, radius = R) {
  const angle = fraction * Math.PI * 2 - Math.PI / 2
  return { x: C + radius * Math.cos(angle), y: C + radius * Math.sin(angle) }
}

interface CycleHalo2DProps {
  model: CycleHaloModel
  size?: number
  showLegend?: boolean
  className?: string
}

interface CycleHaloDialProps {
  model: CycleHaloModel
  size?: number
  /** Hide only the SVG ring (a 3D ring is drawn instead); the text stays. */
  ringHidden?: boolean
}

export function CycleHaloDial({ model, size = 220, ringHidden = false }: CycleHaloDialProps) {
  const { ring } = model
  const today = ring?.todayFraction != null ? pointOnRing(ring.todayFraction) : null

  return (
    <div role="img" aria-label={describeCycleHalo(model)} className="relative" style={{ width: size, height: size }}>
      <svg
        viewBox={`0 0 ${VIEW} ${VIEW}`}
        width={size}
        height={size}
        aria-hidden="true"
        className={cn('overflow-visible transition-opacity duration-500', ringHidden && 'opacity-0')}
      >
        <defs>
          <radialGradient id="halo-glow" cx="50%" cy="50%" r="50%">
            <stop offset="60%" stopColor="var(--lavender)" stopOpacity="0" />
            <stop offset="100%" stopColor="var(--lavender)" stopOpacity="0.45" />
          </radialGradient>
        </defs>
        <circle cx={C} cy={C} r={R + 14} fill="url(#halo-glow)" />
        {/* Track */}
        <circle cx={C} cy={C} r={R} fill="none" stroke="var(--muted)" strokeWidth={STROKE} />
        {/* Estimated cycle — dashed, never solid */}
        <circle
          cx={C}
          cy={C}
          r={R}
          fill="none"
          stroke={ring ? 'var(--lavender-foreground)' : 'var(--muted-foreground)'}
          strokeOpacity={ring ? 0.55 : 0.35}
          strokeWidth={1.5}
          strokeDasharray="2 6"
          strokeLinecap="round"
        />
        {/* Recorded period days */}
        {ring?.periodFraction != null && (
          <m.circle
            cx={C}
            cy={C}
            r={R}
            fill="none"
            // Deepened blush so the arc itself meets the 3:1 non-text contrast bar on the card surface.
            stroke="color-mix(in oklch, var(--blush), var(--blush-foreground) 38%)"
            strokeWidth={STROKE}
            strokeLinecap="round"
            transform={`rotate(-90 ${C} ${C})`}
            initial={{ pathLength: 0 }}
            animate={{ pathLength: ring.periodFraction }}
          />
        )}
        {/* Elapsed days so far — thin plum line over the track */}
        {ring?.todayFraction != null && (
          <m.circle
            cx={C}
            cy={C}
            r={R}
            fill="none"
            stroke="var(--primary)"
            strokeOpacity={0.35}
            strokeWidth={3}
            strokeLinecap="round"
            transform={`rotate(-90 ${C} ${C})`}
            initial={{ pathLength: 0 }}
            animate={{ pathLength: ring.todayFraction }}
            transition={{ duration: 0.9, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
          />
        )}
        {/* Today pearl */}
        {today && (
          <m.g initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.7 }} style={{ originX: `${today.x}px`, originY: `${today.y}px` }}>
            <circle cx={today.x} cy={today.y} r={11} fill="var(--primary)" opacity={0.15} />
            <circle cx={today.x} cy={today.y} r={6.5} fill="var(--primary)" stroke="var(--card)" strokeWidth={2.5} />
          </m.g>
        )}
      </svg>
      <div aria-hidden="true" className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {model.dayCount ? (
          <>
            <span className="eyebrow text-muted-foreground">Day</span>
            <span className="metric text-metric-xl font-display font-light text-foreground">{model.dayCount}</span>
            <span className="mt-1 max-w-[9rem] text-caption text-muted-foreground">
              {model.estimatedCycleLength
                ? model.daysBeyondEstimate > 0
                  ? `${model.daysBeyondEstimate} beyond the ~${model.estimatedCycleLength}-day estimate`
                  : `of ~${model.estimatedCycleLength} · estimated`
                : 'since last recorded start'}
            </span>
          </>
        ) : (
          <span className="max-w-[9rem] text-caption text-muted-foreground">Latest start is after today</span>
        )}
      </div>
    </div>
  )
}

export function CycleHaloLegend() {
  return (
    <figcaption className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-caption text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <span className="h-1.5 w-4 rounded-full bg-[color-mix(in_oklch,var(--blush),var(--blush-foreground)_38%)]" aria-hidden="true" />
        Recorded period
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-0 w-4 border-t-2 border-dotted border-lavender-foreground/60" aria-hidden="true" />
        Estimated cycle
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
        Today
      </span>
    </figcaption>
  )
}

/**
 * Cycle Halo — canonical 2D/SVG view (redesign M4). Solid blush arc =
 * recorded period days; dashed lavender ring = the *estimated* cycle;
 * plum pearl = today. With no estimate yet, only a dashed outline and the
 * day count are drawn — no proportions are implied without data.
 */
function CycleHalo2D({ model, size = 220, showLegend = true, className }: CycleHalo2DProps) {
  return (
    <figure className={cn('flex flex-col items-center gap-4', className)}>
      <CycleHaloDial model={model} size={size} />
      {showLegend && <CycleHaloLegend />}
    </figure>
  )
}

export default CycleHalo2D
