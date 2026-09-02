import { useState } from 'react'
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors } from '../../theme/colors'
import { spacing, radius } from '../../theme/spacing'
import { calculatePeriodDuration } from './cycleCalculations'
import { deletePeriodRecord } from './cycleTrackingService'
import { formatFriendlyDate, type PeriodRecord } from './types'

const NOTE_PREVIEW_LENGTH = 80

function notePreview(note: string | null) {
  if (!note) return null
  return note.length > NOTE_PREVIEW_LENGTH ? `${note.slice(0, NOTE_PREVIEW_LENGTH)}…` : note
}

interface PeriodHistoryRowProps {
  record: PeriodRecord
  userId: string
  onEdit: (record: PeriodRecord) => void
  onDeleted: (recordId: string) => void
}

function PeriodHistoryRow({ record, userId, onEdit, onDeleted }: PeriodHistoryRowProps) {
  const [isDeleting, setIsDeleting] = useState(false)
  const duration = calculatePeriodDuration(record.startDate, record.endDate)
  const preview = notePreview(record.note)

  const handleDelete = () => {
    Alert.alert('Delete this period record?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setIsDeleting(true)
          try {
            await deletePeriodRecord(userId, record.id)
            onDeleted(record.id)
          } catch {
            setIsDeleting(false)
            Alert.alert('We could not delete this record. Please try again.')
          }
        },
      },
    ])
  }

  return (
    <View style={styles.row}>
      <View style={styles.rowHeader}>
        <View style={styles.rowText}>
          <Text style={styles.rowDate}>
            {formatFriendlyDate(record.startDate)}
            {record.endDate ? ` – ${formatFriendlyDate(record.endDate)}` : ''}
          </Text>
          <Text style={styles.mutedText}>{duration ? `${duration} day${duration === 1 ? '' : 's'}` : 'End date not recorded'}</Text>
        </View>
        <View style={styles.rowActions}>
          <Pressable onPress={() => onEdit(record)} accessibilityLabel="Edit this period record">
            <Text style={styles.editText}>Edit</Text>
          </Pressable>
          <Pressable onPress={handleDelete} disabled={isDeleting} accessibilityLabel="Delete this period record">
            {isDeleting ? <ActivityIndicator size="small" color={colors.destructive} /> : <Text style={styles.deleteText}>Delete</Text>}
          </Pressable>
        </View>
      </View>
      {preview && <Text style={styles.mutedText}>{preview}</Text>}
    </View>
  )
}

interface PeriodHistoryListProps {
  status: 'loading' | 'ready' | 'error'
  records: PeriodRecord[]
  userId: string
  onEdit: (record: PeriodRecord) => void
  onDeleted: (recordId: string) => void
}

function PeriodHistoryList({ status, records, userId, onEdit, onDeleted }: PeriodHistoryListProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Your Period History</Text>

      {status === 'loading' && (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
        </View>
      )}

      {status === 'error' && <Text style={styles.mutedText}>We couldn&apos;t load your period history. Please try again later.</Text>}

      {status === 'ready' && records.length === 0 && (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No period records yet</Text>
          <Text style={styles.mutedText}>Add your first period to begin tracking your cycle.</Text>
        </View>
      )}

      {status === 'ready' && records.length > 0 && (
        <View style={styles.list}>
          {records.map((record) => (
            <PeriodHistoryRow key={record.id} record={record} userId={userId} onEdit={onEdit} onDeleted={onDeleted} />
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
    gap: spacing.xs,
  },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowDate: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.foreground,
  },
  rowActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  editText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  deleteText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.destructive,
  },
})

export default PeriodHistoryList
