/** Local-calendar date helpers shared by the native health adapters. */

/** Start (inclusive) and end (exclusive) of a phone-local day, 'YYYY-MM-DD'. */
export function localDayRange(date: string): { start: Date; end: Date } {
  const [y, m, d] = date.split('-').map(Number)
  return { start: new Date(y, m - 1, d), end: new Date(y, m - 1, d + 1) }
}

/** Every local date from..to inclusive. Empty when from is after to. */
export function eachLocalDate(from: string, to: string): string[] {
  const dates: string[] = []
  const [y, m, d] = from.split('-').map(Number)
  for (let i = 0; i < 400; i += 1) {
    const day = new Date(y, m - 1, d + i)
    const iso = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
    if (iso > to) break
    dates.push(iso)
  }
  return dates
}
