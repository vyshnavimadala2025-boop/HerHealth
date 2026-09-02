import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors } from '../../theme/colors'
import { spacing } from '../../theme/spacing'
import GoalCard from './GoalCard'
import type { WellnessGoal } from './types'

interface GoalListProps {
  status: 'loading' | 'ready' | 'error'
  goals: WellnessGoal[]
  onEdit: (goal: WellnessGoal) => void
  onComplete: (goalId: string) => void
  onReopen: (goalId: string) => void
  onArchive: (goalId: string) => void
  onDeleted: (goalId: string) => void
}

function GoalList({ status, goals, onEdit, onComplete, onReopen, onArchive, onDeleted }: GoalListProps) {
  return (
    <View style={styles.container}>
      {status === 'loading' && (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
        </View>
      )}

      {status === 'error' && <Text style={styles.mutedText}>We couldn&apos;t load your wellness goals. Please try again later.</Text>}

      {status === 'ready' && goals.length === 0 && (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No goals yet</Text>
          <Text style={styles.mutedText}>Add a wellness goal above to start tracking your progress.</Text>
        </View>
      )}

      {status === 'ready' && goals.length > 0 && (
        <View style={styles.list}>
          {goals.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              onEdit={onEdit}
              onComplete={onComplete}
              onReopen={onReopen}
              onArchive={onArchive}
              onDeleted={onDeleted}
            />
          ))}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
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
})

export default GoalList
