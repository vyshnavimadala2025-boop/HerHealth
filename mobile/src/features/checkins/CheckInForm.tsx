import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { colors } from '../../theme/colors'
import { spacing, radius } from '../../theme/spacing'
import OptionGroup from './OptionGroup'
import { saveTodayCheckIn } from './checkinService'
import {
  MOOD_OPTIONS,
  ENERGY_LEVEL_OPTIONS,
  WELLBEING_OPTIONS,
  NOTE_MAX_LENGTH,
  type Mood,
  type EnergyLevel,
  type Wellbeing,
  type CheckIn,
} from './types'

interface CheckInFormProps {
  userId: string
  initialCheckIn: CheckIn | null
  todayStatus: 'loading' | 'ready' | 'error'
  onSaved: (checkIn: CheckIn) => void
}

interface FieldErrors {
  mood?: string
  energyLevel?: string
  wellbeing?: string
}

function CheckInForm({ userId, initialCheckIn, todayStatus, onSaved }: CheckInFormProps) {
  const [mood, setMood] = useState<Mood | null>(null)
  const [energyLevel, setEnergyLevel] = useState<EnergyLevel | null>(null)
  const [wellbeing, setWellbeing] = useState<Wellbeing | null>(null)
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const isSavingRef = useRef(false)
  const prefilledRef = useRef(false)

  useEffect(() => {
    if (initialCheckIn && !prefilledRef.current) {
      setMood(initialCheckIn.mood)
      setEnergyLevel(initialCheckIn.energyLevel)
      setWellbeing(initialCheckIn.wellbeing)
      setNote(initialCheckIn.note ?? '')
      prefilledRef.current = true
    }
  }, [initialCheckIn])

  const handleSubmit = async () => {
    if (isSavingRef.current) return

    const nextErrors: FieldErrors = {}
    if (!mood) nextErrors.mood = 'Please select your mood'
    if (!energyLevel) nextErrors.energyLevel = 'Please select your energy level'
    if (!wellbeing) nextErrors.wellbeing = 'Please select your general wellbeing'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    isSavingRef.current = true
    setIsSaving(true)
    setSaveError(null)
    setSaveSuccess(false)
    try {
      const trimmedNote = note.trim().slice(0, NOTE_MAX_LENGTH)
      const saved = await saveTodayCheckIn(userId, {
        mood: mood as Mood,
        energyLevel: energyLevel as EnergyLevel,
        wellbeing: wellbeing as Wellbeing,
        note: trimmedNote ? trimmedNote : null,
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

  const isUpdate = !!initialCheckIn
  const controlsDisabled = todayStatus === 'loading' || isSaving

  return (
    <View style={styles.card}>
      <Text style={styles.title}>How are you feeling today?</Text>
      <Text style={styles.subtitle}>
        SIRILA supports personal wellness tracking and does not provide medical diagnosis.
      </Text>

      <View style={styles.fields}>
        <OptionGroup
          label="Mood"
          options={MOOD_OPTIONS}
          value={mood}
          onChange={setMood}
          error={errors.mood ?? null}
        />
        <OptionGroup
          label="Energy level"
          options={ENERGY_LEVEL_OPTIONS}
          value={energyLevel}
          onChange={setEnergyLevel}
          error={errors.energyLevel ?? null}
        />
        <OptionGroup
          label="General wellbeing"
          options={WELLBEING_OPTIONS}
          value={wellbeing}
          onChange={setWellbeing}
          error={errors.wellbeing ?? null}
        />

        <View style={styles.noteGroup}>
          <Text style={styles.label}>Anything you&apos;d like to note today?</Text>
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
        </View>

        {saveError && (
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {saveError}
          </Text>
        )}
        {saveSuccess && (
          <Text accessibilityLiveRegion="polite" style={styles.success}>
            {isUpdate ? 'Check-in updated.' : 'Check-in saved.'}
          </Text>
        )}
      </View>

      <Pressable
        onPress={handleSubmit}
        disabled={controlsDisabled}
        style={[styles.button, controlsDisabled && styles.buttonDisabled]}
      >
        {isSaving ? (
          <ActivityIndicator color={colors.primaryForeground} />
        ) : (
          <Text style={styles.buttonText}>
            {isUpdate ? "Update Today's Check-In" : "Save Today's Check-In"}
          </Text>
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

export default CheckInForm
