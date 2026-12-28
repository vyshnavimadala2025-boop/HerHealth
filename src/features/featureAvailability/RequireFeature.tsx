import type { ReactNode } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { isFeatureVisible, type FeatureKey } from '@/features/featureAvailability/featureAvailability'

interface RequireFeatureProps {
  feature: FeatureKey
  /** Where to send a visitor when the feature is hidden. Ignored when `fallback` is given. */
  redirectTo?: string
  /** Rendered in place of the route when the feature is hidden (e.g. a calm "paused" notice). */
  fallback?: ReactNode
}

/**
 * Route-level guard driven by the central feature-availability config —
 * same layout-route pattern as RequireAdmin / RequireAiPreview /
 * RequireOnboarding. Route-level (not just hiding nav links) so a
 * bookmarked or typed URL can't reach a hidden feature's page either.
 *
 * UX only: this decides what the app renders, never what the server
 * allows. Server-side protection is RLS and the database's own checks.
 */
function RequireFeature({ feature, redirectTo = '/dashboard', fallback }: RequireFeatureProps) {
  if (!isFeatureVisible(feature)) {
    if (fallback !== undefined) return <>{fallback}</>
    return <Navigate to={redirectTo} replace />
  }
  return <Outlet />
}

export default RequireFeature
