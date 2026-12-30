/** Parsing and validation for manual activity entry. Ranges match the checks in migration 0027c. */

export interface ParsedManualActivity {
  steps: number | null
  distanceM: number | null
  activeMinutes: number | null
}

export type ManualActivityParseResult = { ok: true; value: ParsedManualActivity } | { ok: false; error: string }

function parseWhole(raw: string): number | null | 'invalid' {
  const trimmed = raw.trim().replace(/,/g, '')
  if (trimmed === '') return null
  if (!/^\d+$/.test(trimmed)) return 'invalid'
  return Number(trimmed)
}

function parseKm(raw: string): number | null | 'invalid' {
  const trimmed = raw.trim().replace(',', '.')
  if (trimmed === '') return null
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return 'invalid'
  return Math.round(Number(trimmed) * 1000)
}

export function parseManualActivity(input: { steps: string; distanceKm: string; activeMinutes: string }): ManualActivityParseResult {
  const steps = parseWhole(input.steps)
  const distanceM = parseKm(input.distanceKm)
  const activeMinutes = parseWhole(input.activeMinutes)

  if (steps === 'invalid' || (typeof steps === 'number' && steps > 200000)) {
    return { ok: false, error: 'Steps must be a whole number up to 200,000.' }
  }
  if (distanceM === 'invalid' || (typeof distanceM === 'number' && distanceM > 500000)) {
    return { ok: false, error: 'Distance must be a number of kilometres up to 500, like 3.5.' }
  }
  if (activeMinutes === 'invalid' || (typeof activeMinutes === 'number' && activeMinutes > 1440)) {
    return { ok: false, error: 'Active minutes must be a whole number up to 1,440.' }
  }
  if (steps === null && distanceM === null && activeMinutes === null) {
    return { ok: false, error: 'Enter at least one value.' }
  }
  return { ok: true, value: { steps, distanceM, activeMinutes } }
}
