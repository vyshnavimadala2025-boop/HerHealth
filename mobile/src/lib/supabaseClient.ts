// Mobile Supabase client — Stage 1 of the SIRILA mobile foundation.
//
// Deliberately NOT a copy of the web app's src/lib/supabaseClient.ts.
// That file relies on the browser's own storage/URL handling implicitly
// (supabase-js defaults to `window.localStorage` and needs a global
// `URL` implementation neither of which React Native provides) — copying
// it verbatim would fail at runtime on-device, not just in a linter. This
// file is the mobile-appropriate equivalent: same backend project, same
// schema, same RLS, same auth model (Section 9/10) — only the storage
// and polyfill layer differs, exactly as much as the platform actually
// requires and no more.
//
// EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY are the
// mobile-side mirror of the web app's VITE_SUPABASE_URL/VITE_SUPABASE_ANON_KEY
// (Section 11) — the Supabase anon key is already designed by Supabase to
// be public/client-safe (it's protected by RLS, not secrecy), the same
// assumption the web app already makes. The service-role key must NEVER
// appear in this file, this package, or any EXPO_PUBLIC_ variable — an
// EXPO_PUBLIC_-prefixed variable is bundled directly into the compiled
// app and is exactly as readable by anyone as VITE_-prefixed variables
// are on web.
import 'react-native-url-polyfill/auto'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing Supabase environment variables. Check your .env against .env.example (EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY).',
  )
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    // AsyncStorage, not the browser localStorage the web client implicitly
    // uses — React Native has no localStorage. Session tokens themselves
    // are not stored here in Stage 1's default path; see
    // src/features/auth/secureSession.ts for why SecureStore is used
    // instead for the actual auth token persistence, and how the two
    // relate.
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    // React Native has no browser URL bar for Supabase to inspect for an
    // OAuth/magic-link redirect fragment — detecting one from `window`
    // would throw. Deep-link-based session handling (Expo Linking) is a
    // deliberate Stage 2+ concern, not implemented here.
    detectSessionInUrl: false,
  },
})
