import { createNativeStackNavigator } from '@react-navigation/native-stack'
import WellnessScreen from '../screens/Authenticated/WellnessScreen'
import CycleTrackingScreen from '../features/cycleTracking/CycleTrackingScreen'
import { colors } from '../theme/colors'
import type { WellnessStackParamList } from '../types/navigation'

const Stack = createNativeStackNavigator<WellnessStackParamList>()

/**
 * Wellness's own nested stack (Section M4), mounted as the "Wellness" tab
 * in AuthenticatedNavigator. WellnessScreen (Stress & Recovery, COMPLETE)
 * is reused completely unmodified as the entry screen — only a small
 * nav-link button was added to it, no existing logic touched.
 */
function WellnessNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.foreground,
      }}
    >
      <Stack.Screen name="WellnessMain" component={WellnessScreen} options={{ headerShown: false }} />
      <Stack.Screen name="CycleTracking" component={CycleTrackingScreen} options={{ title: 'Cycle Tracking' }} />
    </Stack.Navigator>
  )
}

export default WellnessNavigator
