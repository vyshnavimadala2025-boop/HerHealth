import { Briefcase, Droplet, Footprints, Home, Moon, Smartphone, Sun, Waves } from 'lucide-react'
import MetricCardGrid, { type MetricCard } from '@/components/shared/MetricCardGrid'
import UntrackedFactorsPanel, { type UntrackedFactor } from '@/components/shared/UntrackedFactorsPanel'
import type { SourceStatus } from '@/components/shared/dataStateText'
import { describeTrackedFactor } from '@/components/shared/dataStateText'
import type { SleepSummary } from '@/features/sleepIntelligence/sleepCalculations'
import type { NutritionSummary } from '@/features/nutritionCompanion/nutritionCalculations'
import type { StressRecoverySummary } from '@/features/stressRecovery/stressRecoveryCalculations'

const TRACKED_ACCENT = 'bg-lavender text-lavender-foreground'

/**
 * Movement, Outdoor Time, Screen Time, Work Environment, and
 * Environmental Comfort have no tracked field anywhere in SIRILA today.
 * They're listed once, as educational context, under a plain explanation
 * (UntrackedFactorsPanel) — never as metric cards reading "Not yet
 * tracked", which looked like empty readings and could be mistaken for
 * zero activity. Sleep Quality, Hydration, and Stress are built from real
 * Stage 3 data below, and link to where they're logged when there isn't
 * enough data yet.
 */
const UNTRACKED_FACTORS: UntrackedFactor[] = [
  {
    key: 'movement',
    icon: Footprints,
    label: 'Movement',
    caption: 'Gentle, regular movement supports mood and energy.',
  },
  {
    key: 'outdoor-time',
    icon: Sun,
    label: 'Outdoor Time',
    caption: 'Time outdoors is often associated with a lift in mood.',
  },
  {
    key: 'screen-time',
    icon: Smartphone,
    label: 'Screen Time',
    caption: 'Mindful screen breaks can support focus and rest.',
  },
  {
    key: 'work-environment',
    icon: Briefcase,
    label: 'Work Environment',
    caption: 'A comfortable workspace can support focus and ease.',
  },
  {
    key: 'environmental-comfort',
    icon: Home,
    label: 'Environmental Comfort',
    caption: 'A comfortable surrounding space can support general ease.',
  },
]

/** Link to the real logging page only once loading finished and there isn't enough data yet. */
function logAction(sourceStatus: SourceStatus, hasData: boolean, label: string, href: string): MetricCard['action'] {
  return sourceStatus === 'ready' && !hasData ? { label, href } : undefined
}

interface TodaySnapshotProps {
  status: 'loading' | 'ready' | 'error'
  sleepStatus: SourceStatus
  sleepSummary: SleepSummary
  nutritionStatus: SourceStatus
  nutritionSummary: NutritionSummary
  stressRecoveryStatus: SourceStatus
  stressRecoverySummary: StressRecoverySummary
}

function TodaySnapshot({
  status,
  sleepStatus,
  sleepSummary,
  nutritionStatus,
  nutritionSummary,
  stressRecoveryStatus,
  stressRecoverySummary,
}: TodaySnapshotProps) {
  const sleep = describeTrackedFactor(
    sleepStatus,
    sleepSummary.hasSufficientData,
    sleepSummary.qualityTrend,
    'From Sleep Intelligence',
  )
  const hydration = describeTrackedFactor(
    nutritionStatus,
    nutritionSummary.hasSufficientData && nutritionSummary.avgHydrationGlasses !== null,
    `Avg ${nutritionSummary.avgHydrationGlasses} glasses/day`,
    'From Nutrition Companion',
  )
  const stress = describeTrackedFactor(
    stressRecoveryStatus,
    stressRecoverySummary.hasSufficientData,
    stressRecoverySummary.stressTrend,
    'From Stress & Recovery',
  )

  const cards: MetricCard[] = [
    {
      key: 'sleep-quality',
      icon: Moon,
      label: 'Sleep Quality',
      status: sleep.statusText,
      trend: sleep.trendText,
      caption: 'Restful, consistent sleep supports the body’s natural rhythms.',
      accentClassName: TRACKED_ACCENT,
      tracked: true,
      action: logAction(sleepStatus, sleepSummary.hasSufficientData, 'Log sleep', '/sleep-intelligence'),
    },
    {
      key: 'hydration',
      icon: Droplet,
      label: 'Hydration',
      status: hydration.statusText,
      trend: hydration.trendText,
      caption: 'Staying hydrated throughout the day supports overall wellbeing.',
      accentClassName: TRACKED_ACCENT,
      tracked: true,
      action: logAction(
        nutritionStatus,
        nutritionSummary.hasSufficientData && nutritionSummary.avgHydrationGlasses !== null,
        'Log hydration',
        '/nutrition-companion',
      ),
    },
    {
      key: 'stress',
      icon: Waves,
      label: 'Stress',
      status: stress.statusText,
      trend: stress.trendText,
      caption: 'How the body responds to stress can shift throughout the day.',
      accentClassName: TRACKED_ACCENT,
      tracked: true,
      action: logAction(stressRecoveryStatus, stressRecoverySummary.hasSufficientData, 'Log stress & recovery', '/stress-recovery'),
    },
  ]

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="font-display text-lg text-foreground">Today&apos;s Lifestyle Snapshot</h2>
        <p className="text-caption text-muted-foreground">
          A snapshot of the everyday factors that may influence how you feel.
        </p>
      </div>
      <MetricCardGrid status={status} cards={cards} columnsClassName="grid grid-cols-1 gap-4 sm:grid-cols-3" />
      <UntrackedFactorsPanel
        title="Not recorded in SIRILA yet"
        description="SIRILA doesn’t have a way to log these yet, so there’s nothing to show for them — that’s not the same as zero. They’re here as gentle, general context."
        factors={UNTRACKED_FACTORS}
      />
    </section>
  )
}

export default TodaySnapshot
