import { useEffect, useState } from 'react'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { getConsentState, grantConsent, revokeConsent } from '../../features/consent/consentStore'
import { colors } from '../../theme/colors'
import { spacing, radius } from '../../theme/spacing'
import type { ConsentState } from '../../types/consent'
import type { UnauthenticatedStackParamList } from '../../types/navigation'

type Props = NativeStackScreenProps<UnauthenticatedStackParamList, 'InteractionIntelligenceIntro'>

/**
 * Stage 1's Interaction Intelligence placeholder (Section 8/15/22):
 * establishes the pre-login navigation destination and exercises the real
 * consent foundation (../../features/consent/consentStore.ts) — the same
 * off-by-default, explicit-opt-in, 3-state model as the web app's Stage
 * 8A landing experience. Deliberately does NOT implement any actual
 * keystroke capture, dwell/flight timing, or aggregation — Section 15 is
 * explicit that the native module boundary (Java/Swift) is future work,
 * not this stage's.
 */
function InteractionIntelligenceIntroScreen({ navigation }: Props) {
  const [consent, setConsent] = useState<ConsentState>('not_consented')

  useEffect(() => {
    getConsentState('interaction_intelligence').then(setConsent)
  }, [])

  const handleTry = async () => {
    await grantConsent('interaction_intelligence')
    setConsent('consent_granted')
  }

  const handleDecline = async () => {
    await revokeConsent('interaction_intelligence')
    setConsent('consent_revoked')
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Interaction Intelligence</Text>
      <Text style={styles.description}>
        SIRILA can optionally learn how you naturally interact with your device — never what you
        type. The actual measurement engine arrives in a later stage; this is where you&apos;ll be
        able to try it.
      </Text>

      <View style={styles.consentBox}>
        <Text style={styles.consentLabel}>
          Consent status: <Text style={styles.consentValue}>{consent}</Text>
        </Text>
        <View style={styles.consentActions}>
          <Pressable style={[styles.button, styles.primaryButton]} onPress={handleTry}>
            <Text style={styles.primaryButtonText}>Enable</Text>
          </Pressable>
          <Pressable style={styles.button} onPress={handleDecline}>
            <Text style={styles.secondaryButtonText}>Not now</Text>
          </Pressable>
        </View>
      </View>

      <Pressable style={styles.backButton} onPress={() => navigation.goBack()}>
        <Text style={styles.secondaryButtonText}>Back</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: spacing.lg,
    gap: spacing.lg,
    backgroundColor: colors.background,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.foreground,
  },
  description: {
    fontSize: 15,
    color: colors.mutedForeground,
  },
  consentBox: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.default,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  consentLabel: {
    fontSize: 14,
    color: colors.mutedForeground,
  },
  consentValue: {
    fontWeight: '600',
    color: colors.foreground,
  },
  consentActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  button: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.default,
    alignItems: 'center',
  },
  primaryButton: {
    backgroundColor: colors.primary,
  },
  primaryButtonText: {
    color: colors.primaryForeground,
    fontSize: 14,
    fontWeight: '600',
  },
  secondaryButtonText: {
    color: colors.foreground,
    fontSize: 14,
    fontWeight: '500',
  },
  backButton: {
    marginTop: 'auto',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
})

export default InteractionIntelligenceIntroScreen
