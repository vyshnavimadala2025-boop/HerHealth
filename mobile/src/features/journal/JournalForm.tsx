import { useRef, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { colors } from '../../theme/colors'
import { spacing, radius } from '../../theme/spacing'
import { TITLE_MAX_LENGTH, CONTENT_MAX_LENGTH, getLocalDateString, type JournalEntry } from './types'
import type { JournalEntryInput } from './journalService'

interface FieldErrors {
  title?: string
  content?: string
}

interface JournalFormProps {
  editingEntry: JournalEntry | null
  onSave: (input: JournalEntryInput) => Promise<JournalEntry>
  onSaved: (entry: JournalEntry) => void
}

/**
 * Mobile scope: no entry-date picker (no date-picker dependency
 * installed, matching checkins/stressRecovery/goals precedent) — new
 * entries always use today's date; editing preserves the entry's
 * original entryDate unchanged (immutable in this UI, same approach as
 * GoalForm's startDate).
 *
 * Privacy: title/content never appear in any console call or error
 * message anywhere in this file — only `error.message` (a fixed, safe
 * string from journalService) is ever surfaced.
 */
function JournalForm({ editingEntry, onSave, onSaved }: JournalFormProps) {
  const [title, setTitle] = useState(editingEntry?.title ?? '')
  const [content, setContent] = useState(editingEntry?.content ?? '')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const isSavingRef = useRef(false)

  const handleSubmit = async () => {
    if (isSavingRef.current) return

    const trimmedTitle = title.trim()
    const trimmedContent = content.trim()
    const nextErrors: FieldErrors = {}

    if (!trimmedTitle) {
      nextErrors.title = 'Title is required'
    } else if (trimmedTitle.length > TITLE_MAX_LENGTH) {
      nextErrors.title = `Title must be ${TITLE_MAX_LENGTH} characters or fewer`
    }
    if (!trimmedContent) {
      nextErrors.content = 'Journal content is required'
    } else if (trimmedContent.length > CONTENT_MAX_LENGTH) {
      nextErrors.content = `Journal content must be ${CONTENT_MAX_LENGTH} characters or fewer`
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    isSavingRef.current = true
    setIsSaving(true)
    setSaveError(null)
    setSaveSuccess(false)
    try {
      const saved = await onSave({
        title: trimmedTitle,
        content: trimmedContent,
        entryDate: editingEntry ? editingEntry.entryDate : getLocalDateString(),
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

  const isEditing = !!editingEntry

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{isEditing ? 'Edit Journal Entry' : 'Write a Journal Entry'}</Text>
      <Text style={styles.subtitle}>Your journal entries are private personal records and are not analyzed for medical purposes.</Text>

      <View style={styles.fields}>
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Title</Text>
          <TextInput
            style={styles.input}
            value={title}
            maxLength={TITLE_MAX_LENGTH}
            onChangeText={setTitle}
            placeholder="Give this entry a title"
            placeholderTextColor={colors.mutedForeground}
          />
          <Text style={styles.count}>
            {title.length}/{TITLE_MAX_LENGTH}
          </Text>
          {errors.title && <Text style={styles.error}>{errors.title}</Text>}
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Journal entry</Text>
          <TextInput
            style={styles.contentInput}
            value={content}
            maxLength={CONTENT_MAX_LENGTH}
            onChangeText={setContent}
            placeholder="Write what's on your mind…"
            placeholderTextColor={colors.mutedForeground}
            multiline
            textAlignVertical="top"
          />
          <Text style={styles.count}>
            {content.length}/{CONTENT_MAX_LENGTH}
          </Text>
          {errors.content && <Text style={styles.error}>{errors.content}</Text>}
        </View>

        {saveError && (
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {saveError}
          </Text>
        )}
        {saveSuccess && (
          <Text accessibilityLiveRegion="polite" style={styles.success}>
            {isEditing ? 'Journal entry updated.' : 'Journal entry saved.'}
          </Text>
        )}
      </View>

      <Pressable onPress={handleSubmit} disabled={isSaving} style={[styles.button, isSaving && styles.buttonDisabled]}>
        {isSaving ? (
          <ActivityIndicator color={colors.primaryForeground} />
        ) : (
          <Text style={styles.buttonText}>{isEditing ? 'Update Entry' : 'Save Entry'}</Text>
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
  contentInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.default,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 15,
    lineHeight: 22,
    color: colors.foreground,
    backgroundColor: colors.background,
    minHeight: 220,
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

export default JournalForm
