import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import NotEnoughData from '@/components/shared/NotEnoughData'
import HowThisWorks from '@/components/shared/HowThisWorks'
import { formatCount, type DisplayDay } from '@/features/activity/activityCalculations'
import { summarizeActivityTrend, HALF_MIN_DAYS, SAME_BAND_PERCENT, TREND_MIN_DAYS } from '@/features/activity/activityTrends'

interface ActivityTrendsCardProps {
  /** The last 30 local dates, oldest first. */
  days: DisplayDay[]
  dailyStepGoal: number | null
}

function describeChange(direction: 'higher' | 'lower' | 'same' | null, changePercent: number | null): string {
  if (direction === null || changePercent === null) return 'Not enough days in one of the two halves to compare yet.'
  if (direction === 'same') return 'About the same as the 15 days before.'
  return `About ${Math.abs(changePercent)}% ${direction} than the 15 days before.`
}

function ActivityTrendsCard({ days, dailyStepGoal }: ActivityTrendsCardProps) {
  const trend = summarizeActivityTrend(days, dailyStepGoal)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your last 30 days</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {trend.kind === 'not_enough_data' ? (
          <NotEnoughData title="Trends appear once you have enough days" have={trend.daysWithSteps} need={trend.need} unit="days with steps" />
        ) : (
          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-muted/40 p-4">
              <dt className="text-caption text-muted-foreground">Average steps, last 15 days</dt>
              <dd className="font-display text-xl tabular-nums text-foreground">{formatCount(trend.recentAverage)}</dd>
            </div>
            <div className="rounded-xl bg-muted/40 p-4">
              <dt className="text-caption text-muted-foreground">Average steps, 15 days before</dt>
              <dd className="font-display text-xl tabular-nums text-foreground">{formatCount(trend.earlierAverage)}</dd>
            </div>
            <div className="rounded-xl bg-muted/40 p-4 sm:col-span-2">
              <dt className="text-caption text-muted-foreground">Compared with before</dt>
              <dd className="text-sm text-foreground">{describeChange(trend.direction, trend.changePercent)}</dd>
            </div>
            <div className="rounded-xl bg-muted/40 p-4 sm:col-span-2">
              <dt className="text-caption text-muted-foreground">Days you reached your step goal</dt>
              <dd className="text-sm text-foreground">
                {trend.goalMetDays === null
                  ? 'Set a step goal to see this.'
                  : `${trend.goalMetDays} of the ${trend.daysWithSteps} days with steps`}
              </dd>
            </div>
          </dl>
        )}
        <HowThisWorks summary="How this trend works">
          <p>
            It splits the last 30 days into two halves of 15 and averages your steps in each, using only days that have steps.
            Days without data are left out, not counted as zero.
          </p>
          <p>
            You need {TREND_MIN_DAYS} days with steps before a trend appears, and {HALF_MIN_DAYS} in each half to compare them.
            A change under {SAME_BAND_PERCENT}% counts as about the same. This describes your own log only. It isn&apos;t a fitness
            or health assessment.
          </p>
        </HowThisWorks>
      </CardContent>
    </Card>
  )
}

export default ActivityTrendsCard
