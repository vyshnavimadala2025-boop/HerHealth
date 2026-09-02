import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors } from '../../theme/colors'
import { spacing, radius } from '../../theme/spacing'

interface OptionGroupProps<T extends string> {
  label: string
  options: readonly { value: T; label: string }[]
  value: T | null
  onChange: (value: T) => void
  error?: string | null
}

/**
 * Mobile equivalent of the web app's shadcn RadioGroup-based option grid —
 * there's no RadioGroup or icon library on mobile, so this is a plain
 * Pressable-card grid with a text checkmark glyph for the selected state.
 */
function OptionGroup<T extends string>({ label, options, value, onChange, error }: OptionGroupProps<T>) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.grid} accessibilityRole="radiogroup">
        {options.map((option) => {
          const checked = value === option.value
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: checked }}
              style={[styles.option, checked && styles.optionSelected]}
            >
              <Text style={[styles.optionText, checked && styles.optionTextSelected]}>{option.label}</Text>
              {checked && <Text style={styles.checkmark}>✓</Text>}
            </Pressable>
          )
        })}
      </View>
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.foreground,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    minWidth: '46%',
    flexGrow: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.default,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.card,
  },
  optionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.accent,
  },
  optionText: {
    fontSize: 14,
    color: colors.foreground,
  },
  optionTextSelected: {
    color: colors.accentForeground,
    fontWeight: '600',
  },
  checkmark: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: '700',
  },
  error: {
    fontSize: 13,
    color: colors.destructive,
  },
})

export default OptionGroup
