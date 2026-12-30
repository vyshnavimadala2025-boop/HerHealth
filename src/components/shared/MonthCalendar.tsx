import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { monthGrid } from '@/components/shared/monthCalendarUtils'

export interface CalendarDayView {
  /** Full description for screen readers, e.g. "3 December: mood Good". */
  description: string
  content?: ReactNode
  className?: string
}

interface MonthCalendarProps {
  /** First day of the month to show, 'YYYY-MM-01'. */
  month: string
  today: string
  caption: string
  renderDay: (date: string) => CalendarDayView
  onPrevious: () => void
  onNext: () => void
  /** Disables "next" when the next month is in the future. */
  canGoNext: boolean
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/**
 * Accessible month grid: a real table with a caption and weekday headers;
 * each day cell carries a full text description, so meaning never depends
 * on colour or shape alone.
 */
function MonthCalendar({ month, today, caption, renderDay, onPrevious, onNext, canGoNext }: MonthCalendarProps) {
  const [year, monthIndex] = month.split('-').map(Number)
  const title = new Date(year, monthIndex - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="outline" size="icon" className="size-11" onClick={onPrevious} aria-label="Previous month">
          <ChevronLeft aria-hidden="true" />
        </Button>
        <p className="font-display text-lg text-foreground" aria-live="polite">
          {title}
        </p>
        <Button type="button" variant="outline" size="icon" className="size-11" onClick={onNext} disabled={!canGoNext} aria-label="Next month">
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
      <table className="w-full table-fixed border-separate border-spacing-1">
        <caption className="sr-only">
          {caption}, {title}
        </caption>
        <thead>
          <tr>
            {WEEKDAYS.map((weekday) => (
              <th key={weekday} scope="col" className="text-caption font-medium text-muted-foreground">
                {weekday}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthGrid(month).map((week, weekIndex) => (
            <tr key={weekIndex}>
              {week.map((date, dayIndex) => {
                if (!date) return <td key={dayIndex} />
                const view = renderDay(date)
                const isToday = date === today
                return (
                  <td
                    key={date}
                    aria-current={isToday ? 'date' : undefined}
                    className={cn(
                      'h-14 rounded-lg border border-border/60 p-1 align-top text-caption sm:h-16',
                      isToday && 'ring-2 ring-primary',
                      view.className,
                    )}
                  >
                    <span aria-hidden="true" className="block text-foreground">
                      {Number(date.slice(8))}
                    </span>
                    <span className="sr-only">{view.description}</span>
                    <span aria-hidden="true">{view.content}</span>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default MonthCalendar
