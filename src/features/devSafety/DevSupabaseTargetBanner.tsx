import { useEffect } from 'react'
import { classifySupabaseUrl, LOCAL_SUPABASE_URL } from './supabaseTarget'

export const HOSTED_WARNING =
  'Dev Warning: Connected to hosted Supabase instead of local 127.0.0.1:54321 — stop Vite and run `npm run dev:local`.'

/**
 * Development-only guard (loaded from App.tsx behind import.meta.env.DEV, so
 * it is not in production bundles). Shows a high-visibility banner and logs a
 * console warning whenever the dev server's Supabase URL is not local.
 */
function DevSupabaseTargetBanner({ url }: { url: string | undefined }) {
  const target = classifySupabaseUrl(url)
  const message =
    target.kind === 'hosted'
      ? HOSTED_WARNING
      : target.kind === 'remote'
        ? `Dev Warning: Connected to a non-local Supabase (${target.host}) instead of ${LOCAL_SUPABASE_URL} — stop Vite and run \`npm run dev:local\`.`
        : target.kind === 'invalid'
          ? `Dev Warning: VITE_SUPABASE_URL is missing or invalid — stop Vite and run \`npm run dev:local\`.`
          : null

  const host = target.kind === 'hosted' || target.kind === 'remote' ? target.host : null

  useEffect(() => {
    if (message) console.warn(`[SIRILA] ${message}${host ? ` (host: ${host})` : ''}`)
  }, [message, host])

  if (!message) return null
  return (
    <div
      role="alert"
      className="sticky top-0 z-[100] border-b-2 border-red-900 bg-red-700 px-4 py-2 text-center text-sm font-semibold text-white"
    >
      {message}
      {target.kind === 'hosted' && <span className="ml-2 font-mono font-normal opacity-90">({target.host})</span>}
    </div>
  )
}

export default DevSupabaseTargetBanner
