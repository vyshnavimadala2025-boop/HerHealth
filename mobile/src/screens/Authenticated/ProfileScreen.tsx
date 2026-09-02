import { StyleSheet, Text, View } from 'react-native'
import { useAuth } from '../../features/auth/useAuth'
import { colors } from '../../theme/colors'
import { spacing } from '../../theme/spacing'

/**
 * Slightly more than a bare placeholder — reads the real authenticated
 * user's email from useAuth() (Section 9's auth architecture actually
 * wired end-to-end), without yet fetching a full profile record (Section
 * 6's own note: no mobile profile service exists yet).
 */
function ProfileScreen() {
  const { user } = useAuth()

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Profile</Text>
      <Text style={styles.description}>{user?.email ?? 'Signed in'}</Text>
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
  },
})

export default ProfileScreen
