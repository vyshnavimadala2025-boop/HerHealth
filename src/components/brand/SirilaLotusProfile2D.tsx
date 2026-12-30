import { useId, type CSSProperties, type SVGProps } from 'react'
import { cn } from '@/lib/utils'
import { LOTUS_LAYERS, LOTUS_VIEWBOX } from './sirilaLotusProfileGeometry'

interface SirilaLotusProfile2DProps extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  /** Entrance bloom + gentle float. Under prefers-reduced-motion it is always static. */
  animated?: boolean
  /** Only for a meaningful (non-decorative) use: gives it an accessible name. */
  label?: string
  delayMs?: number
}

/**
 * SIRILA Lotus Woman Profile — 2D (redesign). Renders the canonical layered
 * geometry from sirilaLotusProfileGeometry.ts (the same paths the 3D scene
 * extrudes) in a warm brushed-gold gradient driven by --lotus-gold-* tokens:
 * rich antique gold in light mode, luminous champagne gold in dark mode.
 *
 * Motion (CSS, src/index.css): each layer back-to-front first traces its
 * outline, then blooms into a gold fill; the emblem then floats gently.
 * With reduced motion it renders filled and still from the first frame.
 */
function SirilaLotusProfile2D({ animated = true, label, delayMs = 0, className, style, ...svgProps }: SirilaLotusProfile2DProps) {
  const uid = useId().replace(/:/g, '')
  const gold = `lotus-gold-${uid}`
  const sheen = `lotus-sheen-${uid}`

  return (
    <svg
      viewBox={LOTUS_VIEWBOX}
      data-emblem="sirila-lotus-profile"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true, focusable: false })}
      className={cn('sirila-lotus', animated && 'lotus-bloom lotus-float', className)}
      style={{ '--lotus-delay': `${delayMs}ms`, ...style } as CSSProperties}
      {...svgProps}
    >
      <defs>
        {/* Brushed gold: a diagonal multi-stop sweep reads as metal catching light. */}
        <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--lotus-gold-2)" />
          <stop offset="28%" stopColor="var(--lotus-gold-3)" />
          <stop offset="52%" stopColor="var(--lotus-gold-1)" />
          <stop offset="76%" stopColor="var(--lotus-gold-2)" />
          <stop offset="100%" stopColor="var(--lotus-gold-1)" />
        </linearGradient>
        {/* Fine horizontal "brush" streaks, very low contrast. */}
        <linearGradient id={sheen} x1="0" y1="0" x2="0" y2="1" spreadMethod="repeat" gradientTransform="scale(1 0.012)">
          <stop offset="0%" stopColor="white" stopOpacity="0.1" />
          <stop offset="50%" stopColor="white" stopOpacity="0" />
          <stop offset="100%" stopColor="white" stopOpacity="0.1" />
        </linearGradient>
      </defs>
      {LOTUS_LAYERS.map((layer) => (
        <g key={layer.id} data-layer={layer.id} style={{ '--lotus-i': layer.zIndex } as CSSProperties}>
          {layer.paths.map((path) => (
            <g key={path.id}>
              <path d={path.d} pathLength={1} fill={`url(#${gold})`} stroke={`url(#${gold})`} strokeWidth={1.5} strokeLinejoin="round" />
              <path className="lotus-sheen" d={path.d} fill={`url(#${sheen})`} />
            </g>
          ))}
        </g>
      ))}
    </svg>
  )
}

export default SirilaLotusProfile2D
