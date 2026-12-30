import { useState } from 'react'
import { GlassWater, Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { DEFAULT_WATER_GOAL_GLASSES, type HydrationDay } from '@/features/activity/types'
import { hydrationForDate } from '@/features/activity/activityCalculations'

interface WaterTrackerProps {
  today: string
  days: HydrationDay[]
  onChange: (day: HydrationDay) => Promise<void>
}

/** One-tap glass counter for today. Separate from the hydration field in Nutrition, so totals are never double-counted. */
function WaterTracker({ today, days, onChange }: WaterTrackerProps) {
  const current = hydrationForDate(days, today)
  const glasses = current?.glasses ?? 0
  const goal = current?.dailyGoalGlasses ?? DEFAULT_WATER_GOAL_GLASSES
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const update = async (next: number) => {
    if (next < 0 || next > 40) return
    setBusy(true)
    setError(null)
    try {
      await onChange({ entryDate: today, glasses: next, dailyGoalGlasses: current?.dailyGoalGlasses ?? null })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'We could not save your water log.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="flex size-9 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <GlassWater className="size-4" aria-hidden="true" />
          </div>
          <CardTitle>Water today</CardTitle>
        </div>
        <CardDescription>{current ? `${glasses} of ${goal} glasses` : `Nothing logged yet today · goal ${goal} glasses`}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div aria-hidden="true" className="flex flex-wrap gap-1.5">
          {Array.from({ length: Math.max(goal, glasses) }).map((_, index) => (
            <span key={index} className={index < glasses ? 'size-5 rounded-full bg-primary' : 'size-5 rounded-full border border-border'} />
          ))}
        </div>
        <div className="flex items-center gap-3">
          <Button type="button" variant="outline" size="icon" className="size-11" disabled={busy || glasses === 0} onClick={() => update(glasses - 1)} aria-label="Remove a glass">
            <Minus aria-hidden="true" />
          </Button>
          <output aria-live="polite" className="min-w-16 text-center font-display text-2xl text-foreground">
            {glasses}
          </output>
          <Button type="button" size="icon" className="size-11" disabled={busy} onClick={() => update(glasses + 1)} aria-label="Add a glass">
            <Plus aria-hidden="true" />
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-caption text-destructive">
            {error}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

export default WaterTracker
