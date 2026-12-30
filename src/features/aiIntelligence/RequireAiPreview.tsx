import { Navigate, Outlet } from 'react-router-dom'
import { SIRILA_CHAT_VISIBLE } from '@/features/aiIntelligence/constants'

/**
 * Gates the SIRILA Intelligence surface (/ai, /ai/journal,
 * /ai/:conversationId) on SIRILA_CHAT_VISIBLE (central feature-availability
 * config). While chat is 'unavailable' the pages still render — each one
 * shows an honest unavailable state and never offers sending — so this
 * guard only redirects if the feature is fully disabled. Visual Insight
 * (/ai/visual-insight) has its own separate guard, RequireVisualInsight,
 * nested inside this one, and remains disabled.
 *
 * Route-level, not just nav-link hiding, since that alone wouldn't stop
 * direct navigation. Redirects to /dashboard rather than a 404 so it
 * reads as "not available," not as a broken link.
 */
function RequireAiPreview() {
  if (!SIRILA_CHAT_VISIBLE) {
    return <Navigate to="/dashboard" replace />
  }
  return <Outlet />
}

export default RequireAiPreview
