import { Footprints } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import ProgressRing from '@/components/shared/ProgressRing'
import { ACTIVITY_SOURCE_LABELS, type MovementGoal } from '@/features/activity/types'
import {
  describeToday,
  formatCount,
  formatDistance,
  goalProgressPercent,
  type DisplayDay,
} from '@/features/activity/activityCalculations'

interface TodayActivityCardProps {
  days: DisplayDay[]
  goal: MovementGoal | null
}

function formatSyncedAt(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

/** Today's steps, distance and active minutes, with source and progress toward the goal. Missing values show "—", never 0. */
function TodayActivityCard({ days, goal }: TodayActivityCardProps) {
  const state = describeToday(days)
  const row = state.kind === 'value' ? state.row : null
  const stepPercent = goalProgressPercent(row?.steps, goal?.dailySteps ?? null)

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="flex size-9 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <Footprints className="size-4" aria-hidden="true" />
          </div>
          <CardTitle>Today</CardTitle>
        </div>
        <CardDescription>
          {row
            ? `${ACTIVITY_SOURCE_LABELS[row.source]} · ${row.source === 'manual' ? 'saved' : 'synced'} ${formatSyncedAt(row.syncedAt)}`
            : 'No activity recorded yet today. Add today\u2019s steps below. Step sync from Apple Health and Health Connect is planned for the SIRILA mobile app.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:justify-around">
        <div className="relative flex size-36 shrink-0 items-center justify-center">
          {stepPercent !== null ? (
            <ProgressRing value={stepPercent} label={`${formatCount(row?.steps)} of ${formatCount(goal?.dailySteps)} steps`} size={144} strokeWidth={11}>
              <div className="flex flex-col items-center">
                <span className="font-display text-2xl text-foreground">{formatCount(row?.steps)}</span>
                <span className="text-caption text-muted-foreground">of {formatCount(goal?.dailySteps)} steps</span>
              </div>
            </ProgressRing>
          ) : (
            <div className="flex size-36 flex-col items-center justify-center rounded-full border border-dashed border-border text-center">
              <span className="font-display text-2xl text-foreground">{formatCount(row?.steps)}</span>
              <span className="text-caption text-muted-foreground">{goal?.dailySteps ? 'steps' : 'steps · no goal set'}</span>
            </div>
          )}
        </div>
        <dl className="grid w-full max-w-xs grid-cols-2 gap-4 text-center sm:text-left">
          <div>
            <dt className="text-caption text-muted-foreground">Distance</dt>
            <dd className="font-display text-xl text-foreground">{formatDistance(row?.distanceM)}</dd>
          </div>
          <div>
            <dt className="text-caption text-muted-foreground">Active minutes</dt>
            <dd className="font-display text-xl text-foreground">
              {formatCount(row?.activeMinutes)}
              {goal?.dailyActiveMinutes && typeof row?.activeMinutes === 'number' ? (
                <span className="text-caption font-sans text-muted-foreground"> / {goal.dailyActiveMinutes}</span>
              ) : null}
            </dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  )
}

export default TodayActivityCard
