import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { useAuth } from '../auth/useAuth'
import { colors } from '../../theme/colors'
import { spacing, radius } from '../../theme/spacing'
import type { JournalStackParamList } from '../../types/navigation'
import { getJournalEntries } from './journalService'
import { formatFriendlyDate, JOURNAL_PAGE_SIZE, type JournalEntry } from './types'

type Props = NativeStackScreenProps<JournalStackParamList, 'JournalList'>
type LoadStatus = 'loading' | 'ready' | 'error'

const PREVIEW_LENGTH = 140

function contentPreview(content: string) {
  const trimmed = content.trim()
  return trimmed.length > PREVIEW_LENGTH ? `${trimmed.slice(0, PREVIEW_LENGTH)}…` : trimmed
}

/**
 * The Journal list screen — loading/error/empty states, each row shows
 * only date + title + a short content preview (never logged, never sent
 * anywhere but this screen's own render). Tapping a row or "New Entry"
 * navigates to JournalEntryScreen, which does the actual create/read/edit.
 */
function JournalScreen({ navigation }: Props) {
  const { user } = useAuth()
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [entries, setEntries] = useState<JournalEntry[]>([])

  const loadEntries = useCallback((userId: string) => {
    getJournalEntries(userId, { limit: JOURNAL_PAGE_SIZE, offset: 0 })
      .then((result) => {
        setEntries(result)
        setStatus('ready')
      })
      .catch(() => setStatus('error'))
  }, [])

  useEffect(() => {
    if (!user?.id) return
    loadEntries(user.id)
  }, [user?.id, loadEntries])

  useEffect(() => {
    if (!user?.id) return
    const unsubscribe = navigation.addListener('focus', () => loadEntries(user.id))
    return unsubscribe
  }, [navigation, user?.id, loadEntries])

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Journal</Text>
        <Pressable onPress={() => navigation.navigate('JournalEntry', {})} style={styles.newButton}>
          <Text style={styles.newButtonText}>New Entry</Text>
        </Pressable>
      </View>

      {status === 'loading' && (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
        </View>
      )}

      {status === 'error' && <Text style={styles.mutedText}>We couldn&apos;t load your journal entries. Please try again later.</Text>}

      {status === 'ready' && entries.length === 0 && (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No journal entries yet</Text>
          <Text style={styles.mutedText}>Tap &quot;New Entry&quot; above to write your first one.</Text>
        </View>
      )}

      {status === 'ready' && entries.length > 0 && (
        <FlatList
          data={entries}
          keyExtractor={(entry) => entry.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <Pressable onPress={() => navigation.navigate('JournalEntry', { entryId: item.id })} style={styles.row}>
              <Text style={styles.rowDate}>{formatFriendlyDate(item.entryDate)}</Text>
              <Text style={styles.rowTitle}>{item.title}</Text>
              <Text style={styles.rowPreview}>{contentPreview(item.content)}</Text>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.md,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.foreground,
  },
  newButton: {
    backgroundColor: colors.primary,
    borderRadius: radius.default,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  newButtonText: {
    color: colors.primaryForeground,
    fontSize: 14,
    fontWeight: '600',
  },
  loading: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  empty: {
    paddingVertical: spacing.lg,
    gap: spacing.xs,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.foreground,
  },
  mutedText: {
    fontSize: 13,
    color: colors.mutedForeground,
    textAlign: 'center',
  },
  list: {
    gap: spacing.sm,
  },
  row: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.default,
    backgroundColor: colors.card,
    padding: spacing.md,
    gap: 2,
  },
  rowDate: {
    fontSize: 12,
    color: colors.mutedForeground,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.foreground,
  },
  rowPreview: {
    fontSize: 13,
    color: colors.mutedForeground,
    marginTop: 2,
  },
})

export default JournalScreen
