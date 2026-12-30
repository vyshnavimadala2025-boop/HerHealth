import { Footprints } from 'lucide-react'
import PageHeader from '@/components/shared/PageHeader'
import Skeleton from '@/components/shared/Skeleton'
import ErrorState from '@/components/shared/ErrorState'
import HowThisWorks from '@/components/shared/HowThisWorks'
import Main from '@/components/shared/Main'
import { useActivityData } from '@/features/activity/useActivityData'
import { buildRecentDays, calculateStepStreak } from '@/features/activity/activityCalculations'
import TodayActivityCard from '@/features/activity/TodayActivityCard'
import WeeklyStepsChart from '@/features/activity/WeeklyStepsChart'
import ManualActivityForm from '@/features/activity/ManualActivityForm'
import MovementGoalForm from '@/features/activity/MovementGoalForm'
import WaterTracker from '@/features/activity/WaterTracker'
import ActivityTrendsCard from '@/features/activity/ActivityTrendsCard'
import Entitled from '@/features/entitlements/Entitled'

/**
 * Activity & Water (platform-enhancement P1, doc 05). Development-only
 * preview: its tables come from migration 0027c, which has not been verified or
 * applied, so the route is registered only in development builds.
 */
function ActivityPage() {
  const { status, today, activity, hydration, goal, retry, saveActivity, saveGoal, setWater } = useActivityData()
  const days = buildRecentDays(activity, today)
  const monthDays = buildRecentDays(activity, today, 30)
  const streak = calculateStepStreak(days, goal?.dailySteps ?? null)

  return (
    <Main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 py-8 animate-in fade-in duration-500 motion-reduce:animate-none sm:p-6">
      <p role="note" className="rounded-xl border border-dashed border-border bg-muted/40 px-4 py-3 text-caption text-muted-foreground">
        Development preview. Activity and water tracking need new database tables (migration 0027c) that haven&apos;t been applied yet,
        so this page isn&apos;t in the live app yet.
      </p>

      <div className="flex flex-col items-start gap-4">
        <div className="flex size-14 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <Footprints className="size-6" aria-hidden="true" />
        </div>
        <PageHeader
          title="Activity & Water"
          description="Keep track of your daily steps, movement and water, at your own pace."
          uses="Steps, distance, active minutes and glasses of water you enter. Phone sync is planned for the mobile app."
          captions={['A personal wellness log, not a medical measurement.']}
        />
      </div>

      {status === 'loading' && (
        <div role="status" aria-label="Loading your activity" className="flex flex-col gap-4">
          <Skeleton className="h-48 w-full rounded-2xl" />
          <Skeleton className="h-40 w-full rounded-2xl" />
        </div>
      )}

      {status === 'error' && (
        <ErrorState
          message="We couldn't load your activity. If you're running this preview locally, the activity tables (migration 0027c) may not be set up yet."
          onRetry={retry}
        />
      )}

      {status === 'ready' && (
        <>
          <TodayActivityCard days={days} goal={goal} />
          <WaterTracker today={today} days={hydration} onChange={setWater} />
          <WeeklyStepsChart days={days} dailyStepGoal={goal?.dailySteps ?? null} streak={streak} />
          <Entitled feature="advanced_activity">
            <ActivityTrendsCard days={monthDays} dailyStepGoal={goal?.dailySteps ?? null} />
          </Entitled>
          <ManualActivityForm today={today} onSave={saveActivity} />
          <MovementGoalForm key={`${goal?.dailySteps}-${goal?.dailyActiveMinutes}`} goal={goal} onSave={saveGoal} />
          <HowThisWorks summary="How these numbers work">
            <p>Each day shows one source. Phone or watch data, once available, is shown in place of numbers you typed; the two are never added together.</p>
            <p>Days without data are shown as gaps, not zeros. The weekly average uses only days that have data.</p>
            <p>Your streak counts consecutive days you met your step goal. Today counts once you reach it, and doesn&apos;t break the streak before then.</p>
          </HowThisWorks>
        </>
      )}
    </Main>
  )
}

export default ActivityPage
