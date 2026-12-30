/** Date helpers for MonthCalendar. Dates are local 'YYYY-MM-DD' strings. */

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** Calendar weeks (Monday first) for a month; null pads the leading and trailing cells. */
export function monthGrid(month: string): (string | null)[][] {
  const [year, monthIndex] = month.split('-').map(Number)
  const daysInMonth = new Date(year, monthIndex, 0).getDate()
  const firstWeekday = (new Date(year, monthIndex - 1, 1).getDay() + 6) % 7
  const cells: (string | null)[] = Array.from({ length: firstWeekday }, () => null)
  for (let day = 1; day <= daysInMonth; day += 1) cells.push(`${year}-${pad(monthIndex)}-${pad(day)}`)
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks: (string | null)[][] = []
  for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7))
  return weeks
}

export function shiftMonth(month: string, delta: number): string {
  const [year, monthIndex] = month.split('-').map(Number)
  const date = new Date(year, monthIndex - 1 + delta, 1)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-01`
}

export function monthStart(date: string): string {
  return `${date.slice(0, 7)}-01`
}

export function monthEnd(month: string): string {
  const [year, monthIndex] = month.split('-').map(Number)
  return `${year}-${pad(monthIndex)}-${pad(new Date(year, monthIndex, 0).getDate())}`
}
