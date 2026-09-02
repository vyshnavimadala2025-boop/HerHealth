import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors } from '../../theme/colors'
import { spacing, radius } from '../../theme/spacing'
import { MOOD_OPTIONS, ENERGY_LEVEL_OPTIONS, WELLBEING_OPTIONS, type CheckIn } from './types'

function labelFor(options: readonly { value: string; label: string }[], value: string) {
  return options.find((option) => option.value === value)?.label ?? value
}

function formatEntryDate(checkinDate: string) {
  const [year, month, day] = checkinDate.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

interface RecentCheckInsProps {
  status: 'loading' | 'ready' | 'error'
  checkIns: CheckIn[]
}

function RecentCheckIns({ status, checkIns }: RecentCheckInsProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Your Recent Check-Ins</Text>

      {status === 'loading' && (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
        </View>
      )}

      {status === 'error' && (
        <Text style={styles.mutedText}>We couldn&apos;t load your recent check-ins. Please try again later.</Text>
      )}

      {status === 'ready' && checkIns.length === 0 && (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No check-ins yet</Text>
          <Text style={styles.mutedText}>Your check-in history will appear here once you start tracking.</Text>
        </View>
      )}

      {status === 'ready' && checkIns.length > 0 && (
        <View style={styles.list}>
          {checkIns.map((entry) => (
            <View key={entry.id} style={styles.row}>
              <Text style={styles.rowDate}>{formatEntryDate(entry.checkinDate)}</Text>
              <Text style={styles.mutedText}>
                {labelFor(MOOD_OPTIONS, entry.mood)} · {labelFor(ENERGY_LEVEL_OPTIONS, entry.energyLevel)} energy ·{' '}
                {labelFor(WELLBEING_OPTIONS, entry.wellbeing)}
              </Text>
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

export default RecentCheckIns
