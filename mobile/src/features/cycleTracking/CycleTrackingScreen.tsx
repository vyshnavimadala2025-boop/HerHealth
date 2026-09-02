import { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native'
import { useAuth } from '../auth/useAuth'
import { colors } from '../../theme/colors'
import { spacing } from '../../theme/spacing'
import CycleOverviewCard from './CycleOverviewCard'
import PeriodForm from './PeriodForm'
import PeriodHistoryList from './PeriodHistoryList'
import { getPeriodRecords, createPeriodRecord, updatePeriodRecord } from './cycleTrackingService'
import type { PeriodRecord } from './types'

type LoadStatus = 'loading' | 'ready' | 'error'

function CycleTrackingScreen() {
  const { user } = useAuth()
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [records, setRecords] = useState<PeriodRecord[]>([])
  const [editingRecord, setEditingRecord] = useState<PeriodRecord | null>(null)
  const scrollRef = useRef<ScrollView>(null)
  const formY = useRef(0)

  const loadRecords = useCallback((userId: string) => {
    getPeriodRecords(userId)
      .then((result) => {
        setRecords(result)
        setStatus('ready')
      })
      .catch(() => setStatus('error'))
  }, [])

  useEffect(() => {
    if (!user?.id) return
    loadRecords(user.id)
  }, [user?.id, loadRecords])

  const handleFormLayout = (event: LayoutChangeEvent) => {
    formY.current = event.nativeEvent.layout.y
  }

  const handleSave = async (input: Parameters<typeof createPeriodRecord>[1]) => {
    if (!user) throw new Error('You must be signed in to save a period record.')
    if (editingRecord) return updatePeriodRecord(user.id, editingRecord.id, input)
    return createPeriodRecord(user.id, input)
  }

  const handleSaved = (saved: PeriodRecord) => {
    setRecords((current) => {
      const withoutSaved = current.filter((record) => record.id !== saved.id)
      return [...withoutSaved, saved].sort((a, b) => (a.startDate < b.startDate ? 1 : -1))
    })
    setEditingRecord(null)
  }

  const handleEdit = (record: PeriodRecord) => {
    setEditingRecord(record)
    scrollRef.current?.scrollTo({ y: formY.current, animated: true })
  }

  const handleDeleted = (recordId: string) => {
    setRecords((current) => current.filter((record) => record.id !== recordId))
  }

  if (!user) return null

  return (
    <ScrollView ref={scrollRef} style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <CycleOverviewCard status={status} records={records} />
      <View onLayout={handleFormLayout}>
        <PeriodForm
          key={editingRecord?.id ?? 'new'}
          editingRecord={editingRecord}
          onSave={handleSave}
          onSaved={handleSaved}
          onCancelEdit={() => setEditingRecord(null)}
        />
      </View>
      <PeriodHistoryList status={status} records={records} userId={user.id} onEdit={handleEdit} onDeleted={handleDeleted} />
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
})

export default CycleTrackingScreen
