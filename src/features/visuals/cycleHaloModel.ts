import {
  calculateCycleLength,
  calculateEstimatedNextPeriod,
  calculatePeriodDuration,
} from '@/features/periods/cycleCalculations'
import { diffInCalendarDays } from '@/features/periods/dateUtils'
import type { PeriodRecord } from '@/features/periods/types'

/**
 * View model for the Cycle Halo (2D twin + 3D scene).
 *
 * PRESENTATION ONLY. Every estimate comes from the existing, unmodified
 * cycleCalculations.ts functions — this adds no cycle model. In particular
 * SIRILA does not compute follicular/ovulatory/luteal phases, so the halo
 * never draws phase arcs: it shows only what was recorded (period days),
 * how many days have passed since the last recorded start, and — dashed,
 * labelled "estimated" — the estimated cycle length when one exists.
 */
export interface CycleHaloModel {
  lastStartDate: string
  /** 1-based count of days since the last recorded start, inclusive. Null if that start is in the future. */
  dayCount: number | null
  /** Recorded length of the latest period, or null if no end date was recorded. */
  periodDays: number | null
  /** Existing estimate, or null with fewer than two distinct starts. */
  estimatedCycleLength: number | null
  estimatedNextPeriod: string | null
  /** Days beyond the estimated cycle length (0 when within it or no estimate). */
  daysBeyondEstimate: number
  /** 0–1 positions on the ring; null when there is no estimate to scale against. */
  ring: { periodFraction: number | null; todayFraction: number | null } | null
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

export function buildCycleHaloModel(recordsNewestFirst: PeriodRecord[], today: string): CycleHaloModel | null {
  const latest = recordsNewestFirst[0]
  if (!latest) return null

  const estimatedCycleLength = calculateCycleLength(recordsNewestFirst.map((record) => record.startDate))
  const estimatedNextPeriod = calculateEstimatedNextPeriod(latest.startDate, estimatedCycleLength)
  const periodDays = calculatePeriodDuration(latest.startDate, latest.endDate)

  const elapsed = diffInCalendarDays(today, latest.startDate) + 1
  const dayCount = elapsed >= 1 ? elapsed : null

  const daysBeyondEstimate =
    estimatedCycleLength && dayCount && dayCount > estimatedCycleLength ? dayCount - estimatedCycleLength : 0

  const ring = estimatedCycleLength
    ? {
        periodFraction: periodDays ? clamp01(periodDays / estimatedCycleLength) : null,
        todayFraction: dayCount ? clamp01(dayCount / estimatedCycleLength) : null,
      }
    : null

  return {
    lastStartDate: latest.startDate,
    dayCount,
    periodDays,
    estimatedCycleLength,
    estimatedNextPeriod,
    daysBeyondEstimate,
    ring,
  }
}

/** One-sentence text equivalent of the halo, used as its accessible name. */
export function describeCycleHalo(model: CycleHaloModel): string {
  const parts: string[] = []
  if (model.dayCount) parts.push(`Day ${model.dayCount} since your last recorded period start`)
  else parts.push('Your last recorded period start is later than today')
  if (model.periodDays) parts.push(`last period recorded as ${model.periodDays} day${model.periodDays === 1 ? '' : 's'}`)
  if (model.estimatedCycleLength) {
    parts.push(`estimated cycle length ${model.estimatedCycleLength} days`)
    if (model.daysBeyondEstimate > 0) parts.push(`${model.daysBeyondEstimate} day${model.daysBeyondEstimate === 1 ? '' : 's'} beyond the estimate`)
  } else {
    parts.push('no cycle length estimate yet')
  }
  return `${parts.join(', ')}.`
}
