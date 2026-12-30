import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { STEP_GOAL_PRESETS, type MovementGoal } from '@/features/activity/types'
import { cn } from '@/lib/utils'

interface MovementGoalFormProps {
  goal: MovementGoal | null
  onSave: (goal: MovementGoal) => Promise<void>
}

/** Neutral presets or a custom number. SIRILA does not recommend a medical target. */
function MovementGoalForm({ goal, onSave }: MovementGoalFormProps) {
  const [steps, setSteps] = useState(goal?.dailySteps ? String(goal.dailySteps) : '')
  const [minutes, setMinutes] = useState(goal?.dailyActiveMinutes ? String(goal.dailyActiveMinutes) : '')
  const [message, setMessage] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null)

  const save = async () => {
    const stepValue = steps.trim() === '' ? null : Number(steps.replace(/,/g, ''))
    const minuteValue = minutes.trim() === '' ? null : Number(minutes)
    if (stepValue !== null && (!Number.isInteger(stepValue) || stepValue < 500 || stepValue > 50000)) {
      setMessage({ kind: 'error', text: 'A step goal must be a whole number between 500 and 50,000.' })
      return
    }
    if (minuteValue !== null && (!Number.isInteger(minuteValue) || minuteValue < 5 || minuteValue > 600)) {
      setMessage({ kind: 'error', text: 'An active-minutes goal must be between 5 and 600.' })
      return
    }
    try {
      await onSave({ dailySteps: stepValue, dailyActiveMinutes: minuteValue })
      setMessage({ kind: 'ok', text: 'Goal saved.' })
    } catch (caught) {
      setMessage({ kind: 'error', text: caught instanceof Error ? caught.message : 'We could not save your goal.' })
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Daily movement goal</CardTitle>
        <CardDescription>Pick a number that suits you. These are personal targets, not medical recommendations.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium text-foreground">Steps per day</legend>
          <div className="flex flex-wrap gap-2">
            {STEP_GOAL_PRESETS.map((preset) => (
              <Button
                key={preset}
                type="button"
                variant="outline"
                size="sm"
                aria-pressed={steps === String(preset)}
                className={cn('min-h-11', steps === String(preset) && 'border-primary bg-accent/60')}
                onClick={() => setSteps(String(preset))}
              >
                {preset.toLocaleString('en-US')}
              </Button>
            ))}
          </div>
          <Label htmlFor="goal-steps" className="sr-only">
            Custom step goal
          </Label>
          <Input id="goal-steps" inputMode="numeric" placeholder="Or type your own" value={steps} onChange={(event) => setSteps(event.target.value)} />
        </fieldset>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="goal-minutes">Active minutes per day (optional)</Label>
          <Input id="goal-minutes" inputMode="numeric" value={minutes} onChange={(event) => setMinutes(event.target.value)} />
        </div>
        <Button type="button" onClick={save} className="min-h-11 self-start">
          Save goal
        </Button>
        {message && (
          <p role={message.kind === 'error' ? 'alert' : 'status'} className={cn('text-caption', message.kind === 'error' ? 'text-destructive' : 'text-muted-foreground')}>
            {message.text}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

export default MovementGoalForm
