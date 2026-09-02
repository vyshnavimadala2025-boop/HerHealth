import { useCallback, useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { useAuth } from '../../features/auth/useAuth'
import { colors } from '../../theme/colors'
import { spacing, radius } from '../../theme/spacing'
import StressRecoveryForm from '../../features/stressRecovery/StressRecoveryForm'
import TodayStressStatusCard from '../../features/stressRecovery/TodayStressStatusCard'
import RecentStressEntries from '../../features/stressRecovery/RecentStressEntries'
import { getTodayStressRecoveryEntry, getRecentStressRecoveryEntries } from '../../features/stressRecovery/stressRecoveryService'
import type { StressRecoveryEntry } from '../../features/stressRecovery/types'
import type { WellnessStackParamList } from '../../types/navigation'

type LoadStatus = 'loading' | 'ready' | 'error'
type Props = NativeStackScreenProps<WellnessStackParamList, 'WellnessMain'>

/**
 * Mirrors HomeScreen's composition pattern exactly. Cycle tracking,
 * PCOS/PCOD, and fertility (this tab's original placeholder description)
 * remain unbuilt — Stress & Recovery was chosen as the next mobile
 * feature because it needs no new tables and no new dependencies, not
 * because it fulfills that original placeholder copy. A later stage can
 * revisit whether those belong on this tab or a new one.
 *
 * Section M4: this screen now also renders inside WellnessNavigator's
 * nested stack (as WellnessMain) with one small addition — a nav-link
 * card to CycleTracking — added here rather than a separate wrapper
 * screen, since that's the minimal change needed to satisfy the required
 * Wellness -> Cycle Tracking navigation path. Every existing Stress &
 * Recovery state/effect/handler below this point is unchanged.
 */
function WellnessScreen({ navigation }: Props) {
  const { user } = useAuth()
  const [todayStatus, setTodayStatus] = useState<LoadStatus>('loading')
  const [todayEntry, setTodayEntry] = useState<StressRecoveryEntry | null>(null)
  const [recentStatus, setRecentStatus] = useState<LoadStatus>('loading')
  const [recentEntries, setRecentEntries] = useState<StressRecoveryEntry[]>([])
  const scrollRef = useRef<ScrollView>(null)
  const formY = useRef(0)

  const loadToday = useCallback((userId: string) => {
    getTodayStressRecoveryEntry(userId)
      .then((entry) => {
        setTodayEntry(entry)
        setTodayStatus('ready')
      })
      .catch(() => setTodayStatus('error'))
  }, [])

  const loadRecent = useCallback((userId: string) => {
    getRecentStressRecoveryEntries(userId)
      .then((entries) => {
        setRecentEntries(entries)
        setRecentStatus('ready')
      })
      .catch(() => setRecentStatus('error'))
  }, [])

  useEffect(() => {
    if (!user?.id) return
    loadToday(user.id)
    loadRecent(user.id)
  }, [user?.id, loadToday, loadRecent])

  const handleSaved = (saved: StressRecoveryEntry) => {
    setTodayEntry(saved)
    if (user?.id) loadRecent(user.id)
  }

  const handleEditPress = () => {
    scrollRef.current?.scrollTo({ y: formY.current, animated: true })
  }

  const handleFormLayout = (event: LayoutChangeEvent) => {
    formY.current = event.nativeEvent.layout.y
  }

  if (!user) return null

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Pressable onPress={() => navigation.navigate('CycleTracking')} style={styles.navLink}>
        <Text style={styles.navLinkText}>Cycle Tracking</Text>
        <Text style={styles.navLinkArrow}>→</Text>
      </Pressable>
      <TodayStressStatusCard todayStatus={todayStatus} todayEntry={todayEntry} onEditPress={handleEditPress} />
      <View onLayout={handleFormLayout}>
        <StressRecoveryForm userId={user.id} initialEntry={todayEntry} todayStatus={todayStatus} onSaved={handleSaved} />
      </View>
      <RecentStressEntries status={recentStatus} entries={recentEntries} />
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
  navLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.default,
    backgroundColor: colors.card,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
  },
  navLinkText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.foreground,
  },
  navLinkArrow: {
    fontSize: 16,
    color: colors.primary,
  },
})

export default WellnessScreen
