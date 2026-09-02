import { createNativeStackNavigator } from '@react-navigation/native-stack'
import WelcomeScreen from '../screens/PreLogin/WelcomeScreen'
import InteractionIntelligenceIntroScreen from '../screens/PreLogin/InteractionIntelligenceIntroScreen'
import SignInScreen from '../screens/Auth/SignInScreen'
import SignUpScreen from '../screens/Auth/SignUpScreen'
import { colors } from '../theme/colors'
import type { UnauthenticatedStackParamList } from '../types/navigation'

const Stack = createNativeStackNavigator<UnauthenticatedStackParamList>()

/**
 * Everything reachable WITHOUT authentication (Section 8/9): the landing
 * experience and the sign-in/sign-up screens, as one stack. Mounted only
 * while AuthContext's status is 'unauthenticated' — see RootNavigator.tsx
 * for why swapping this out for AuthenticatedNavigator is state-driven,
 * not itself a navigation action.
 */
function UnauthenticatedNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="Welcome"
      screenOptions={{ headerStyle: { backgroundColor: colors.background }, headerTintColor: colors.foreground }}
    >
      <Stack.Screen name="Welcome" component={WelcomeScreen} options={{ headerShown: false }} />
      <Stack.Screen
        name="InteractionIntelligenceIntro"
        component={InteractionIntelligenceIntroScreen}
        options={{ title: 'Interaction Intelligence' }}
      />
      <Stack.Screen name="SignIn" component={SignInScreen} options={{ title: 'Sign in' }} />
      <Stack.Screen name="SignUp" component={SignUpScreen} options={{ title: 'Sign up' }} />
    </Stack.Navigator>
  )
}

export default UnauthenticatedNavigator
