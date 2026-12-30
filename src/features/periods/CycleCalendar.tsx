import { useCallback, useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import MonthCalendar from '@/components/shared/MonthCalendar'
import { monthStart, shiftMonth } from '@/components/shared/monthCalendarUtils'
import { useAuth } from '@/features/auth/useAuth'
import { getSymptomEntries } from '@/features/symptomExplorer/symptomService'
import { SYMPTOM_OPTIONS, type SymptomEntry } from '@/features/symptomExplorer/types'
import { calculateCycleLength, calculateEstimatedNextPeriod } from '@/features/periods/cycleCalculations'
import { getLocalDateString } from '@/features/periods/dateUtils'
import { periodDaySet } from '@/features/periods/cycleCalendarDays'
import type { PeriodRecord } from '@/features/periods/types'

const SYMPTOM_LABEL = new Map<string, string>(SYMPTOM_OPTIONS.map((option) => [option.value, option.label]))

function friendly(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { day: 'numeric', month: 'long' })
}

interface CycleCalendarProps {
  records: PeriodRecord[]
}

/**
 * Month view of logged period days, symptom days (from Symptom Explorer)
 * and the estimated next period start. If symptoms can't be loaded, the
 * period days still show and the card says symptoms are unavailable.
 */
function CycleCalendar({ records }: CycleCalendarProps) {
  const { user } = useAuth()
  const today = getLocalDateString()
  const [month, setMonth] = useState(monthStart(today))
  const [symptoms, setSymptoms] = useState<Map<string, SymptomEntry>>(new Map())
  const [symptomsUnavailable, setSymptomsUnavailable] = useState(false)

  const loadSymptoms = useCallback(async () => {
    if (!user) return
    try {
      const rows = await getSymptomEntries(user.id)
      setSymptoms(new Map(rows.map((row) => [row.entryDate, row])))
      setSymptomsUnavailable(false)
    } catch {
      setSymptomsUnavailable(true)
    }
  }, [user])

  useEffect(() => {
    loadSymptoms()
  }, [loadSymptoms])

  const periodDays = periodDaySet(records)
  const sortedStarts = records.map((record) => record.startDate).sort((a, b) => b.localeCompare(a))
  const estimatedNext = calculateEstimatedNextPeriod(sortedStarts[0] ?? null, calculateCycleLength(sortedStarts))

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cycle calendar</CardTitle>
        <CardDescription>
          Your logged period days, days you recorded symptoms, and the estimated start of your next period.
          {symptomsUnavailable && ' Symptoms couldn\u2019t be loaded right now, so only period days are shown.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <MonthCalendar
          month={month}
          today={today}
          caption="Cycle calendar"
          canGoNext={shiftMonth(month, 1) <= shiftMonth(monthStart(today), 2)}
          onPrevious={() => setMonth(shiftMonth(month, -1))}
          onNext={() => setMonth(shiftMonth(month, 1))}
          renderDay={(date) => {
            const inPeriod = periodDays.has(date)
            const isEstimate = date === estimatedNext && !inPeriod
            const symptomEntry = symptoms.get(date)
            const parts: string[] = []
            if (inPeriod) parts.push('period day')
            if (isEstimate) parts.push('estimated next period start')
            if (symptomEntry && symptomEntry.symptoms.length > 0) {
              parts.push(`symptoms: ${symptomEntry.symptoms.map((value) => SYMPTOM_LABEL.get(value) ?? value).join(', ')}`)
            }
            return {
              description: `${friendly(date)}: ${parts.length > 0 ? parts.join('; ') : 'nothing logged'}`,
              className: inPeriod ? 'bg-blush/70' : isEstimate ? 'border-2 border-dashed border-primary' : undefined,
              content: (
                <span className="mt-1 flex flex-wrap items-center gap-1">
                  {symptomEntry && symptomEntry.symptoms.length > 0 && <span className="size-2 rounded-full bg-primary" />}
                  {isEstimate && <span className="hidden text-[0.6rem] leading-none text-primary sm:inline">Est.</span>}
                </span>
              ),
            }
          }}
        />
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-muted-foreground">
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-sm bg-blush/70" /> Period day
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2 rounded-full bg-primary" /> Symptoms recorded
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-sm border-2 border-dashed border-primary" /> Estimated next period (estimate only)
          </li>
        </ul>
      </CardContent>
    </Card>
  )
}

export default CycleCalendar
