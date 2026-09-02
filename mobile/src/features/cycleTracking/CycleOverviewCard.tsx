import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors } from '../../theme/colors'
import { spacing, radius } from '../../theme/spacing'
import { calculateCycleLength, calculateEstimatedNextPeriod, calculatePeriodDuration } from './cycleCalculations'
import { formatFriendlyDate, type PeriodRecord } from './types'

interface CycleOverviewCardProps {
  status: 'loading' | 'ready' | 'error'
  records: PeriodRecord[]
}

/**
 * "Cycle at a glance" — mirrors web's CycleOverview.tsx. Recorded facts
 * (last period date) are visually distinguished from calculated estimates
 * (lavender pills, same token as web's "Estimated" chips) — never
 * presented with the same certainty, matching the web app's own framing.
 */
function CycleOverviewCard({ status, records }: CycleOverviewCardProps) {
  const latest = records[0] ?? null
  const cycleLength = calculateCycleLength(records.map((record) => record.startDate))
  const estimatedNext = calculateEstimatedNextPeriod(latest?.startDate ?? null, cycleLength)
  const latestDuration = latest ? calculatePeriodDuration(latest.startDate, latest.endDate) : null

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Your cycle at a glance</Text>

      {status === 'loading' && (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
        </View>
      )}

      {status === 'error' && <Text style={styles.mutedText}>We couldn&apos;t load your cycle overview. Please try again later.</Text>}

      {status === 'ready' && !latest && (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Start with what you know.</Text>
          <Text style={styles.mutedText}>Add your most recent cycle information to begin building a personal timeline.</Text>
        </View>
      )}

      {status === 'ready' && latest && (
        <View style={styles.body}>
          <View>
            <Text style={styles.recordedLabel}>RECORDED</Text>
            <Text style={styles.recordedText}>
              Last period started <Text style={styles.bold}>{formatFriendlyDate(latest.startDate)}</Text>
              {latestDuration && <Text style={styles.mutedText}> · {latestDuration} day{latestDuration === 1 ? '' : 's'}</Text>}
            </Text>
          </View>

          <View style={styles.pillRow}>
            {cycleLength ? (
              <Text style={styles.pill}>Estimated cycle length: {cycleLength} days</Text>
            ) : (
              <Text style={styles.dashedPill}>Add a second period to estimate cycle length</Text>
            )}
            {estimatedNext ? (
              <Text style={styles.pill}>Estimated next period: {formatFriendlyDate(estimatedNext)}</Text>
            ) : (
              <Text style={styles.dashedPill}>Add more history for a next-period estimate</Text>
            )}
          </View>

          <Text style={styles.disclaimer}>Estimates are calculated only from your recorded dates, may vary, and are not medical predictions.</Text>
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
    fontSize: 18,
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
    fontSize: 15,
    fontWeight: '600',
    color: colors.foreground,
  },
  mutedText: {
    fontSize: 13,
    color: colors.mutedForeground,
  },
  body: {
    gap: spacing.sm,
  },
  recordedLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
    color: colors.primary,
  },
  recordedText: {
    fontSize: 14,
    color: colors.foreground,
    marginTop: 2,
  },
  bold: {
    fontWeight: '700',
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
  dashedPill: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    color: colors.mutedForeground,
    fontSize: 12,
    borderRadius: 999,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    overflow: 'hidden',
  },
  disclaimer: {
    fontSize: 12,
    color: colors.mutedForeground,
  },
})

export default CycleOverviewCard
