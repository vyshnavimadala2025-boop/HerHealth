import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { signOut } from '../../features/auth/authService'
import { getConsentState, grantConsent, revokeConsent } from '../../features/consent/consentStore'
import { colors } from '../../theme/colors'
import { spacing, radius } from '../../theme/spacing'
import type { ConsentState } from '../../types/consent'

/**
 * Slightly more than a bare placeholder — a real, working sign-out
 * (Section 9's auth architecture exercised from an actual screen) and the
 * Interaction Intelligence consent toggle (Section 16: "Privacy settings,
 * data collection permissions" as a first-class concern), using the
 * Stage 1 consent foundation. No telemetry capture exists behind this
 * toggle yet (Section 15) — it demonstrates the consent boundary only.
 */
function SettingsScreen() {
  const [consent, setConsent] = useState<ConsentState>('not_consented')

  useEffect(() => {
    getConsentState('interaction_intelligence').then(setConsent)
  }, [])

  const toggleConsent = async () => {
    if (consent === 'consent_granted') {
      await revokeConsent('interaction_intelligence')
      setConsent('consent_revoked')
    } else {
      await grantConsent('interaction_intelligence')
      setConsent('consent_granted')
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Settings</Text>

      <View style={styles.row}>
        <Text style={styles.rowLabel}>Interaction Intelligence</Text>
        <Pressable onPress={toggleConsent} style={styles.toggle} accessibilityRole="switch" accessibilityState={{ checked: consent === 'consent_granted' }}>
          <Text style={styles.toggleText}>{consent === 'consent_granted' ? 'On' : 'Off'}</Text>
        </Pressable>
      </View>

      <Pressable onPress={signOut} style={styles.signOutButton}>
        <Text style={styles.signOutText}>Sign out</Text>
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
    fontSize: 22,
    fontWeight: '600',
    color: colors.foreground,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowLabel: {
    fontSize: 15,
    color: colors.foreground,
  },
  toggle: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.default,
    backgroundColor: colors.secondary,
  },
  toggleText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryForeground,
  },
  signOutButton: {
    marginTop: 'auto',
    paddingVertical: spacing.sm,
    borderRadius: radius.default,
    backgroundColor: colors.destructive,
    alignItems: 'center',
  },
  signOutText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.destructiveForeground,
  },
})

export default SettingsScreen
