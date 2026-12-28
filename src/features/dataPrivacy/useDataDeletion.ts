import { useAuth } from '@/features/auth/useAuth'
import { deleteAllCheckIns } from '@/features/checkins/checkinService'
import { deleteAllPeriodRecords } from '@/features/periods/periodService'
import { deleteAllJournalEntries } from '@/features/journal/journalService'
import { deleteAllPcosWellnessEntries } from '@/features/pcosWellness/pcosWellnessService'
import { deleteAllGoals } from '@/features/goals/goalService'
import { deleteAllReminderPreferences } from '@/features/reminders/reminderService'
import { deleteAllSymptomEntries } from '@/features/symptomExplorer/symptomService'
import { deleteAllSleepEntries } from '@/features/sleepIntelligence/sleepService'
import { deleteAllNutritionEntries } from '@/features/nutritionCompanion/nutritionService'
import { deleteAllStressRecoveryEntries } from '@/features/stressRecovery/stressRecoveryService'
import { deleteAllScreeningItems } from '@/features/screeningPlanner/screeningService'
import { deleteAllWellnessData } from '@/features/dataPrivacy/wellnessDeletionService'
import type { DataCategory } from '@/features/dataPrivacy/types'

const CATEGORY_DELETE_FUNCTIONS: Record<DataCategory, (userId: string) => Promise<void>> = {
  checkins: deleteAllCheckIns,
  periods: deleteAllPeriodRecords,
  journal: deleteAllJournalEntries,
  pcosWellness: deleteAllPcosWellnessEntries,
  goals: deleteAllGoals,
  reminders: deleteAllReminderPreferences,
  symptoms: deleteAllSymptomEntries,
  sleep: deleteAllSleepEntries,
  nutrition: deleteAllNutritionEntries,
  stressRecovery: deleteAllStressRecoveryEntries,
  screenings: deleteAllScreeningItems,
}

/**
 * No read query is performed anywhere in this hook — every action is a
 * direct, on-demand bulk delete scoped by user_id, never preceded by a
 * fetch of entry content or counts.
 */
export function useDataDeletion() {
  const { user } = useAuth()

  const deleteCategory = async (category: DataCategory): Promise<void> => {
    if (!user) throw new Error('You must be signed in to delete your data.')
    await CATEGORY_DELETE_FUNCTIONS[category](user.id)
  }

  /**
   * Deletes every wellness category at once in a single server-side
   * transaction (see wellnessDeletionService). All or nothing: on failure
   * nothing was deleted and the caller can safely retry.
   */
  const deleteAllData = async (): Promise<void> => {
    if (!user) throw new Error('You must be signed in to delete your data.')
    await deleteAllWellnessData()
  }

  return { deleteCategory, deleteAllData }
}
