import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors } from '../../theme/colors'
import { spacing, radius } from '../../theme/spacing'
import { formatFriendlyTime } from '../checkins/types'
import { STRESS_LEVEL_OPTIONS, RECOVERY_LEVEL_OPTIONS, type StressRecoveryEntry } from './types'

type LoadStatus = 'loading' | 'ready' | 'error'

function labelFor(options: readonly { value: string; label: string }[], value: string) {
  return options.find((option) => option.value === value)?.label ?? value
}

interface TodayStressStatusCardProps {
  todayStatus: LoadStatus
  todayEntry: StressRecoveryEntry | null
  onEditPress: () => void
}

/**
 * Mirrors checkins/TodayStatusCard's structure. Every field on this entry
 * is optional (see StressRecoveryForm's comment), so an entry can be
 * "complete" (a row exists for today) while carrying no pills at all —
 * that's an honest reflection of the user having submitted with nothing
 * selected, not a bug.
 */
function TodayStressStatusCard({ todayStatus, todayEntry, onEditPress }: TodayStressStatusCardProps) {
  const pills: string[] = []
  if (todayEntry?.stressLevel) pills.push(`Stress: ${labelFor(STRESS_LEVEL_OPTIONS, todayEntry.stressLevel)}`)
  if (todayEntry?.recoveryLevel) pills.push(`Recovery: ${labelFor(RECOVERY_LEVEL_OPTIONS, todayEntry.recoveryLevel)}`)
  if (todayEntry && todayEntry.recoveryActions.length > 0) {
    pills.push(`${todayEntry.recoveryActions.length} recovery action${todayEntry.recoveryActions.length === 1 ? '' : 's'}`)
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Stress &amp; Recovery</Text>

      {todayStatus === 'loading' && (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
        </View>
      )}

      {todayStatus === 'error' && (
        <Text style={styles.errorText}>
          We couldn&apos;t check today&apos;s status. You can still save an entry below.
        </Text>
      )}

      {todayStatus === 'ready' && todayEntry && (
        <View style={styles.statusBlock}>
          <View style={styles.statusRow}>
            <Text style={styles.checkmark}>✓</Text>
            <View>
              <Text style={styles.statusTitle}>Today&apos;s stress &amp; recovery check-in is complete.</Text>
              <Text style={styles.statusSubtitle}>Last saved {formatFriendlyTime(todayEntry.updatedAt)}</Text>
            </View>
          </View>
          {pills.length > 0 && (
            <View style={styles.pillRow}>
              {pills.map((pill) => (
                <Text key={pill} style={styles.pill}>
                  {pill}
                </Text>
              ))}
            </View>
          )}
          <Pressable onPress={onEditPress}>
            <Text style={styles.link}>Edit today&apos;s entry</Text>
          </Pressable>
        </View>
      )}

      {todayStatus === 'ready' && !todayEntry && (
        <View style={styles.statusBlock}>
          <Text style={styles.statusTitle}>You haven&apos;t logged stress &amp; recovery today.</Text>
          <Pressable onPress={onEditPress} style={styles.ctaButton}>
            <Text style={styles.ctaButtonText}>Add today&apos;s entry</Text>
          </Pressable>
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
    gap: spacing.xs,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.foreground,
    marginBottom: spacing.xs,
  },
  loading: {
    paddingVertical: spacing.sm,
    alignItems: 'flex-start',
  },
  errorText: {
    fontSize: 14,
    color: colors.mutedForeground,
  },
  statusBlock: {
    gap: spacing.sm,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  checkmark: {
    fontSize: 16,
    color: colors.supportForeground,
    fontWeight: '700',
  },
  statusTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.foreground,
  },
  statusSubtitle: {
    fontSize: 12,
    color: colors.mutedForeground,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  pill: {
    backgroundColor: colors.lavender,
    color: colors.lavenderForeground,
    fontSize: 12,
    fontWeight: '500',
    borderRadius: 999,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    overflow: 'hidden',
  },
  link: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
    textDecorationLine: 'underline',
  },
  ctaButton: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primary,
    borderRadius: radius.default,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  ctaButtonText: {
    color: colors.primaryForeground,
    fontSize: 15,
    fontWeight: '600',
  },
})

export default TodayStressStatusCard
