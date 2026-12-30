import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { parseLocalDate } from '@/features/periods/dateUtils'
import { formatCount, summarizeSteps, type DisplayDay } from '@/features/activity/activityCalculations'

interface WeeklyStepsChartProps {
  days: DisplayDay[]
  dailyStepGoal: number | null
  streak: number
}

function weekday(date: string): string {
  return parseLocalDate(date).toLocaleDateString('en-US', { weekday: 'short' })
}

/**
 * Last 7 days as bars. A day without data is a gap with a dashed outline,
 * not a zero-height bar. A visually hidden list repeats every value for
 * screen readers.
 */
function WeeklyStepsChart({ days, dailyStepGoal, streak }: WeeklyStepsChartProps) {
  const summary = summarizeSteps(days)
  const max = Math.max(dailyStepGoal ?? 0, ...days.map((day) => day.row?.steps ?? 0), 1)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Last 7 days</CardTitle>
        <CardDescription>
          {summary.daysWithData === 0
            ? 'No steps recorded in the last 7 days.'
            : `${formatCount(summary.totalSteps)} steps in total · average ${formatCount(summary.averageSteps)} across the ${summary.daysWithData} day${summary.daysWithData === 1 ? '' : 's'} with data.`}
          {dailyStepGoal ? ` Goal streak: ${streak} day${streak === 1 ? '' : 's'}.` : ''}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div aria-hidden="true" className="flex h-40 items-end gap-2">
          {days.map((day) => {
            const steps = day.row?.steps
            const hasValue = typeof steps === 'number'
            const met = hasValue && !!dailyStepGoal && steps >= dailyStepGoal
            return (
              <div key={day.date} className="flex flex-1 flex-col items-center gap-1">
                <div className="flex h-32 w-full items-end">
                  {hasValue ? (
                    <div
                      className={met ? 'w-full rounded-t-md bg-primary' : 'w-full rounded-t-md bg-primary/45'}
                      style={{ height: `${Math.max(2, Math.round((steps / max) * 100))}%` }}
                    />
                  ) : (
                    <div className="h-full w-full rounded-md border border-dashed border-border" />
                  )}
                </div>
                <span className="text-caption text-muted-foreground">{weekday(day.date)}</span>
              </div>
            )
          })}
        </div>
        <ul className="sr-only">
          {days.map((day) => (
            <li key={day.date}>
              {weekday(day.date)} {day.date}: {typeof day.row?.steps === 'number' ? `${formatCount(day.row.steps)} steps` : 'no data'}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-caption text-muted-foreground">
          Dashed outlines are days with no data. Darker bars met your goal.
        </p>
      </CardContent>
    </Card>
  )
}

export default WeeklyStepsChart
