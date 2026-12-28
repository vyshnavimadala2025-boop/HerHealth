import { cn } from '@/lib/utils'
import { SIRILA_MARK_PATHS, SIRILA_MARK_VIEWBOX } from './sirilaLogoMark'

export type SirilaLogoSize = 'sm' | 'md' | 'lg'
export type SirilaLogoVariant = 'lockup' | 'mark'
/**
 * auto    — follows the theme: deep forest sage in light mode, soft
 *           luminous sage in dark mode (both are --support-foreground).
 * on-dark — always the luminous sage, for surfaces that are dark in every
 *           theme (the hero-panel navbar and footer).
 */
export type SirilaLogoTone = 'auto' | 'on-dark'

interface SirilaLogoProps {
  size?: SirilaLogoSize
  variant?: SirilaLogoVariant
  tone?: SirilaLogoTone
  className?: string
}

const MARK_SIZE: Record<SirilaLogoSize, string> = {
  sm: 'h-6', // 24px — card titles, compact headers
  md: 'h-8', // 32px — navbars
  lg: 'h-11', // 44px — onboarding / hero-adjacent
}

const WORDMARK_SIZE: Record<SirilaLogoSize, string> = {
  sm: 'text-base',
  md: 'text-lg',
  lg: 'text-2xl',
}

/**
 * The SIRILA logo (redesign). A colour-graded vector mark plus, in the
 * lockup, a real-text "SIRILA" wordmark in the display face — so the
 * accessible name is the visible text, it translates, and it inherits the
 * surrounding text colour.
 *
 * Accessibility: in the lockup the mark is decorative (aria-hidden) and the
 * wordmark text names the logo; the mark-only variant is role="img" with
 * aria-label "SIRILA" (the SVG equivalent of alt="SIRILA").
 * Motion: a tiny lift when the enclosing link/button is hovered or focused,
 * disabled under prefers-reduced-motion (see .sirila-logo-mark in index.css).
 */
function SirilaLogo({ size = 'md', variant = 'lockup', tone = 'auto', className }: SirilaLogoProps) {
  const isMark = variant === 'mark'
  const mark = (
    <svg
      viewBox={SIRILA_MARK_VIEWBOX}
      className={cn('sirila-logo-mark w-auto shrink-0', MARK_SIZE[size])}
      {...(isMark ? { role: 'img', 'aria-label': 'SIRILA' } : { 'aria-hidden': true })}
      focusable="false"
    >
      {SIRILA_MARK_PATHS.map((p) => (
        <path key={p.id} d={p.d} data-part={p.id} />
      ))}
    </svg>
  )

  return (
    <span
      data-sirila-logo={variant}
      data-tone={tone}
      className={cn(
        'sirila-logo inline-flex items-center gap-2',
        tone === 'on-dark' && 'logo-tone-on-dark',
        className,
      )}
    >
      {mark}
      {!isMark && (
        <span className={cn('font-display font-medium tracking-tight', WORDMARK_SIZE[size])}>SIRILA</span>
      )}
    </span>
  )
}

export default SirilaLogo
