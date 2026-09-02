import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors } from '../../theme/colors'
import { spacing, radius } from '../../theme/spacing'

interface MultiOptionGroupProps<T extends string> {
  label: string
  options: readonly { value: T; label: string }[]
  values: T[]
  onToggle: (value: T) => void
}

/**
 * Multi-select sibling of checkins/OptionGroup — same card-grid visual
 * language, but toggles membership in an array instead of replacing a
 * single value. Used for recovery_actions, the one field in this feature
 * that isn't a single-select or free text.
 */
function MultiOptionGroup<T extends string>({ label, options, values, onToggle }: MultiOptionGroupProps<T>) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.grid}>
        {options.map((option) => {
          const checked = values.includes(option.value)
          return (
            <Pressable
              key={option.value}
              onPress={() => onToggle(option.value)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
              style={[styles.option, checked && styles.optionSelected]}
            >
              <Text style={[styles.optionText, checked && styles.optionTextSelected]}>{option.label}</Text>
              {checked && <Text style={styles.checkmark}>✓</Text>}
            </Pressable>
          )
        })}
      </View>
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
})

export default MultiOptionGroup
