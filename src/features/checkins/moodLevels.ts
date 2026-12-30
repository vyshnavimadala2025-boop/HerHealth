import type { Mood } from '@/features/checkins/types'

/** Five steps, great = 5 … difficult = 1, shown as filled pips so the level is readable without colour. */
export const MOOD_LEVEL: Record<Mood, number> = { great: 5, good: 4, okay: 3, low: 2, difficult: 1 }
