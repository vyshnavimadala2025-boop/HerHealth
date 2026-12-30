import type React from 'react'
import { Link } from 'react-router-dom'
import { CalendarHeart, FlaskConical, HeartPulse } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '@/components/ui/card'
import ProgressRing from '@/components/shared/ProgressRing'
import Skeleton from '@/components/shared/Skeleton'
import EmptyState from '@/components/shared/EmptyState'
import PrivacyBadge from '@/components/shared/PrivacyBadge'
import CycleHaloSlot from '@/features/visuals/CycleHaloSlot'
import MoodTide2D from '@/features/visuals/MoodTide2D'
import GrowthBloomSlot from '@/features/visuals/GrowthBloomSlot'
import InsightProvenance from '@/components/shared/InsightProvenance'
import { buildCycleHaloModel } from '@/features/visuals/cycleHaloModel'
import { buildMoodTideModel } from '@/features/visuals/moodTideModel'
import { buildGrowthBloomModel } from '@/features/visuals/growthBloomModel'
import ThemeSwitcher from '@/features/theme/ThemeSwitcher'
import WomanLineArt from '@/components/brand/WomanLineArt'
import SirilaLotusProfile2D from '@/components/brand/SirilaLotusProfile2D'
import { LINE_ART, LINE_ART_VARIANTS } from '@/components/brand/lineArtVariants'

const colorTokens = [
  { swatchClass: 'bg-primary', label: 'Primary (plum)' },
  { swatchClass: 'bg-secondary', label: 'Secondary' },
  { swatchClass: 'bg-accent', label: 'Accent' },
  { swatchClass: 'bg-muted', label: 'Muted' },
  { swatchClass: 'bg-support', label: 'Support (sage)' },
  { swatchClass: 'bg-lavender', label: 'Lavender' },
  { swatchClass: 'bg-blush', label: 'Blush' },
  { swatchClass: 'bg-peach', label: 'Peach' },
  { swatchClass: 'bg-attention', label: 'Attention' },
  { swatchClass: 'bg-destructive', label: 'Destructive' },
] as const

const phaseTokens = [
  { swatchClass: 'bg-phase-menstrual text-phase-menstrual-foreground', label: 'Menstrual' },
  { swatchClass: 'bg-phase-follicular text-phase-follicular-foreground', label: 'Follicular' },
  { swatchClass: 'bg-phase-ovulatory text-phase-ovulatory-foreground', label: 'Ovulatory' },
  { swatchClass: 'bg-phase-luteal text-phase-luteal-foreground', label: 'Luteal' },
] as const

const shadowLevels = [
  { shadowClass: 'shadow-xs', label: 'xs' },
  { shadowClass: 'shadow-sm', label: 'sm' },
  { shadowClass: 'shadow-md', label: 'md' },
  { shadowClass: 'shadow-lg', label: 'lg' },
  { shadowClass: 'shadow-xl', label: 'xl' },
] as const


/*
 * Design-reference inputs ONLY for this public /design-system page — they
 * are rendered under an explicit "Illustrative example" label and never
 * appear in the product. Real screens pass the user's own records.
 */
const EXAMPLE_TODAY = '2026-12-28'
const exampleHalo = buildCycleHaloModel(
  [
    { id: 'a', startDate: '2026-12-15', endDate: '2026-12-19', note: null, createdAt: '', updatedAt: '' },
    { id: 'b', startDate: '2026-11-17', endDate: '2026-11-21', note: null, createdAt: '', updatedAt: '' },
  ],
  EXAMPLE_TODAY,
)!
const exampleTide = buildMoodTideModel(
  ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label, i) => ({
    label,
    moodAverage: [4, 3.5, null, 3, 4, 4.5, 4][i],
    energyAverage: [3, 3, null, 2.5, 3.5, 4, 3.5][i],
    entryCount: i === 2 ? 0 : 1,
  })),
)
const exampleBloom = buildGrowthBloomModel({ currentWeek: 22, trimester: 2, daysUntilDue: 126, isPastDue: false })

function DesignSystemPage() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-12 p-6 py-12">
      <section className="flex flex-col gap-2">
        <p className="text-caption text-muted-foreground uppercase tracking-wide">
          Design system
        </p>
        <h1 className="text-display font-display">SIRILA</h1>
        <p className="text-body-lg text-muted-foreground max-w-xl">
          Foundation tokens for color, typography, elevation, and motion used across the
          product.
        </p>
      </section>

      {import.meta.env.DEV && (
        <Link
          to="/design-system/carebox"
          className="flex w-fit items-center gap-2 rounded-2xl border border-attention bg-attention/40 px-4 py-3 text-sm text-attention-foreground hover:bg-attention/60"
        >
          <FlaskConical className="size-4" aria-hidden="true" />
          CareBox prototype (development only) →
        </Link>
      )}

      <section className="flex flex-col gap-4">
        <h2 className="text-heading font-display">Color</h2>
        <p className="max-w-xl text-caption text-muted-foreground">
          Deep plum as the primary anchor, with sage, lavender, blush, and peach as restrained
          accent tones — never used as large fills, only for icon circles, badges, and small
          highlights. Page background (<code className="text-foreground">--background</code>, warm
          ivory) is deliberately a different tone than card surfaces (
          <code className="text-foreground">--card</code>, near-white) — that two-tone contrast is
          the elevation system: a card visibly lifts off the page without needing a heavy shadow.
        </p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {colorTokens.map((token) => (
            <div key={token.label} className="flex flex-col gap-2">
              <div
                className={`${token.swatchClass} h-16 rounded-lg border border-border shadow-sm`}
              />
              <span className="text-caption text-muted-foreground">{token.label}</span>
            </div>
          ))}
        </div>
        <h3 className="mt-2 text-body-lg font-display">Cycle phases</h3>
        <p className="max-w-xl text-caption text-muted-foreground">
          Semantic aliases over the existing palette (no new hues). Every foreground/background pair is
          checked against WCAG AA in both themes by <code className="text-foreground">src/styles/tokenContrast.test.ts</code>.
        </p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {phaseTokens.map((token) => (
            <div
              key={token.label}
              className={`${token.swatchClass} flex h-16 items-center justify-center rounded-lg text-sm font-medium`}
            >
              {token.label}
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-heading font-display">Typography</h2>
        <div className="flex flex-col gap-3">
          <p className="text-display font-display">Display</p>
          <p className="text-heading font-display">Heading</p>
          <p className="text-body-lg">Body large</p>
          <p className="text-body">Body</p>
          <p className="text-caption text-muted-foreground">Caption</p>
          <p className="eyebrow text-muted-foreground">Eyebrow · Rule-based · Last 28 days</p>
          <div className="flex items-baseline gap-6">
            <p className="metric text-metric-xl font-light">28</p>
            <p className="metric text-metric font-medium">72%</p>
            <p className="text-caption text-muted-foreground">Metric numerals are tabular — digits never shift as values change.</p>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-heading font-display">Elevation</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {shadowLevels.map((level) => (
            <div
              key={level.label}
              className={`${level.shadowClass} flex h-16 items-center justify-center rounded-lg bg-card text-caption text-muted-foreground`}
            >
              {level.label}
            </div>
          ))}
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blush via-lavender to-support p-6">
          <div className="surface-glass rounded-xl p-4 text-caption text-foreground">
            <code>surface-glass</code> — the single theme-aware glass tier.
          </div>
        </div>
      </section>

      <Separator />

      <section className="flex flex-col gap-4">
        <h2 className="text-heading font-display">Components</h2>

        <div className="flex flex-wrap items-center gap-2">
          <Button>Default</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Destructive</Button>
          <Button variant="link">Link</Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge>Default</Badge>
          <Badge variant="secondary">Secondary</Badge>
          <Badge variant="outline">Outline</Badge>
          <Badge variant="destructive">Destructive</Badge>
        </div>

        <Card className="max-w-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <HeartPulse className="size-5 text-primary" />
              Card title
            </CardTitle>
            <CardDescription>Supporting description text.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ds-email">Email</Label>
              <Input id="ds-email" type="email" placeholder="you@example.com" />
            </div>
          </CardContent>
          <CardFooter>
            <Button className="w-full">Continue</Button>
          </CardFooter>
        </Card>
      </section>

      <Separator />

      <section className="flex flex-col gap-6">
        <h2 className="text-heading font-display">Stage 5a — new shared primitives</h2>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">ProgressRing</p>
          <div className="flex flex-wrap items-center gap-6">
            <ProgressRing value={71} label="5 of 7 days, 71%" colorClassName="text-primary">
              <span className="font-sans text-sm font-semibold tabular-nums">5/7</span>
            </ProgressRing>
            <ProgressRing value={60} label="3 of 5 goal sessions, 60%" colorClassName="text-support">
              <span className="font-sans text-sm font-semibold tabular-nums">60%</span>
            </ProgressRing>
            <ProgressRing value={50} label="Day 14 of 28" size={72} strokeWidth={6} colorClassName="text-blush-foreground">
              <span className="font-sans text-xs font-semibold tabular-nums">Day 14</span>
            </ProgressRing>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">Skeleton</p>
          <div className="flex flex-col gap-2 max-w-sm">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-20 w-full" />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">EmptyState</p>
          <EmptyState
            icon={CalendarHeart}
            title="No entries yet"
            description="This is a design-system preview of the shared empty-state pattern."
            action={<Button size="sm" variant="outline">Example action</Button>}
            className="max-w-sm"
          />
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">PrivacyBadge</p>
          <PrivacyBadge />
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">Notice / alert (left accent bar, not a boxed banner)</p>
          <div className="flex max-w-sm items-start gap-2.5 rounded-xl border-l-2 border-attention bg-attention/[0.07] px-3.5 py-3 text-caption text-attention-foreground">
            <FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p className="leading-relaxed">Example notice text using the shared attention treatment.</p>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-heading font-display">Lotus Woman Profile emblem</h2>
          <p className="max-w-xl text-caption text-muted-foreground">
            One canonical geometry shared by the 2D SVG and the 3D extrusion. Antique gold in light mode, champagne
            gold in dark mode (and on always-dark surfaces via <code className="text-foreground">lotus-tone-luminous</code>).
            Blooms in, then floats; static with reduced motion.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <figure className="rounded-2xl border border-border bg-card p-6 shadow-sm">
            <SirilaLotusProfile2D className="mx-auto block h-auto w-full max-w-sm" />
            <figcaption className="mt-2 text-center text-caption text-muted-foreground">Theme surface</figcaption>
          </figure>
          <figure className="lotus-tone-luminous rounded-2xl bg-hero-panel p-6 shadow-sm">
            <SirilaLotusProfile2D delayMs={200} className="mx-auto block h-auto w-full max-w-sm" />
            <figcaption className="mt-2 text-center text-caption text-hero-panel-foreground/70">Hero panel (luminous)</figcaption>
          </figure>
        </div>
      </section>

      <section className="flex flex-col gap-6">
        <div>
          <h2 className="text-heading font-display">Woman line art</h2>
          <p className="max-w-xl text-caption text-muted-foreground">
            Editorial continuous-line outlines in <code className="text-foreground">currentColor</code>. Strokes draw
            in once, then may breathe gently; with reduced motion they render complete and still. Decorative by
            default (<code className="text-foreground">aria-hidden</code>).
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {LINE_ART_VARIANTS.map((variant, i) => (
            <figure
              key={variant}
              className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-4 shadow-sm"
              style={{ '--line-accent': 'var(--hero-panel-accent)' } as React.CSSProperties}
            >
              <WomanLineArt variant={variant} motion="draw-breathe" delayMs={i * 120} className="h-48 w-auto text-primary" />
              <figcaption className="text-center">
                <p className="text-sm font-medium text-foreground">{variant}</p>
                <p className="text-caption text-muted-foreground">{LINE_ART[variant].surfaces.join(' · ')}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-heading font-display">Signature visuals</h2>
            <p className="max-w-xl text-caption text-muted-foreground">
              Canonical 2D views. On capable desktops a 3D layer may enhance them; these remain the accessible,
              reduced-motion and mobile version.
            </p>
          </div>
          <ThemeSwitcher />
        </div>
        <p className="eyebrow text-attention-foreground">Illustrative example — not real data</p>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card p-6 shadow-sm">
            <CycleHaloSlot model={exampleHalo} />
          </div>
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card p-6 shadow-sm">
            <GrowthBloomSlot model={exampleBloom} />
            <p className="text-caption text-muted-foreground">Growth Bloom · week 22</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm md:col-span-2">
            <MoodTide2D model={exampleTide} ariaLabel="Example mood and energy chart" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <InsightProvenance kind="rule-based" detail="from 12 check-ins" />
          <InsightProvenance kind="estimate" />
          <InsightProvenance kind="your-data" />
          <InsightProvenance kind="education" />
        </div>
      </section>

      <Separator />

      <section className="flex flex-col gap-3">
        <h2 className="text-heading font-display">Motion</h2>
        <p className="max-w-xl text-caption text-muted-foreground">
          Restrained by design — &quot;quiet luxury,&quot; not an animated website. Page-level content
          fades and lifts in once on mount (
          <code className="text-foreground">animate-in fade-in slide-in-from-bottom-2 duration-500</code>
          ), never on every re-render. Every animated element also carries{' '}
          <code className="text-foreground">motion-reduce:animate-none</code>, and the app additionally
          disables all animation/transition duration globally under{' '}
          <code className="text-foreground">prefers-reduced-motion: reduce</code> (see{' '}
          <code className="text-foreground">src/index.css</code>). No parallax on text, no confetti.
        </p>
        <p className="max-w-xl text-caption text-muted-foreground">
          Tempo tokens: <code className="text-foreground">--dur-instant</code> 120ms ·{' '}
          <code className="text-foreground">--dur-quick</code> 200ms · <code className="text-foreground">--dur-base</code>{' '}
          320ms · <code className="text-foreground">--dur-slow</code> 600ms; easings{' '}
          <code className="text-foreground">ease-soft</code> and <code className="text-foreground">ease-calm</code>.
        </p>
      </section>
    </div>
  )
}

export default DesignSystemPage
