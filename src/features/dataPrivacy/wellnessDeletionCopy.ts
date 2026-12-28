/** What "Delete all my wellness data" removes. Mirrors migration 0027b. */
export const WELLNESS_DATA_REMOVED = [
  'Daily check-ins, period records and journal entries',
  'PCOS/PCOD wellness and fertility entries',
  'Pregnancy profile, entries, milestones, appointments, checklist and kick sessions',
  'Symptom, sleep, nutrition and stress & recovery entries',
  'Wellness goals and progress, reminder preferences and screening plans',
  'Your age range, tracking preferences and PCOS/PCOD tracking setting',
] as const

/** What it keeps. */
export const WELLNESS_DATA_KEPT = [
  'Your account and login',
  'Your name, email address and account creation date',
  'Your onboarding status — you won’t be asked to set up SIRILA again',
  'Feedback you have sent us',
] as const
