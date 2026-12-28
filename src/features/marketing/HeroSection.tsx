import { lazy, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { HeartPulse, Leaf, Lock, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import SceneSlot from '@/features/visuals/SceneSlot'
import LivingOrb2D from '@/features/visuals/LivingOrb2D'
import WomanLineArt from '@/components/brand/WomanLineArt'

const LivingOrbScene = lazy(() => import('@/features/visuals/three/LivingOrbScene'))

const WORDMARK = 'SIRILA'

/*
 * Every claim here is true of the product today. The previous banner
 * artwork had "AI-powered" copy baked into the image; conversational AI is
 * unavailable, so that wording is intentionally gone. Insights are
 * described as what they are: explained, and built from your own logs.
 */
const PILLARS = [
  { icon: Lock, title: 'Private by design', body: 'Your records stay connected to your account only.' },
  { icon: ShieldCheck, title: 'Honest insights', body: 'Rule-based and explained — built from your own logs.' },
  { icon: Leaf, title: 'Holistic wellness', body: 'Cycle, mood, sleep, stress and goals in one calm place.' },
  { icon: HeartPulse, title: 'Preventive care', body: 'Gentle reminders and education — never a diagnosis.' },
]

/**
 * Landing hero (redesign M5). Real HTML heading and copy (previously baked
 * into a 2.2 MB image and invisible to screen readers and translation),
 * with the S0 Living Orb: a lazy WebGL scene on capable desktops, a CSS
 * orb everywhere else (reduced motion, mobile, no WebGL, Save-Data).
 */
function HeroSection() {
  return (
    <section className="relative isolate flex min-h-[calc(100svh-57px)] flex-col overflow-hidden bg-hero-panel text-hero-panel-foreground">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background: [
            'radial-gradient(60% 70% at 78% 40%, color-mix(in oklch, var(--hero-panel-accent), transparent 80%) 0%, transparent 70%)',
            'radial-gradient(50% 60% at 10% 100%, color-mix(in oklch, var(--lavender), transparent 88%) 0%, transparent 70%)',
          ].join(', '),
        }}
      />

      <div className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-6 px-4 pt-6 pb-6 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pt-6">
        <div className="order-2 flex flex-col gap-6 lg:order-1">
          <p className="eyebrow text-hero-panel-accent">Your private wellness companion</p>
          <h1 className="font-display text-[clamp(3.5rem,11vw,7.5rem)] leading-[0.95] font-light tracking-[-0.03em]">
            <span className="sr-only">SIRILA — Smart Intelligent Responsive Insights Life Assistant</span>
            <span aria-hidden="true" className="sirila-wordmark-breathe">
              {WORDMARK.split('').map((letter, i) => (
                <span key={i} className="sirila-letter" style={{ animationDelay: `${120 + i * 90}ms` }}>
                  {letter}
                </span>
              ))}
            </span>
          </h1>
          <p className="max-w-md text-body-lg text-hero-panel-foreground/80">
            Understand your cycle, mood and energy, notice your own patterns, and build a calmer, more informed
            wellness routine — privately, at your pace.
          </p>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:gap-3">
            <Button
              asChild
              size="lg"
              className="w-full bg-hero-panel-foreground text-hero-panel transition-transform duration-200 hover:-translate-y-0.5 hover:bg-hero-panel-foreground/90 sm:w-auto"
            >
              <Link to="/signup">Begin Your Journey</Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="w-full border-hero-panel-foreground/40 bg-transparent text-hero-panel-foreground transition-transform duration-200 hover:-translate-y-0.5 hover:bg-hero-panel-foreground/10 sm:w-auto"
            >
              <a href="#products">Explore SIRILA</a>
            </Button>
          </div>
        </div>

        <div className="relative order-1 mx-auto w-full max-w-[13rem] sm:max-w-sm lg:order-2 lg:max-w-none">
          <SceneSlot
            twin={<LivingOrb2D />}
            scene={(lifecycle) => <LivingOrbScene lifecycle={lifecycle} />}
          />
          {/* Editorial contour in front of the orb (redesign M2): decorative, theme-independent on this dark panel. */}
          <WomanLineArt
            variant="hero-poise"
            motion="draw-breathe"
            delayMs={500}
            strokeWidth={1.5}
            className="pointer-events-none absolute inset-x-0 top-[6%] z-20 mx-auto h-[88%] w-auto text-hero-panel-foreground/85"
            style={{ '--line-accent': 'var(--peach)' } as CSSProperties}
          />
        </div>
      </div>

      <ul className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-3 px-4 pb-8 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        {PILLARS.map(({ icon: Icon, title, body }) => (
          <li
            key={title}
            className="flex items-start gap-3 rounded-2xl border border-hero-panel-foreground/12 bg-hero-panel-foreground/[0.04] p-4 backdrop-blur-sm"
          >
            <Icon className="mt-0.5 size-5 shrink-0 text-hero-panel-accent" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium">{title}</p>
              <p className="text-caption text-hero-panel-foreground/65">{body}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default HeroSection
