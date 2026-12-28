import { Apple, ChevronDown, Dumbbell, Droplet, Heart, Moon, Scale, Sparkles, Waves } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { LifestyleFactorCard } from '@/features/lifestyleIntelligence/types'
import UntrackedFactorsPanel, { type UntrackedFactor } from '@/components/shared/UntrackedFactorsPanel'
import type { SourceStatus } from '@/components/shared/dataStateText'
import { describeTrackedFactor } from '@/components/shared/dataStateText'
import type { SleepSummary } from '@/features/sleepIntelligence/sleepCalculations'
import type { NutritionSummary } from '@/features/nutritionCompanion/nutritionCalculations'
import type { StressRecoverySummary } from '@/features/stressRecovery/stressRecoveryCalculations'

/**
 * Exercise, Mindfulness, Social Connection, and Work-Life Balance have no
 * dedicated tracked field anywhere in SIRILA today. They're listed once as
 * general context (UntrackedFactorsPanel) instead of expandable cards that
 * read "Current consistency: Not yet tracked", which could be mistaken for
 * zero. Sleep, Nutrition, Hydration, and Stress are built from
 * LifestyleIntelligencePage's real Stage 3 data below.
 */
const UNTRACKED_FACTORS: UntrackedFactor[] = [
  {
    key: 'exercise',
    icon: Dumbbell,
    label: 'Exercise',
    caption: 'Short, frequent movement breaks can be as supportive as longer sessions.',
  },
  {
    key: 'mindfulness',
    icon: Sparkles,
    label: 'Mindfulness',
    caption: 'Even a minute of slow, intentional breathing can shift how a moment feels.',
  },
  {
    key: 'social-connection',
    icon: Heart,
    label: 'Social Connection',
    caption: 'Even brief, genuine check-ins with people you care about can be grounding.',
  },
  {
    key: 'work-life-balance',
    icon: Scale,
    label: 'Work-Life Balance',
    caption: 'Small, protected pockets of downtime can help sustain balance over time.',
  },
]

/** Where each tracked factor is actually logged in SIRILA. */
const LOG_LINKS: Record<string, { label: string; href: string }> = {
  sleep: { label: 'Open Sleep Intelligence', href: '/sleep-intelligence' },
  nutrition: { label: 'Open Nutrition Companion', href: '/nutrition-companion' },
  hydration: { label: 'Open Nutrition Companion', href: '/nutrition-companion' },
  stress: { label: 'Open Stress & Recovery', href: '/stress-recovery' },
}

interface LifestyleFactorsSectionProps {
  sleepStatus: SourceStatus
  sleepSummary: SleepSummary
  nutritionStatus: SourceStatus
  nutritionSummary: NutritionSummary
  stressRecoveryStatus: SourceStatus
  stressRecoverySummary: StressRecoverySummary
}

/**
 * Reuses the same accessible <details>/<summary> expand pattern already
 * used on the Dashboard and Hormone Balance for "interactive" cards.
 */
function LifestyleFactorsSection({
  sleepStatus,
  sleepSummary,
  nutritionStatus,
  nutritionSummary,
  stressRecoveryStatus,
  stressRecoverySummary,
}: LifestyleFactorsSectionProps) {
  const sleep = describeTrackedFactor(
    sleepStatus,
    sleepSummary.hasSufficientData,
    `${sleepSummary.consistencyPercent}% of nights logged`,
    `Quality trend: ${sleepSummary.qualityTrend}`,
  )
  const nutrition = describeTrackedFactor(
    nutritionStatus,
    nutritionSummary.hasSufficientData,
    `${nutritionSummary.consistencyPercent}% of days logged`,
    `${nutritionSummary.totalMealsLogged} meals logged this month`,
  )
  const hydration = describeTrackedFactor(
    nutritionStatus,
    nutritionSummary.hasSufficientData && nutritionSummary.avgHydrationGlasses !== null,
    `Avg ${nutritionSummary.avgHydrationGlasses} glasses/day`,
    `Trend: ${nutritionSummary.hydrationTrend}`,
  )
  const stress = describeTrackedFactor(
    stressRecoveryStatus,
    stressRecoverySummary.hasSufficientData,
    `${stressRecoverySummary.consistencyPercent}% of days logged`,
    `Trend: ${stressRecoverySummary.stressTrend}`,
  )

  const lifestyleFactors: LifestyleFactorCard[] = [
    {
      key: 'sleep',
      icon: Moon,
      title: 'Sleep',
      description: 'Consistent, quality sleep supports the body’s natural rhythms.',
      consistency: sleep.statusText,
      observation: 'A steady sleep and wake schedule is one of the most supportive everyday habits.',
      tracked: true,
    },
    {
      key: 'nutrition',
      icon: Apple,
      title: 'Nutrition',
      description: 'Regular, balanced meals help support steady energy.',
      consistency: nutrition.statusText,
      observation: 'Regular meals with protein, fiber, and healthy fats can help avoid energy dips.',
      tracked: true,
    },
    {
      key: 'hydration',
      icon: Droplet,
      title: 'Hydration',
      description: 'Staying hydrated supports overall bodily function.',
      consistency: hydration.statusText,
      observation: 'Keeping water nearby throughout the day is a simple way to build the habit.',
      tracked: true,
    },
    {
      key: 'stress',
      icon: Waves,
      title: 'Stress',
      description: 'How the body responds to stress can shift day to day.',
      consistency: stress.statusText,
      observation: 'Small, repeatable moments of calm can support how you navigate stress over time.',
      tracked: true,
    },
  ]

  const weeklyProgress: Record<string, string> = {
    sleep: sleep.trendText,
    nutrition: nutrition.trendText,
    hydration: hydration.trendText,
    stress: stress.trendText,
  }

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="font-display text-lg text-foreground">Lifestyle Factors</h2>
        <p className="text-caption text-muted-foreground">
          General, educational information — not personalized medical guidance.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {lifestyleFactors.map((factor) => (
          <details
            key={factor.key}
            className="group rounded-2xl border border-border bg-card p-4 shadow-sm transition-shadow hover:shadow-md"
          >
            <summary className="flex cursor-pointer list-none items-start gap-3 marker:content-none focus-visible:ring-3 focus-visible:ring-ring/50">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lavender text-lavender-foreground">
                <factor.icon className="size-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">{factor.title}</p>
                <p className="text-caption text-muted-foreground">{factor.description}</p>
              </div>
              <ChevronDown
                className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
              <div className="flex items-center justify-between text-caption">
                <span className="text-muted-foreground">Current consistency</span>
                <span className="font-medium text-foreground">{factor.consistency}</span>
              </div>
              <div className="flex items-center justify-between text-caption">
                <span className="text-muted-foreground">Weekly progress</span>
                <span className="font-medium text-foreground">{weeklyProgress[factor.key]}</span>
              </div>
              <p className="text-caption text-muted-foreground">{factor.observation}</p>
              {LOG_LINKS[factor.key] && (
                <Link
                  to={LOG_LINKS[factor.key].href}
                  className="w-fit text-caption font-medium text-primary underline-offset-4 hover:underline"
                >
                  {LOG_LINKS[factor.key].label} →
                </Link>
              )}
            </div>
          </details>
        ))}
      </div>
      <UntrackedFactorsPanel
        title="Not recorded in SIRILA yet"
        description="There’s no way to log these in SIRILA yet, so nothing is shown for them — that’s not the same as zero."
        factors={UNTRACKED_FACTORS}
        columnsClassName="lg:grid-cols-4"
      />
    </section>
  )
}

export default LifestyleFactorsSection
