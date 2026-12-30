import { useId } from 'react'
import { m } from 'motion/react'
import { cn } from '@/lib/utils'
import { TIDE_MAX, segmentPath, type MoodTideModel, type TidePoint } from './moodTideModel'

const STEP = 44
const H = 120
const PAD_TOP = 8
const PAD_BOTTOM = 6

// Deepened series colours so the lines meet the 3:1 non-text contrast bar on card surfaces.
const SERIES = {
  mood: { label: 'Mood', color: 'color-mix(in oklch, var(--blush), var(--blush-foreground) 45%)' },
  energy: { label: 'Energy', color: 'color-mix(in oklch, var(--lavender), var(--lavender-foreground) 45%)' },
} as const

interface MoodTide2DProps {
  model: MoodTideModel
  /** Accessible chart title, e.g. "Mood and energy over the selected range". */
  ariaLabel: string
  className?: string
}

function y(value: number) {
  return PAD_TOP + (1 - value) * (H - PAD_TOP - PAD_BOTTOM)
}

function Series({ segments, color, gradientId }: { segments: TidePoint[][]; color: string; gradientId: string }) {
  const baseline = H - PAD_BOTTOM
  return (
    <>
      {segments.map((segment) => {
        const pts = segment.map((p) => ({ x: p.index * STEP + STEP / 2, y: y(p.value ?? 0) }))
        const key = `${segment[0].index}-${segment.length}`
        if (pts.length === 1) {
          return <circle key={key} cx={pts[0].x} cy={pts[0].y} r={3.5} fill={color} />
        }
        const line = segmentPath(pts, PAD_TOP, baseline)
        const area = `${line} L${pts[pts.length - 1].x},${baseline} L${pts[0].x},${baseline} Z`
        return (
          <g key={key}>
            <m.path d={area} fill={`url(#${gradientId})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }} />
            <m.path
              d={line}
              fill="none"
              stroke={color}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.1, ease: [0.65, 0, 0.35, 1] }}
            />
            {pts.map((p) => (
              <circle key={p.x} cx={p.x} cy={p.y} r={2.5} fill="var(--card)" stroke={color} strokeWidth={1.5} />
            ))}
          </g>
        )
      })}
    </>
  )
}

/**
 * Mood Tide — canonical 2D/SVG mood & energy chart (redesign M4), the
 * successor to the bar pattern on Insights → Trends. Gaps stay gaps; a
 * visually-hidden table carries every value for screen readers.
 */
function MoodTide2D({ model, ariaLabel, className }: MoodTide2DProps) {
  const uid = useId().replace(/:/g, '')
  const width = Math.max(model.total, 1) * STEP

  return (
    <figure className={cn('flex flex-col gap-3', className)}>
      <figcaption className="flex items-center gap-4 text-caption text-muted-foreground">
        {Object.values(SERIES).map((s) => (
          <span key={s.label} className="flex items-center gap-1.5">
            <span className="h-[3px] w-4 rounded-full" style={{ background: s.color }} aria-hidden="true" />
            {s.label}
          </span>
        ))}
        <span className="ml-auto metric">
          {model.recordedCount} of {model.total} with check-ins
        </span>
      </figcaption>
      <div className="overflow-x-auto pb-1">
        <svg
          viewBox={`0 0 ${width} ${H + 22}`}
          className="h-auto w-full min-w-[20rem]"
          style={{ maxHeight: 220 }}
          aria-hidden="true"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            {(['mood', 'energy'] as const).map((k) => (
              <linearGradient key={k} id={`${uid}-${k}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={SERIES[k].color} stopOpacity={0.28} />
                <stop offset="100%" stopColor={SERIES[k].color} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          {[0.25, 0.5, 0.75].map((g) => (
            <line key={g} x1={0} x2={width} y1={y(g)} y2={y(g)} stroke="var(--border)" strokeDasharray="2 5" />
          ))}
          <line x1={0} x2={width} y1={H - PAD_BOTTOM} y2={H - PAD_BOTTOM} stroke="var(--border)" />
          <Series segments={model.energy} color={SERIES.energy.color} gradientId={`${uid}-energy`} />
          <Series segments={model.mood} color={SERIES.mood.color} gradientId={`${uid}-mood`} />
          {model.labels.map((label, i) => (
            <text key={`${label}-${i}`} x={i * STEP + STEP / 2} y={H + 16} textAnchor="middle" fontSize={10} fill="var(--muted-foreground)">
              {label}
            </text>
          ))}
        </svg>
      </div>
      <table className="sr-only">
        <caption>{ariaLabel}</caption>
        <thead>
          <tr>
            <th scope="col">Period</th>
            <th scope="col">Mood (out of {TIDE_MAX})</th>
            <th scope="col">Energy (out of {TIDE_MAX})</th>
          </tr>
        </thead>
        <tbody>
          {model.labels.map((label, i) => {
            const find = (segments: TidePoint[][]) => segments.flat().find((p) => p.index === i)
            const mood = find(model.mood)
            const energy = find(model.energy)
            return (
              <tr key={`${label}-${i}`}>
                <th scope="row">{label}</th>
                <td>{mood?.value != null ? (mood.value * TIDE_MAX).toFixed(1) : 'No check-ins'}</td>
                <td>{energy?.value != null ? (energy.value * TIDE_MAX).toFixed(1) : 'No check-ins'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </figure>
  )
}

export default MoodTide2D
