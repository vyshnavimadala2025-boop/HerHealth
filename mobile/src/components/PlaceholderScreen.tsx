import { StyleSheet, Text, View } from 'react-native'
import { colors } from '../theme/colors'
import { spacing } from '../theme/spacing'

interface PlaceholderScreenProps {
  title: string
  description: string
}

/**
 * Stage 1's architectural placeholder for every authenticated-shell screen
 * (Home/Wellness/Insights/Reports/Profile/Settings — Section 7/22: real
 * feature screens are Stage 3+). Exists so the navigation skeleton has a
 * real, renderable destination for every tab today, not a TODO comment.
 */
function PlaceholderScreen({ title, description }: PlaceholderScreenProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  title: {
    fontSize: 22,
    fontWeight: '600',
    color: colors.foreground,
  },
  description: {
    fontSize: 15,
    color: colors.mutedForeground,
    textAlign: 'center',
  },
})

export default PlaceholderScreen
