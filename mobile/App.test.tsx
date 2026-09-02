import { render } from '@testing-library/react-native'
import App from './App'

/**
 * Section 19: "App startup — Application initializes successfully."
 * Mocks the Supabase client boundary only (so this test needs no real
 * EXPO_PUBLIC_SUPABASE_* configuration and makes no real network call) —
 * AuthProvider, RootNavigator, and every navigator/screen underneath run
 * for real, exactly as they would on-device.
 *
 * render() is async in this @testing-library/react-native version —
 * awaiting it (rather than only asserting the synchronous call doesn't
 * throw) is what actually proves initialization completes, since the
 * real work happens after the returned Promise resolves.
 */
jest.mock('./src/lib/supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  },
}))

describe('App', () => {
  it('initializes successfully and reaches the pre-login welcome screen (no session, no crash)', async () => {
    const { findByText } = await render(<App />)

    expect(await findByText('SIRILA')).toBeTruthy()
  })
})
