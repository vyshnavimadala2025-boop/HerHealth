/**
 * Section 19: "Configuration — Missing/invalid public configuration fails
 * safely." Deliberately does NOT mock @supabase/supabase-js or
 * react-native-url-polyfill — this exercises the real module's real
 * environment-variable check. AsyncStorage is mocked automatically via
 * the manual mock at __mocks__/@react-native-async-storage/async-storage.js
 * (no per-file jest.mock() call needed for a node_modules package once
 * that file exists — see Jest's manual-mocks documentation).
 */

const ORIGINAL_ENV = { ...process.env }

afterEach(() => {
  process.env = { ...ORIGINAL_ENV }
})

describe('supabaseClient — configuration safety', () => {
  it('throws a clear, non-crashing-in-a-confusing-way error when EXPO_PUBLIC_SUPABASE_URL is missing', () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = ''
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'fake-anon-key'

    expect(() => {
      jest.isolateModules(() => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.isolateModules needs CommonJS require() to re-run the module fresh each time; import() would not re-execute the cached module's top-level throw.
        require('./supabaseClient')
      })
    }).toThrow('Missing Supabase environment variables')
  })

  it('throws when EXPO_PUBLIC_SUPABASE_ANON_KEY is missing', () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co'
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = ''

    expect(() => {
      jest.isolateModules(() => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.isolateModules needs CommonJS require() to re-run the module fresh each time; import() would not re-execute the cached module's top-level throw.
        require('./supabaseClient')
      })
    }).toThrow('Missing Supabase environment variables')
  })

  it('never throws (does not reveal a partial secret) when both are present', () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co'
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'fake-anon-key'

    expect(() => {
      jest.isolateModules(() => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.isolateModules needs CommonJS require() to re-run the module fresh each time; import() would not re-execute the cached module's top-level throw.
        require('./supabaseClient')
      })
    }).not.toThrow()
  })
})
