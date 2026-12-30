/** Paced breathing: in 4 s, out 6 s, six rounds (one minute). */
export const BREATHING_PHASES = [
  { key: 'in', label: 'Breathe in', seconds: 4 },
  { key: 'out', label: 'Breathe out', seconds: 6 },
] as const
export const BREATHING_ROUNDS = 6
