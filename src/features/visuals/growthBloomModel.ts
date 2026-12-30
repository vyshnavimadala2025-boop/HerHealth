import type { PregnancyProgress } from '@/features/pregnancy/pregnancyCalculations'

/**
 * View model for Growth Bloom (redesign M4): an ABSTRACT botanical bloom
 * of 40 petals, one per pregnancy week, laid out on a golden-angle spiral.
 * Input is only the existing calculatePregnancyProgress() result — the
 * bloom makes no anatomical or size claim of its own (the weekly copy in
 * weeklyContent.ts remains the only descriptive content).
 */
export const TOTAL_WEEKS = 40
const GOLDEN_ANGLE = 137.508

export type PetalState = 'past' | 'current' | 'upcoming'

export interface Petal {
  week: number
  trimester: 1 | 2 | 3
  state: PetalState
  /** Polar position in a unit circle (0–1 radius) and petal rotation in degrees. */
  radius: number
  angle: number
}

export interface GrowthBloomModel {
  currentWeek: number
  trimester: 1 | 2 | 3
  isPastDue: boolean
  petals: Petal[]
}

export function trimesterOfWeek(week: number): 1 | 2 | 3 {
  return week <= 13 ? 1 : week <= 27 ? 2 : 3
}

export function buildGrowthBloomModel(progress: PregnancyProgress): GrowthBloomModel {
  const petals: Petal[] = Array.from({ length: TOTAL_WEEKS }, (_, i) => {
    const week = i + 1
    return {
      week,
      trimester: trimesterOfWeek(week),
      state: week < progress.currentWeek ? 'past' : week === progress.currentWeek ? 'current' : 'upcoming',
      // Earliest weeks at the heart of the bloom, later weeks unfurl outward.
      radius: Math.sqrt((i + 0.6) / TOTAL_WEEKS),
      angle: (i * GOLDEN_ANGLE) % 360,
    }
  })
  return {
    currentWeek: progress.currentWeek,
    trimester: progress.trimester,
    isPastDue: progress.isPastDue,
    petals,
  }
}
