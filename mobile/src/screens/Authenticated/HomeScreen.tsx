import { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native'
import { useAuth } from '../../features/auth/useAuth'
import { colors } from '../../theme/colors'
import { spacing } from '../../theme/spacing'
import CheckInForm from '../../features/checkins/CheckInForm'
import TodayStatusCard from '../../features/checkins/TodayStatusCard'
import RecentCheckIns from '../../features/checkins/RecentCheckIns'
import { getTodayCheckIn, getRecentCheckIns } from '../../features/checkins/checkinService'
import type { CheckIn } from '../../features/checkins/types'
import GoalForm from '../../features/goals/GoalForm'
import GoalList from '../../features/goals/GoalList'
import { getGoals, createGoal, updateGoal, completeGoal, reopenGoal, archiveGoal } from '../../features/goals/goalService'
import type { WellnessGoal } from '../../features/goals/types'

type LoadStatus = 'loading' | 'ready' | 'error'

function HomeScreen() {
  const { user } = useAuth()
  const [todayStatus, setTodayStatus] = useState<LoadStatus>('loading')
  const [todayCheckIn, setTodayCheckIn] = useState<CheckIn | null>(null)
  const [recentStatus, setRecentStatus] = useState<LoadStatus>('loading')
  const [recentCheckIns, setRecentCheckIns] = useState<CheckIn[]>([])
  const [goalsStatus, setGoalsStatus] = useState<LoadStatus>('loading')
  const [goals, setGoals] = useState<WellnessGoal[]>([])
  const [editingGoal, setEditingGoal] = useState<WellnessGoal | null>(null)
  const scrollRef = useRef<ScrollView>(null)
  const formY = useRef(0)
  const goalFormY = useRef(0)

  const loadToday = useCallback((userId: string) => {
    getTodayCheckIn(userId)
      .then((checkIn) => {
        setTodayCheckIn(checkIn)
        setTodayStatus('ready')
      })
      .catch(() => setTodayStatus('error'))
  }, [])

  const loadRecent = useCallback((userId: string) => {
    getRecentCheckIns(userId)
      .then((checkIns) => {
        setRecentCheckIns(checkIns)
        setRecentStatus('ready')
      })
      .catch(() => setRecentStatus('error'))
  }, [])

  const loadGoals = useCallback((userId: string) => {
    getGoals(userId)
      .then((result) => {
        setGoals(result)
        setGoalsStatus('ready')
      })
      .catch(() => setGoalsStatus('error'))
  }, [])

  useEffect(() => {
    if (!user?.id) return
    loadToday(user.id)
    loadRecent(user.id)
    loadGoals(user.id)
  }, [user?.id, loadToday, loadRecent, loadGoals])

  const handleSaved = (saved: CheckIn) => {
    setTodayCheckIn(saved)
    if (user?.id) loadRecent(user.id)
  }

  const handleEditPress = () => {
    scrollRef.current?.scrollTo({ y: formY.current, animated: true })
  }

  const handleFormLayout = (event: LayoutChangeEvent) => {
    formY.current = event.nativeEvent.layout.y
  }

  const handleGoalFormLayout = (event: LayoutChangeEvent) => {
    goalFormY.current = event.nativeEvent.layout.y
  }

  const handleGoalCreate = async (input: Parameters<typeof createGoal>[1]) => {
    if (!user) throw new Error('You must be signed in to save a wellness goal.')
    const saved = await createGoal(user.id, input)
    setGoals((current) => [saved, ...current])
    return saved
  }

  const handleGoalUpdate = async (goalId: string, input: Parameters<typeof updateGoal>[1]) => {
    const saved = await updateGoal(goalId, input)
    setGoals((current) => current.map((goal) => (goal.id === saved.id ? saved : goal)))
    setEditingGoal(null)
    return saved
  }

  const handleGoalEdit = (goal: WellnessGoal) => {
    setEditingGoal(goal)
    scrollRef.current?.scrollTo({ y: goalFormY.current, animated: true })
  }

  const handleGoalComplete = (goalId: string) => {
    completeGoal(goalId).then((saved) => setGoals((current) => current.map((goal) => (goal.id === saved.id ? saved : goal))))
  }

  const handleGoalReopen = (goalId: string) => {
    reopenGoal(goalId).then((saved) => setGoals((current) => current.map((goal) => (goal.id === saved.id ? saved : goal))))
  }

  const handleGoalArchive = (goalId: string) => {
    archiveGoal(goalId).then((saved) => setGoals((current) => current.map((goal) => (goal.id === saved.id ? saved : goal))))
  }

  const handleGoalDeleted = (goalId: string) => {
    setGoals((current) => current.filter((goal) => goal.id !== goalId))
  }

  if (!user) return null

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <TodayStatusCard todayStatus={todayStatus} todayCheckIn={todayCheckIn} onEditPress={handleEditPress} />
      <View onLayout={handleFormLayout}>
        <CheckInForm userId={user.id} initialCheckIn={todayCheckIn} todayStatus={todayStatus} onSaved={handleSaved} />
      </View>
      <RecentCheckIns status={recentStatus} checkIns={recentCheckIns} />

      <Text style={styles.sectionHeading}>Wellness Goals</Text>
      <View onLayout={handleGoalFormLayout}>
        <GoalForm
          key={editingGoal?.id ?? 'new'}
          editingGoal={editingGoal}
          onCreate={handleGoalCreate}
          onUpdate={handleGoalUpdate}
          onSaved={() => {}}
          onCancelEdit={() => setEditingGoal(null)}
        />
      </View>
      <GoalList
        status={goalsStatus}
        goals={goals}
        onEdit={handleGoalEdit}
        onComplete={handleGoalComplete}
        onReopen={handleGoalReopen}
        onArchive={handleGoalArchive}
        onDeleted={handleGoalDeleted}
      />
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
  sectionHeading: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.foreground,
    marginTop: spacing.sm,
  },
})

export default HomeScreen
