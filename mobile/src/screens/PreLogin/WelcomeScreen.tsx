import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors } from '../../theme/colors'
import { spacing, radius } from '../../theme/spacing'
import type { UnauthenticatedStackParamList } from '../../types/navigation'

type Props = NativeStackScreenProps<UnauthenticatedStackParamList, 'Welcome'>

/**
 * The pre-login entry point (Section 8): the user can understand SIRILA
 * and explore before ever authenticating. "Continue to authentication" is
 * a real, working navigation action, not a stub — Stage 1's own scope
 * explicitly includes the auth architecture, just not the wellness
 * feature screens behind it.
 */
function WelcomeScreen({ navigation }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>SIRILA</Text>
        <Text style={styles.subtitle}>A calm, private space for your wellness journey.</Text>
      </View>

      <View style={styles.actions}>
        <Pressable
          style={[styles.button, styles.primaryButton]}
          onPress={() => navigation.navigate('InteractionIntelligenceIntro')}
        >
          <Text style={styles.primaryButtonText}>Explore SIRILA</Text>
        </Pressable>
        <Pressable style={styles.button} onPress={() => navigation.navigate('SignIn')}>
          <Text style={styles.secondaryButtonText}>Sign in or create an account</Text>
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  title: {
    fontSize: 34,
    fontWeight: '700',
    color: colors.primary,
  },
  subtitle: {
    fontSize: 16,
    color: colors.mutedForeground,
    textAlign: 'center',
    maxWidth: 280,
  },
  actions: {
    gap: spacing.sm,
  },
  button: {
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
  secondaryButtonText: {
    color: colors.foreground,
    fontSize: 15,
    fontWeight: '500',
  },
})

export default WelcomeScreen
