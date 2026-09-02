import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors } from '../../theme/colors'
import { spacing, radius } from '../../theme/spacing'
import { STRESS_LEVEL_OPTIONS, RECOVERY_LEVEL_OPTIONS, type StressRecoveryEntry } from './types'

function labelFor(options: readonly { value: string; label: string }[], value: string) {
  return options.find((option) => option.value === value)?.label ?? value
}

function formatEntryDate(entryDate: string) {
  const [year, month, day] = entryDate.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

function summaryFor(entry: StressRecoveryEntry): string {
  const parts: string[] = []
  if (entry.stressLevel) parts.push(`${labelFor(STRESS_LEVEL_OPTIONS, entry.stressLevel)} stress`)
  if (entry.recoveryLevel) parts.push(`${labelFor(RECOVERY_LEVEL_OPTIONS, entry.recoveryLevel)} recovery`)
  if (entry.recoveryActions.length > 0) {
    parts.push(`${entry.recoveryActions.length} recovery action${entry.recoveryActions.length === 1 ? '' : 's'}`)
  }
  return parts.length > 0 ? parts.join(' · ') : 'No details recorded'
}

interface RecentStressEntriesProps {
  status: 'loading' | 'ready' | 'error'
  entries: StressRecoveryEntry[]
}

function RecentStressEntries({ status, entries }: RecentStressEntriesProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Your Recent Entries</Text>

      {status === 'loading' && (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
        </View>
      )}

      {status === 'error' && (
        <Text style={styles.mutedText}>We couldn&apos;t load your recent entries. Please try again later.</Text>
      )}

      {status === 'ready' && entries.length === 0 && (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No entries yet</Text>
          <Text style={styles.mutedText}>Your stress and recovery history will appear here once you start tracking.</Text>
        </View>
      )}

      {status === 'ready' && entries.length > 0 && (
        <View style={styles.list}>
          {entries.map((entry) => (
            <View key={entry.id} style={styles.row}>
              <Text style={styles.rowDate}>{formatEntryDate(entry.entryDate)}</Text>
              <Text style={styles.mutedText}>{summaryFor(entry)}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.default,
    backgroundColor: colors.card,
    padding: spacing.md,
    gap: spacing.sm,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.foreground,
  },
  loading: {
    paddingVertical: spacing.sm,
    alignItems: 'flex-start',
  },
  empty: {
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.foreground,
  },
  mutedText: {
    fontSize: 13,
    color: colors.mutedForeground,
  },
  list: {
    gap: spacing.sm,
  },
  row: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.default,
    padding: spacing.sm,
    gap: 2,
  },
  rowDate: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.foreground,
  },
})

export default RecentStressEntries
