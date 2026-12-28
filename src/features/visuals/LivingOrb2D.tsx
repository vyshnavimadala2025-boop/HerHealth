import { cn } from '@/lib/utils'

/**
 * S0 Living Orb — 2D twin (redesign M5). Layered radial gradients that
 * read as a soft, lit sphere, breathing via the existing sirila-breathe
 * keyframe (neutralised by the global reduced-motion rule). Decorative.
 */
function LivingOrb2D({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn('relative aspect-square w-full', className)}>
      <div
        className="absolute inset-[6%] rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, color-mix(in oklch, var(--hero-panel-accent), transparent 55%) 0%, transparent 70%)' }}
      />
      <div
        className="absolute inset-[14%] rounded-full sirila-wordmark-breathe"
        style={{
          background: [
            'radial-gradient(circle at 34% 28%, color-mix(in oklch, var(--peach), white 30%) 0%, transparent 32%)',
            'radial-gradient(circle at 62% 70%, color-mix(in oklch, var(--hero-panel-accent), transparent 10%) 0%, transparent 55%)',
            'radial-gradient(circle at 50% 50%, oklch(0.42 0.11 325) 0%, oklch(0.26 0.08 325) 62%, color-mix(in oklch, var(--peach), transparent 40%) 100%)',
          ].join(', '),
          boxShadow: '0 0 80px 10px color-mix(in oklch, var(--hero-panel-accent), transparent 75%)',
        }}
      />
    </div>
  )
}

export default LivingOrb2D
