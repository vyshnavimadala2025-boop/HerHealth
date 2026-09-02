import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import HomeScreen from '../screens/Authenticated/HomeScreen'
import WellnessNavigator from './WellnessNavigator'
import JournalNavigator from './JournalNavigator'
import InsightsScreen from '../screens/Authenticated/InsightsScreen'
import ReportsScreen from '../screens/Authenticated/ReportsScreen'
import ProfileScreen from '../screens/Authenticated/ProfileScreen'
import SettingsScreen from '../screens/Authenticated/SettingsScreen'
import { colors } from '../theme/colors'
import type { AuthenticatedTabParamList } from '../types/navigation'

const Tab = createBottomTabNavigator<AuthenticatedTabParamList>()

/**
 * The authenticated shell's top-level areas (Section 7). Every screen is
 * Stage 1's placeholder (Section 22: real feature screens are Stage 3+).
 * Mounted only once AuthContext's status is 'authenticated'.
 */
function AuthenticatedNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.foreground,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Wellness" component={WellnessNavigator} options={{ headerShown: false }} />
      <Tab.Screen name="Journal" component={JournalNavigator} options={{ headerShown: false }} />
      <Tab.Screen name="Insights" component={InsightsScreen} />
      <Tab.Screen name="Reports" component={ReportsScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  )
}

export default AuthenticatedNavigator
