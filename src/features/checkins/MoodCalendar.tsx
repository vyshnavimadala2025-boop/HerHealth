import { useCallback, useEffect, useState } from 'react'
import { CalendarHeart } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import MonthCalendar from '@/components/shared/MonthCalendar'
import { monthEnd, monthStart, shiftMonth } from '@/components/shared/monthCalendarUtils'
import ErrorState from '@/components/shared/ErrorState'
import Skeleton from '@/components/shared/Skeleton'
import { useAuth } from '@/features/auth/useAuth'
import { getCheckInsInRange } from '@/features/checkins/checkinService'
import { MOOD_OPTIONS, getLocalDateString, type CheckIn, type Mood } from '@/features/checkins/types'
import { MOOD_LEVEL } from '@/features/checkins/moodLevels'


const MOOD_LABEL: Record<Mood, string> = Object.fromEntries(MOOD_OPTIONS.map((option) => [option.value, option.label])) as Record<Mood, string>

function MoodPips({ mood }: { mood: Mood }) {
  const level = MOOD_LEVEL[mood]
  return (
    <span className="mt-1 flex items-end gap-px">
      {[1, 2, 3, 4, 5].map((step) => (
        <span key={step} className={step <= level ? 'w-1 rounded-sm bg-primary' : 'w-1 rounded-sm bg-muted'} style={{ height: `${4 + step * 2}px` }} />
      ))}
    </span>
  )
}

function friendly(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { day: 'numeric', month: 'long' })
}

/** A month of check-in moods. Days without a check-in stay blank. */
function MoodCalendar() {
  const { user } = useAuth()
  const today = getLocalDateString()
  const [month, setMonth] = useState(monthStart(today))
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [byDate, setByDate] = useState<Map<string, CheckIn>>(new Map())

  const load = useCallback(async () => {
    if (!user) return
    setStatus('loading')
    try {
      const rows = await getCheckInsInRange(user.id, { startDate: month, endDate: monthEnd(month) })
      setByDate(new Map(rows.map((row) => [row.checkinDate, row])))
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [user, month])

  useEffect(() => {
    load()
  }, [load])

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="flex size-9 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <CalendarHeart className="size-4" aria-hidden="true" />
          </div>
          <CardTitle>Mood calendar</CardTitle>
        </div>
        <CardDescription>The mood from each daily check-in. Taller bars mean a better mood; blank days have no check-in.</CardDescription>
      </CardHeader>
      <CardContent>
        {status === 'error' ? (
          <ErrorState message="We couldn't load your check-ins for this month." onRetry={load} />
        ) : (
          <div className="relative">
            <MonthCalendar
              month={month}
              today={today}
              caption="Mood from daily check-ins"
              canGoNext={shiftMonth(month, 1) <= monthStart(today)}
              onPrevious={() => setMonth(shiftMonth(month, -1))}
              onNext={() => setMonth(shiftMonth(month, 1))}
              renderDay={(date) => {
                const checkIn = byDate.get(date)
                if (status !== 'ready') return { description: `${friendly(date)}: loading` }
                if (!checkIn) return { description: `${friendly(date)}: no check-in` }
                return {
                  description: `${friendly(date)}: mood ${MOOD_LABEL[checkIn.mood]}`,
                  content: <MoodPips mood={checkIn.mood} />,
                }
              }}
            />
            {status === 'loading' && <Skeleton className="pointer-events-none absolute inset-x-0 bottom-0 h-8 opacity-60" />}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default MoodCalendar
