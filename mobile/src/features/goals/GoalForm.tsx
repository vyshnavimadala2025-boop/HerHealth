import { useRef, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { colors } from '../../theme/colors'
import { spacing, radius } from '../../theme/spacing'
import OptionGroup from '../checkins/OptionGroup'
import { getLocalDateString } from '../checkins/types'
import {
  GOAL_CATEGORIES,
  NOTE_MAX_LENGTH,
  TARGET_PERIODS,
  TITLE_MAX_LENGTH,
  type GoalCategory,
  type TargetPeriod,
  type WellnessGoal,
} from './types'
import type { GoalInput } from './goalService'

interface FieldErrors {
  title?: string
  note?: string
  targetCount?: string
}

interface GoalFormProps {
  editingGoal: WellnessGoal | null
  onCreate: (input: GoalInput) => Promise<WellnessGoal>
  onUpdate: (id: string, input: GoalInput) => Promise<WellnessGoal>
  onSaved: () => void
  onCancelEdit: () => void
}

/**
 * Mobile scope: no start-date/target-date pickers (no date-picker
 * dependency installed) — startDate is always "today" for a new goal, and
 * preserved unchanged from editingGoal.startDate when editing (goals'
 * start_date is NOT NULL, so a value must always be sent). targetDate
 * always sent as null — an optional deadline marker, not core to whether
 * goal tracking works.
 *
 * Fields initialize directly from editingGoal (useState initializers, no
 * effect) — the caller (HomeScreen) remounts this component via a `key`
 * keyed on the goal being edited, which is the React-recommended way to
 * reset all this state when the edit target changes, rather than
 * synchronizing it with a setState-in-effect.
 */
function GoalForm({ editingGoal, onCreate, onUpdate, onSaved, onCancelEdit }: GoalFormProps) {
  const [title, setTitle] = useState(editingGoal?.title ?? '')
  const [category, setCategory] = useState<GoalCategory>(editingGoal?.category ?? 'custom')
  const [note, setNote] = useState(editingGoal?.note ?? '')
  const [targetCount, setTargetCount] = useState(editingGoal?.targetCount != null ? String(editingGoal.targetCount) : '')
  const [targetPeriod, setTargetPeriod] = useState<TargetPeriod | null>(editingGoal?.targetPeriod ?? null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const isSavingRef = useRef(false)

  const handleSubmit = async () => {
    if (isSavingRef.current) return

    const trimmedTitle = title.trim()
    const trimmedNote = note.trim()
    const nextErrors: FieldErrors = {}

    if (!trimmedTitle) {
      nextErrors.title = 'Title is required'
    } else if (trimmedTitle.length > TITLE_MAX_LENGTH) {
      nextErrors.title = `Title must be ${TITLE_MAX_LENGTH} characters or fewer`
    }
    if (trimmedNote.length > NOTE_MAX_LENGTH) {
      nextErrors.note = `Note must be ${NOTE_MAX_LENGTH} characters or fewer`
    }

    let parsedTargetCount: number | null = null
    if (targetCount.trim()) {
      const parsed = Number(targetCount)
      if (!Number.isInteger(parsed) || parsed <= 0) {
        nextErrors.targetCount = 'Target must be a whole number greater than 0'
      } else {
        parsedTargetCount = parsed
      }
    }

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    isSavingRef.current = true
    setIsSaving(true)
    setSaveError(null)
    setSaveSuccess(false)
    try {
      const input: GoalInput = {
        title: trimmedTitle,
        category,
        note: trimmedNote ? trimmedNote : null,
        targetCount: parsedTargetCount,
        targetPeriod: parsedTargetCount ? targetPeriod : null,
        startDate: editingGoal ? editingGoal.startDate : getLocalDateString(),
        targetDate: null,
      }
      if (editingGoal) {
        await onUpdate(editingGoal.id, input)
      } else {
        await onCreate(input)
      }
      setSaveSuccess(true)
      onSaved()

      if (!editingGoal) {
        setTitle('')
        setCategory('custom')
        setNote('')
        setTargetCount('')
        setTargetPeriod(null)
      }
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Something went wrong.')
    } finally {
      isSavingRef.current = false
      setIsSaving(false)
    }
  }

  const isEditing = !!editingGoal

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{isEditing ? 'Edit Wellness Goal' : 'Add a Wellness Goal'}</Text>
      <Text style={styles.subtitle}>
        This is a personal wellness routine and self-tracking tool, not a medical treatment plan. You can adjust
        this goal at any time.
      </Text>

      <View style={styles.fields}>
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Title</Text>
          <TextInput
            style={styles.input}
            value={title}
            maxLength={TITLE_MAX_LENGTH}
            onChangeText={setTitle}
            placeholder="e.g. Check in every day this week"
            placeholderTextColor={colors.mutedForeground}
          />
          {errors.title && <Text style={styles.error}>{errors.title}</Text>}
        </View>

        <OptionGroup label="Category" options={GOAL_CATEGORIES} value={category} onChange={setCategory} />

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
          <Text style={styles.noteCount}>
            {note.length}/{NOTE_MAX_LENGTH}
          </Text>
          {errors.note && <Text style={styles.error}>{errors.note}</Text>}
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Target (optional)</Text>
          <TextInput
            style={styles.input}
            value={targetCount}
            onChangeText={setTargetCount}
            keyboardType="number-pad"
            placeholder="e.g. 5"
            placeholderTextColor={colors.mutedForeground}
          />
          {errors.targetCount && <Text style={styles.error}>{errors.targetCount}</Text>}
        </View>

        {targetCount.trim() !== '' && (
          <OptionGroup
            label="Frequency"
            options={TARGET_PERIODS}
            value={targetPeriod}
            onChange={setTargetPeriod}
          />
        )}

        {saveError && (
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {saveError}
          </Text>
        )}
        {saveSuccess && (
          <Text accessibilityLiveRegion="polite" style={styles.success}>
            {isEditing ? 'Goal updated.' : 'Goal saved.'}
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
            <Text style={styles.primaryButtonText}>{isEditing ? 'Update Goal' : 'Save Goal'}</Text>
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
  noteCount: {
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

export default GoalForm
