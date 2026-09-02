import { NavigationContainer } from '@react-navigation/native'
import { useAuth } from '../features/auth/useAuth'
import SplashScreen from '../screens/SplashScreen'
import UnauthenticatedNavigator from './UnauthenticatedNavigator'
import AuthenticatedNavigator from './AuthenticatedNavigator'

/**
 * The authentication BOUNDARY itself (Section 7/9). Deliberately not a
 * navigable route — this is the officially recommended React Navigation
 * pattern: which navigator is mounted is driven directly by
 * AuthContext.status, so there is no route a screen could navigate to
 * that bypasses it, and no stale screen from the other navigator can
 * remain mounted after a status change (swapping the mounted component
 * tree unmounts the previous one entirely, per React's own reconciliation
 * rules — not something this file has to enforce itself).
 */
function RootNavigator() {
  const { status } = useAuth()

  if (status === 'loading') {
    return <SplashScreen />
  }

  return <NavigationContainer>{status === 'authenticated' ? <AuthenticatedNavigator /> : <UnauthenticatedNavigator />}</NavigationContainer>
}

export default RootNavigator
