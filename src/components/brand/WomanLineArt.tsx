import type { CSSProperties, SVGProps } from 'react'
import { cn } from '@/lib/utils'
import { LINE_ART, LINE_ART_VIEWBOX, type LineArtVariant } from './lineArtVariants'

export type LineArtMotion = 'draw' | 'draw-breathe' | 'none'

interface WomanLineArtProps extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  variant: LineArtVariant
  /** Entrance/ambient motion. Every option renders a crisp, static outline under prefers-reduced-motion. */
  motion?: LineArtMotion
  /** Base stroke width in viewBox units (default 1.8 — thinner lines shimmer at small sizes). */
  strokeWidth?: number
  /**
   * Only for a MEANINGFUL image: supplies an accessible name and drops
   * aria-hidden. Omit it for decorative use (the default).
   */
  label?: string
  /** Delay before the stroke-draw starts, in ms. */
  delayMs?: number
}

/**
 * WomanLineArt — zero-dependency SVG library of SIRILA's editorial
 * continuous-line woman outlines (redesign M2). Colour is currentColor, so
 * `className="text-primary"` (or any token) themes it in light and dark.
 *
 * Motion is CSS-only (src/index.css: .line-art-draw / .line-art-breathe):
 * strokes draw in via pathLength-normalised dash offsets, then optionally
 * breathe very slightly. Under prefers-reduced-motion the CSS removes the
 * dash entirely, so the outline is fully drawn from the first frame.
 */
function WomanLineArt({
  variant,
  motion = 'draw',
  strokeWidth = 1.8,
  label,
  delayMs = 0,
  className,
  style,
  ...svgProps
}: WomanLineArtProps) {
  const art = LINE_ART[variant]
  const decorative = !label
  const animate = motion !== 'none'

  return (
    <svg
      viewBox={LINE_ART_VIEWBOX}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      data-variant={variant}
      data-motion={motion}
      {...(decorative ? { 'aria-hidden': true, focusable: false } : { role: 'img', 'aria-label': label })}
      className={cn(
        'line-art',
        animate && 'line-art-draw',
        motion === 'draw-breathe' && 'line-art-breathe',
        className,
      )}
      style={{ '--line-art-delay': `${delayMs}ms`, ...style } as CSSProperties}
      {...svgProps}
    >
      {art.strokes.map((stroke, index) => (
        <path
          key={index}
          d={stroke.d}
          pathLength={1}
          strokeWidth={strokeWidth * (stroke.weight ?? 1)}
          stroke={stroke.accent ? 'var(--line-accent, currentColor)' : 'currentColor'}
          style={{ '--line-art-i': index } as CSSProperties}
        />
      ))}
    </svg>
  )
}

export default WomanLineArt
