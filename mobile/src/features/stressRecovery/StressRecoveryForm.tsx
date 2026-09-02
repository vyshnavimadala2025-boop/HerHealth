import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { colors } from '../../theme/colors'
import { spacing, radius } from '../../theme/spacing'
import OptionGroup from '../checkins/OptionGroup'
import MultiOptionGroup from './MultiOptionGroup'
import { saveTodayStressRecoveryEntry } from './stressRecoveryService'
import {
  STRESS_LEVEL_OPTIONS,
  RECOVERY_LEVEL_OPTIONS,
  RECOVERY_ACTION_OPTIONS,
  REFLECTION_MAX_LENGTH,
  type StressLevel,
  type RecoveryLevel,
  type RecoveryAction,
  type StressRecoveryEntry,
} from './types'

interface StressRecoveryFormProps {
  userId: string
  initialEntry: StressRecoveryEntry | null
  todayStatus: 'loading' | 'ready' | 'error'
  onSaved: (entry: StressRecoveryEntry) => void
}

/**
 * Mirrors CheckInForm's structure exactly. Unlike check-in's mood/energy/
 * wellbeing, every field here is genuinely optional (matching the web
 * form's own validation — stress/recovery level and recovery actions have
 * no "required" state, only reflection has a length cap enforced via
 * TextInput's own maxLength). So there is no field-error state to manage.
 */
function StressRecoveryForm({ userId, initialEntry, todayStatus, onSaved }: StressRecoveryFormProps) {
  const [stressLevel, setStressLevel] = useState<StressLevel | null>(null)
  const [recoveryLevel, setRecoveryLevel] = useState<RecoveryLevel | null>(null)
  const [recoveryActions, setRecoveryActions] = useState<RecoveryAction[]>([])
  const [reflection, setReflection] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const isSavingRef = useRef(false)
  const prefilledRef = useRef(false)

  useEffect(() => {
    if (initialEntry && !prefilledRef.current) {
      setStressLevel(initialEntry.stressLevel)
      setRecoveryLevel(initialEntry.recoveryLevel)
      setRecoveryActions(initialEntry.recoveryActions)
      setReflection(initialEntry.reflection ?? '')
      prefilledRef.current = true
    }
  }, [initialEntry])

  const toggleRecoveryAction = (value: RecoveryAction) => {
    setRecoveryActions((current) => (current.includes(value) ? current.filter((item) => item !== value) : [...current, value]))
  }

  const handleSubmit = async () => {
    if (isSavingRef.current) return

    isSavingRef.current = true
    setIsSaving(true)
    setSaveError(null)
    setSaveSuccess(false)
    try {
      const trimmedReflection = reflection.trim().slice(0, REFLECTION_MAX_LENGTH)
      const saved = await saveTodayStressRecoveryEntry(userId, {
        stressLevel,
        recoveryLevel,
        recoveryActions,
        reflection: trimmedReflection ? trimmedReflection : null,
      })
      prefilledRef.current = true
      setSaveSuccess(true)
      onSaved(saved)
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Something went wrong.')
    } finally {
      isSavingRef.current = false
      setIsSaving(false)
    }
  }

  const isUpdate = !!initialEntry
  const controlsDisabled = todayStatus === 'loading' || isSaving

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Stress &amp; Recovery Check-In</Text>
      <Text style={styles.subtitle}>
        This records what you choose to enter for wellness awareness only. It does not diagnose anxiety,
        depression, burnout, or any other condition, and does not replace advice from a qualified healthcare
        professional.
      </Text>

      <View style={styles.fields}>
        <OptionGroup label="Stress level (optional)" options={STRESS_LEVEL_OPTIONS} value={stressLevel} onChange={setStressLevel} />
        <OptionGroup
          label="Recovery level (optional)"
          options={RECOVERY_LEVEL_OPTIONS}
          value={recoveryLevel}
          onChange={setRecoveryLevel}
        />
        <MultiOptionGroup
          label="Recovery actions today (optional)"
          options={RECOVERY_ACTION_OPTIONS}
          values={recoveryActions}
          onToggle={toggleRecoveryAction}
        />

        <View style={styles.noteGroup}>
          <Text style={styles.label}>Reflection</Text>
          <TextInput
            style={styles.noteInput}
            value={reflection}
            maxLength={REFLECTION_MAX_LENGTH}
            onChangeText={setReflection}
            placeholder="Optional — context in your own words"
            placeholderTextColor={colors.mutedForeground}
            multiline
          />
          <Text style={styles.noteCount}>
            {reflection.length}/{REFLECTION_MAX_LENGTH}
          </Text>
        </View>

        {saveError && (
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {saveError}
          </Text>
        )}
        {saveSuccess && (
          <Text accessibilityLiveRegion="polite" style={styles.success}>
            {isUpdate ? 'Entry updated.' : 'Entry saved.'}
          </Text>
        )}
      </View>

      <Pressable onPress={handleSubmit} disabled={controlsDisabled} style={[styles.button, controlsDisabled && styles.buttonDisabled]}>
        {isSaving ? (
          <ActivityIndicator color={colors.primaryForeground} />
        ) : (
          <Text style={styles.buttonText}>{isUpdate ? 'Update Entry' : 'Save Entry'}</Text>
        )}
      </Pressable>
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
  noteGroup: {
    gap: spacing.xs,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.foreground,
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
  button: {
    paddingVertical: spacing.md,
    borderRadius: radius.default,
    alignItems: 'center',
    backgroundColor: colors.primary,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: colors.primaryForeground,
    fontSize: 16,
    fontWeight: '600',
  },
})

export default StressRecoveryForm
