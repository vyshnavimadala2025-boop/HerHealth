import { useRef, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { colors } from '../../theme/colors'
import { spacing, radius } from '../../theme/spacing'
import { NOTE_MAX_LENGTH, getLocalDateString, isValidDateString, type PeriodRecord } from './types'
import type { PeriodRecordInput } from './cycleTrackingService'

interface FieldErrors {
  startDate?: string
  endDate?: string
}

interface PeriodFormProps {
  editingRecord: PeriodRecord | null
  onSave: (input: PeriodRecordInput) => Promise<PeriodRecord>
  onSaved: (record: PeriodRecord) => void
  onCancelEdit: () => void
}

/**
 * Mobile scope: no native date-picker dependency is installed, and unlike
 * check-ins/stress-recovery/goals/journal, period tracking genuinely can't
 * simplify start/end date to "always today" — periods are routinely
 * logged for past days, sometimes with no end date yet. So start/end are
 * plain TextInputs in 'YYYY-MM-DD' format, validated with
 * isValidDateString() (real calendar-date check, not just a regex) plus
 * the same business rules the web form enforces (not in the future, end
 * not before start). A native picker would be a natural follow-up polish
 * item, not added here per the "don't install unless genuinely necessary"
 * discipline already established across every prior mobile stage.
 */
function PeriodForm({ editingRecord, onSave, onSaved, onCancelEdit }: PeriodFormProps) {
  const [startDate, setStartDate] = useState(editingRecord?.startDate ?? '')
  const [endDate, setEndDate] = useState(editingRecord?.endDate ?? '')
  const [note, setNote] = useState(editingRecord?.note ?? '')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const isSavingRef = useRef(false)

  const handleSubmit = async () => {
    if (isSavingRef.current) return

    const today = getLocalDateString()
    const nextErrors: FieldErrors = {}

    if (!startDate) {
      nextErrors.startDate = 'Start date is required'
    } else if (!isValidDateString(startDate)) {
      nextErrors.startDate = 'Enter a valid date as YYYY-MM-DD'
    } else if (startDate > today) {
      nextErrors.startDate = 'Start date cannot be in the future'
    }

    if (endDate) {
      if (!isValidDateString(endDate)) {
        nextErrors.endDate = 'Enter a valid date as YYYY-MM-DD'
      } else if (endDate > today) {
        nextErrors.endDate = 'End date cannot be in the future'
      } else if (startDate && isValidDateString(startDate) && endDate < startDate) {
        nextErrors.endDate = 'End date cannot be before the start date'
      }
    }

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    isSavingRef.current = true
    setIsSaving(true)
    setSaveError(null)
    setSaveSuccess(false)
    try {
      const trimmedNote = note.trim().slice(0, NOTE_MAX_LENGTH)
      const saved = await onSave({
        startDate,
        endDate: endDate || null,
        note: trimmedNote ? trimmedNote : null,
      })
      setSaveSuccess(true)
      onSaved(saved)
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Something went wrong.')
    } finally {
      isSavingRef.current = false
      setIsSaving(false)
    }
  }

  const isEditing = !!editingRecord

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{isEditing ? 'Edit Period' : 'Add a Period'}</Text>
      <Text style={styles.subtitle}>SIRILA supports personal cycle tracking and does not provide medical diagnosis.</Text>

      <View style={styles.fields}>
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Period start date</Text>
          <TextInput
            style={styles.input}
            value={startDate}
            onChangeText={setStartDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={colors.mutedForeground}
            keyboardType="numbers-and-punctuation"
            maxLength={10}
            testID="cycle-period-start-date"
          />
          {errors.startDate && <Text style={styles.error}>{errors.startDate}</Text>}
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Period end date (optional)</Text>
          <TextInput
            style={styles.input}
            value={endDate}
            onChangeText={setEndDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={colors.mutedForeground}
            keyboardType="numbers-and-punctuation"
            maxLength={10}
            testID="cycle-period-end-date"
          />
          {errors.endDate && <Text style={styles.error}>{errors.endDate}</Text>}
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Note (optional)</Text>
          <TextInput
            style={styles.noteInput}
            value={note}
            maxLength={NOTE_MAX_LENGTH}
            onChangeText={setNote}
            placeholder="Optional"
            placeholderTextColor={colors.mutedForeground}
            multiline
          />
          <Text style={styles.count}>
            {note.length}/{NOTE_MAX_LENGTH}
          </Text>
        </View>

        {saveError && (
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {saveError}
          </Text>
        )}
        {saveSuccess && (
          <Text accessibilityLiveRegion="polite" style={styles.success}>
            {isEditing ? 'Period updated.' : 'Period saved.'}
          </Text>
        )}
      </View>

      <View style={styles.buttonRow}>
        {isEditing && (
          <Pressable onPress={onCancelEdit} disabled={isSaving} style={[styles.button, styles.outlineButton]}>
            <Text style={styles.outlineButtonText}>Cancel</Text>
          </Pressable>
        )}
        <Pressable onPress={handleSubmit} disabled={isSaving} style={[styles.button, styles.primaryButton, isSaving && styles.buttonDisabled]}>
          {isSaving ? (
            <ActivityIndicator color={colors.primaryForeground} />
          ) : (
            <Text style={styles.primaryButtonText}>{isEditing ? 'Update Period' : 'Save Period'}</Text>
          )}
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.default,
    padding: spacing.md,
    gap: spacing.md,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.foreground,
  },
  subtitle: {
    fontSize: 13,
    color: colors.mutedForeground,
  },
  fields: {
    gap: spacing.md,
  },
  fieldGroup: {
    gap: spacing.xs,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.foreground,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.default,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 15,
    color: colors.foreground,
    backgroundColor: colors.background,
  },
  noteInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.default,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 15,
    color: colors.foreground,
    backgroundColor: colors.background,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  count: {
    fontSize: 12,
    color: colors.mutedForeground,
    textAlign: 'right',
  },
  error: {
    fontSize: 13,
    color: colors.destructive,
  },
  success: {
    fontSize: 13,
    color: colors.primary,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  button: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.default,
    alignItems: 'center',
  },
  primaryButton: {
    backgroundColor: colors.primary,
  },
  primaryButtonText: {
    color: colors.primaryForeground,
    fontSize: 16,
    fontWeight: '600',
  },
  outlineButton: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  outlineButtonText: {
    color: colors.foreground,
    fontSize: 16,
    fontWeight: '600',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
})

export default PeriodForm
