import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { colors } from '../theme/colors'

/** Shown only while AuthContext's status is 'loading' (Section 7's Splash step). */
function SplashScreen() {
  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
})

export default SplashScreen
