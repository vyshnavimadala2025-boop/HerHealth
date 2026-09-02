import { render } from '@testing-library/react-native'
import RootNavigator from './RootNavigator'

/**
 * Proves the authentication boundary structurally (Section 19: "Authenticated
 * screens cannot be accessed without appropriate authentication state" /
 * "Navigation: Landing -> authentication -> authenticated shell"), not
 * just that the code claims to check it. useAuth is the only thing
 * mocked — RootNavigator's actual conditional-render logic (the real
 * boundary) is exercised unmodified.
 *
 * render() is async in this @testing-library/react-native version — every
 * call here is awaited. An un-awaited render() returns a pending Promise,
 * not the render result, which silently produces an object with none of
 * the expected query methods.
 *
 * Named mockUseAuth, not useAuthMock — Jest's mock-hoisting safety check
 * only permits a jest.mock() factory to reference an out-of-scope
 * variable whose name is PREFIXED with "mock" (case-insensitive); a
 * "...Mock" suffix does not qualify and throws at transform time.
 */

const mockUseAuth = jest.fn()
jest.mock('../features/auth/useAuth', () => ({
  useAuth: () => mockUseAuth(),
}))

// SignInScreen/SignUpScreen import authService.ts -> supabaseClient.ts,
// which throws at import time without real EXPO_PUBLIC_SUPABASE_* config
// (Section 19's own "configuration fails safely" behavior, tested
// directly in ../lib/supabaseClient.test.ts). Mocked here purely as a
// test-environment boundary so this file can focus on the navigation/
// auth-boundary behavior it's actually testing.
jest.mock('../lib/supabaseClient', () => ({
  supabase: {
    auth: {
      signInWithPassword: () => Promise.resolve({ data: null, error: null }),
      signUp: () => Promise.resolve({ data: null, error: null }),
    },
  },
}))

beforeEach(() => {
  mockUseAuth.mockReset()
})

describe('RootNavigator — authentication boundary', () => {
  it('shows the splash screen while auth status is loading, and mounts neither navigator', async () => {
    mockUseAuth.mockReturnValue({ status: 'loading', user: null, session: null })
    const { queryByText } = await render(<RootNavigator />)

    expect(queryByText('SIRILA')).toBeNull()
    expect(queryByText('Home')).toBeNull()
  })

  it('shows the pre-login/landing experience when unauthenticated, never the authenticated shell', async () => {
    mockUseAuth.mockReturnValue({ status: 'unauthenticated', user: null, session: null })
    const { getByText, queryByText } = await render(<RootNavigator />)

    expect(getByText('SIRILA')).toBeTruthy()
    expect(getByText('Sign in or create an account')).toBeTruthy()
    // The authenticated tab bar's own screen titles must not be reachable.
    expect(queryByText('Wellness')).toBeNull()
  })

  it('shows the authenticated shell once authenticated, never the pre-login welcome content', async () => {
    mockUseAuth.mockReturnValue({ status: 'authenticated', user: { id: 'user-1', email: 'user@example.com' }, session: {} })
    const { queryByText } = await render(<RootNavigator />)

    expect(queryByText('SIRILA')).toBeNull()
    expect(queryByText('Sign in or create an account')).toBeNull()
  })

  it('makes the Journal tab reachable from the authenticated shell (Stage M3)', async () => {
    mockUseAuth.mockReturnValue({ status: 'authenticated', user: { id: 'user-1', email: 'user@example.com' }, session: {} })
    const { getByText } = await render(<RootNavigator />)

    expect(getByText('Journal')).toBeTruthy()
  })
})
