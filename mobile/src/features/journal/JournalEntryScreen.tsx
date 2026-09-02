import { useEffect, useState } from 'react'
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { useAuth } from '../auth/useAuth'
import { colors } from '../../theme/colors'
import { spacing, radius } from '../../theme/spacing'
import type { JournalStackParamList } from '../../types/navigation'
import JournalForm from './JournalForm'
import { getJournalEntry, createJournalEntry, updateJournalEntry, deleteJournalEntry } from './journalService'
import type { JournalEntry } from './types'

type Props = NativeStackScreenProps<JournalStackParamList, 'JournalEntry'>
type LoadStatus = 'loading' | 'ready' | 'error' | 'new'

/**
 * Create/read/edit/delete all live on this one screen: with no entryId
 * (route params `{}`), it's a blank JournalForm (create mode). With an
 * entryId, it fetches that entry (full title+content — this IS the "read"
 * experience, matching the pre-filled-form pattern already established by
 * CheckInForm/StressRecoveryForm/GoalForm rather than a separate
 * view-only screen) and renders the same form pre-filled, plus a Delete
 * action below it.
 */
function JournalEntryScreen({ route, navigation }: Props) {
  const { user } = useAuth()
  const entryId = route.params.entryId
  const [status, setStatus] = useState<LoadStatus>(entryId ? 'loading' : 'new')
  const [entry, setEntry] = useState<JournalEntry | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    if (!entryId || !user?.id) return
    getJournalEntry(user.id, entryId)
      .then((result) => {
        setEntry(result)
        setStatus('ready')
      })
      .catch(() => setStatus('error'))
  }, [entryId, user?.id])

  const handleSave = async (input: Parameters<typeof createJournalEntry>[1]) => {
    if (!user) throw new Error('You must be signed in to save a journal entry.')
    if (entryId) return updateJournalEntry(user.id, entryId, input)
    return createJournalEntry(user.id, input)
  }

  const handleSaved = () => {
    navigation.goBack()
  }

  const handleDelete = () => {
    if (!entryId || !user) return
    Alert.alert('Delete this entry?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setIsDeleting(true)
          try {
            await deleteJournalEntry(user.id, entryId)
            navigation.goBack()
          } catch {
            setIsDeleting(false)
            Alert.alert('We could not delete this entry. Please try again.')
          }
        },
      },
    ])
  }

  if (status === 'loading') {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primary} />
      </View>
    )
  }

  if (status === 'error') {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>We couldn&apos;t load this journal entry. Please try again later.</Text>
      </View>
    )
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <JournalForm editingEntry={entry} onSave={handleSave} onSaved={handleSaved} />
      {entryId && (
        <Pressable onPress={handleDelete} disabled={isDeleting} style={styles.deleteButton}>
          {isDeleting ? <ActivityIndicator color={colors.destructive} /> : <Text style={styles.deleteButtonText}>Delete Entry</Text>}
        </Pressable>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.md,
    gap: spacing.md,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: spacing.lg,
  },
  errorText: {
    fontSize: 14,
    color: colors.mutedForeground,
    textAlign: 'center',
  },
  deleteButton: {
    borderWidth: 1,
    borderColor: colors.destructive,
    borderRadius: radius.default,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  deleteButtonText: {
    color: colors.destructive,
    fontSize: 15,
    fontWeight: '600',
  },
})

export default JournalEntryScreen
