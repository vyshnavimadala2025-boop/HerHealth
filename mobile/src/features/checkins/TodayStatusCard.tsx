import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors } from '../../theme/colors'
import { spacing, radius } from '../../theme/spacing'
import { MOOD_OPTIONS, ENERGY_LEVEL_OPTIONS, WELLBEING_OPTIONS, formatFriendlyTime, type CheckIn } from './types'

type LoadStatus = 'loading' | 'ready' | 'error'

function labelFor(options: readonly { value: string; label: string }[], value: string) {
  return options.find((option) => option.value === value)?.label ?? value
}

/** Purely presentational time-of-day framing — no health data involved. */
function getTimeOfDayGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 5) return 'Good evening'
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

interface TodayStatusCardProps {
  todayStatus: LoadStatus
  todayCheckIn: CheckIn | null
  onEditPress: () => void
}

/**
 * Mobile equivalent of the web app's TodayHero — deliberately ports only
 * the check-in-status half of that component. The period/cycle column and
 * the weekly ProgressRing/mood-trend column depend on features
 * (periods, insights) that don't exist on mobile yet, so this is a
 * distinct, narrower component rather than a same-named partial port.
 */
function TodayStatusCard({ todayStatus, todayCheckIn, onEditPress }: TodayStatusCardProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.greeting}>{getTimeOfDayGreeting()}</Text>
      <Text style={styles.subtitle}>Your wellness space is ready for today.</Text>

      {todayStatus === 'loading' && (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
        </View>
      )}

      {todayStatus === 'error' && (
        <Text style={styles.errorText}>
          We couldn&apos;t check today&apos;s status. You can still save a check-in below.
        </Text>
      )}

      {todayStatus === 'ready' && todayCheckIn && (
        <View style={styles.statusBlock}>
          <View style={styles.statusRow}>
            <Text style={styles.checkmark}>✓</Text>
            <View>
              <Text style={styles.statusTitle}>Today&apos;s check-in is complete.</Text>
              <Text style={styles.statusSubtitle}>Last saved {formatFriendlyTime(todayCheckIn.updatedAt)}</Text>
            </View>
          </View>
          <View style={styles.pillRow}>
            <Text style={styles.pill}>Mood: {labelFor(MOOD_OPTIONS, todayCheckIn.mood)}</Text>
            <Text style={styles.pill}>Energy: {labelFor(ENERGY_LEVEL_OPTIONS, todayCheckIn.energyLevel)}</Text>
            <Text style={styles.pill}>Wellbeing: {labelFor(WELLBEING_OPTIONS, todayCheckIn.wellbeing)}</Text>
          </View>
          <Pressable onPress={onEditPress}>
            <Text style={styles.link}>Edit today&apos;s check-in</Text>
          </Pressable>
        </View>
      )}

      {todayStatus === 'ready' && !todayCheckIn && (
        <View style={styles.statusBlock}>
          <Text style={styles.statusTitle}>Today&apos;s check-in is waiting for you.</Text>
          <Pressable onPress={onEditPress} style={styles.ctaButton}>
            <Text style={styles.ctaButtonText}>Complete today&apos;s check-in</Text>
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
  greeting: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.foreground,
  },
  subtitle: {
    fontSize: 14,
    color: colors.mutedForeground,
    marginBottom: spacing.sm,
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
    backgroundColor: colors.blush,
    color: colors.blushForeground,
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

export default TodayStatusCard
