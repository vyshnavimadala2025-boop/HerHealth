import { useEffect, useState } from 'react'
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors } from '../../theme/colors'
import { spacing, radius } from '../../theme/spacing'
import { useAuth } from '../auth/useAuth'
import { getCheckInCount } from '../checkins/checkinService'
import { getLocalDateString } from '../checkins/types'
import { deleteGoal } from './goalService'
import { addGoalProgressEntry, getGoalProgressEntries } from './goalProgressService'
import { GOAL_CATEGORIES, TARGET_PERIODS, formatFriendlyDate, getTargetWindowStart, type WellnessGoal } from './types'

function categoryLabel(category: string) {
  return GOAL_CATEGORIES.find((option) => option.value === category)?.label ?? category
}

function periodLabel(period: string | null) {
  if (!period) return null
  return TARGET_PERIODS.find((option) => option.value === period)?.label ?? period
}

function statusBadge(status: WellnessGoal['status']) {
  if (status === 'completed') return { label: 'Completed', bg: colors.support, fg: colors.supportForeground }
  if (status === 'archived') return { label: 'Archived', bg: colors.muted, fg: colors.mutedForeground }
  return { label: 'Active', bg: colors.accent, fg: colors.accentForeground }
}

interface GoalCardProps {
  goal: WellnessGoal
  onEdit: (goal: WellnessGoal) => void
  onComplete: (goalId: string) => void
  onReopen: (goalId: string) => void
  onArchive: (goalId: string) => void
  onDeleted: (goalId: string) => void
}

function GoalCard({ goal, onEdit, onComplete, onReopen, onArchive, onDeleted }: GoalCardProps) {
  const { user } = useAuth()
  const [windowCount, setWindowCount] = useState<number | null>(null)
  const [isLoggingProgress, setIsLoggingProgress] = useState(false)
  const [progressError, setProgressError] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const hasTarget = !!(goal.targetCount && goal.targetPeriod)

  useEffect(() => {
    if (!user || !hasTarget || !goal.targetPeriod) return
    let active = true
    const windowStart = getTargetWindowStart(goal.targetPeriod)

    const load = async () => {
      try {
        let count: number
        if (goal.category === 'checkins') {
          count = await getCheckInCount(user.id, { startDate: windowStart })
        } else {
          const entries = await getGoalProgressEntries(goal.id)
          count = entries.filter((entry) => entry.progressDate >= windowStart).length
        }
        if (active) setWindowCount(count)
      } catch {
        if (active) setWindowCount(null)
      }
    }

    load()
    return () => {
      active = false
    }
  }, [user, hasTarget, goal.id, goal.category, goal.targetPeriod])

  const displayedWindowCount = hasTarget ? windowCount : null

  const handleLogProgress = async () => {
    if (!user) return
    setIsLoggingProgress(true)
    setProgressError(null)
    try {
      await addGoalProgressEntry(user.id, goal.id, { progressDate: getLocalDateString(), note: null })
      setWindowCount((current) => (current ?? 0) + 1)
    } catch (error) {
      setProgressError(error instanceof Error ? error.message : 'Something went wrong.')
    } finally {
      setIsLoggingProgress(false)
    }
  }

  const handleDelete = () => {
    Alert.alert('Delete this goal?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setIsDeleting(true)
          try {
            await deleteGoal(goal.id)
            onDeleted(goal.id)
          } catch {
            setIsDeleting(false)
            Alert.alert('We could not delete this goal. Please try again.')
          }
        },
      },
    ])
  }

  const badge = statusBadge(goal.status)

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>{goal.title}</Text>
            <Text style={[styles.badge, { backgroundColor: badge.bg, color: badge.fg }]}>{badge.label}</Text>
          </View>
          <Text style={styles.mutedText}>{categoryLabel(goal.category)}</Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable onPress={() => onEdit(goal)} accessibilityLabel="Edit this goal">
            <Text style={styles.iconButtonText}>Edit</Text>
          </Pressable>
          <Pressable onPress={handleDelete} disabled={isDeleting} accessibilityLabel="Delete this goal">
            {isDeleting ? <ActivityIndicator size="small" color={colors.destructive} /> : <Text style={styles.deleteText}>Delete</Text>}
          </Pressable>
        </View>
      </View>

      {goal.note && <Text style={styles.mutedText}>{goal.note}</Text>}

      {goal.targetCount && (
        <View style={styles.targetRow}>
          <Text style={styles.mutedText}>
            Target: {goal.targetCount}
            {periodLabel(goal.targetPeriod) ? ` ${periodLabel(goal.targetPeriod)}` : ' (one-time)'}
            {displayedWindowCount !== null && ` — ${displayedWindowCount} of ${goal.targetCount} so far`}
          </Text>
          {displayedWindowCount !== null && displayedWindowCount >= goal.targetCount && (
            <Text style={[styles.badge, { backgroundColor: colors.support, color: colors.supportForeground }]}>
              Target reached
            </Text>
          )}
        </View>
      )}

      <Text style={styles.mutedText}>Started {formatFriendlyDate(goal.startDate)}</Text>

      {goal.category === 'custom' && goal.status === 'active' && (
        <View style={styles.fieldGroup}>
          <Pressable onPress={handleLogProgress} disabled={isLoggingProgress} style={styles.logButton}>
            {isLoggingProgress ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Text style={styles.logButtonText}>Log progress for today</Text>
            )}
          </Pressable>
          {progressError && <Text style={styles.error}>{progressError}</Text>}
        </View>
      )}

      <View style={styles.actionRow}>
        {goal.status === 'active' && (
          <>
            <Pressable onPress={() => onComplete(goal.id)} style={[styles.actionButton, styles.primaryAction]}>
              <Text style={styles.primaryActionText}>Mark complete</Text>
            </Pressable>
            <Pressable onPress={() => onArchive(goal.id)} style={[styles.actionButton, styles.outlineAction]}>
              <Text style={styles.outlineActionText}>Archive</Text>
            </Pressable>
          </>
        )}
        {goal.status === 'completed' && (
          <>
            <Pressable onPress={() => onReopen(goal.id)} style={[styles.actionButton, styles.outlineAction]}>
              <Text style={styles.outlineActionText}>Reopen</Text>
            </Pressable>
            <Pressable onPress={() => onArchive(goal.id)} style={[styles.actionButton, styles.outlineAction]}>
              <Text style={styles.outlineActionText}>Archive</Text>
            </Pressable>
          </>
        )}
        {goal.status === 'archived' && (
          <Pressable onPress={() => onReopen(goal.id)} style={[styles.actionButton, styles.outlineAction]}>
            <Text style={styles.outlineActionText}>Reopen</Text>
          </Pressable>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.default,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.foreground,
  },
  badge: {
    fontSize: 11,
    fontWeight: '600',
    borderRadius: 999,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  headerActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  iconButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  deleteText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.destructive,
  },
  mutedText: {
    fontSize: 13,
    color: colors.mutedForeground,
  },
  targetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
  fieldGroup: {
    gap: spacing.xs,
  },
  logButton: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.default,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  logButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
  },
  error: {
    fontSize: 13,
    color: colors.destructive,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  actionButton: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.default,
  },
  primaryAction: {
    backgroundColor: colors.primary,
  },
  primaryActionText: {
    color: colors.primaryForeground,
    fontSize: 13,
    fontWeight: '600',
  },
  outlineAction: {
    borderWidth: 1,
    borderColor: colors.border,
  },
  outlineActionText: {
    color: colors.foreground,
    fontSize: 13,
    fontWeight: '600',
  },
})

export default GoalCard
