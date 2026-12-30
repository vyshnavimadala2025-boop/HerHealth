import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { parseManualActivity } from '@/features/activity/activityInput'
import type { ManualActivityInput } from '@/features/activity/activityService'

interface ManualActivityFormProps {
  today: string
  onSave: (input: ManualActivityInput) => Promise<void>
}

/** Manual entry for any past or current day. Saved values are labelled "Entered by you" and never added to device data. */
function ManualActivityForm({ today, onSave }: ManualActivityFormProps) {
  const [date, setDate] = useState(today)
  const [steps, setSteps] = useState('')
  const [distanceKm, setDistanceKm] = useState('')
  const [activeMinutes, setActiveMinutes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSaved(false)
    const parsed = parseManualActivity({ steps, distanceKm, activeMinutes })
    if (!parsed.ok) {
      setError(parsed.error)
      return
    }
    if (date > today) {
      setError('The date can\u2019t be in the future.')
      return
    }
    setError(null)
    setSaving(true)
    try {
      await onSave({ activityDate: date, ...parsed.value })
      setSaved(true)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'We could not save your activity. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add activity</CardTitle>
        <CardDescription>
          Enter what you know; leave the rest blank. If a device later syncs the same day, the device numbers are shown and
          yours are kept in your history.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2" aria-describedby={error ? 'manual-activity-error' : undefined}>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="activity-date">Date</Label>
            <Input id="activity-date" type="date" value={date} max={today} onChange={(event) => setDate(event.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="activity-steps">Steps</Label>
            <Input id="activity-steps" inputMode="numeric" autoComplete="off" value={steps} onChange={(event) => setSteps(event.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="activity-distance">Distance (km)</Label>
            <Input id="activity-distance" inputMode="decimal" autoComplete="off" value={distanceKm} onChange={(event) => setDistanceKm(event.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="activity-minutes">Active minutes</Label>
            <Input id="activity-minutes" inputMode="numeric" autoComplete="off" value={activeMinutes} onChange={(event) => setActiveMinutes(event.target.value)} />
          </div>
          <div className="flex items-end">
            <Button type="submit" disabled={saving} className="min-h-11 w-full">
              {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
              Save activity
            </Button>
          </div>
          {error && (
            <p id="manual-activity-error" role="alert" className="text-caption text-destructive sm:col-span-2">
              {error}
            </p>
          )}
          {saved && (
            <p role="status" className="text-caption text-muted-foreground sm:col-span-2">
              Saved.
            </p>
          )}
        </form>
      </CardContent>
    </Card>
  )
}

export default ManualActivityForm
