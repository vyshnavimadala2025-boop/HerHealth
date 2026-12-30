/**
 * Classifies the Supabase URL the dev server was started with, so a dev-only
 * banner can warn when local development is talking to a hosted project.
 * Pure function; used only from development builds.
 */
export type SupabaseTarget =
  | { kind: 'local' }
  | { kind: 'hosted'; host: string }
  | { kind: 'remote'; host: string }
  | { kind: 'invalid' }

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '0.0.0.0', '[::1]', '::1'])

export const LOCAL_SUPABASE_URL = 'http://127.0.0.1:54321'

export function classifySupabaseUrl(url: string | undefined): SupabaseTarget {
  if (!url) return { kind: 'invalid' }
  let host: string
  try {
    host = new URL(url).hostname.toLowerCase()
  } catch {
    return { kind: 'invalid' }
  }
  if (LOCAL_HOSTS.has(host)) return { kind: 'local' }
  if (host === 'supabase.co' || host.endsWith('.supabase.co') || host.endsWith('.supabase.in')) return { kind: 'hosted', host }
  return { kind: 'remote', host }
}
