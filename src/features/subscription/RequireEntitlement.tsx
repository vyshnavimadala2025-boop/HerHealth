import { Navigate, Outlet } from 'react-router-dom'
import FullScreenLoader from '@/components/shared/FullScreenLoader'
import FullScreenError from '@/components/shared/FullScreenError'
import { useEntitlements } from '@/features/subscription/useEntitlements'
import type { FeatureId } from '@/features/subscription/entitlements'

interface RequireEntitlementProps {
  feature: FeatureId
}

/**
 * Route guard for a single premium-gated feature route — same structural
 * pattern as every other route-level guard in this codebase (RequireAdmin,
 * RequireAiPreview, RequireVisualInsight, RequireOnboarding): a layout
 * route consumed as `<Route element={<RequireEntitlement feature="..." />}>`
 * wrapping the protected `<Route>`, not a children-wrapping component.
 *
 * HONEST LIMITATION — client-side only: unlike RequireAdmin (which can
 * truthfully say "this is UX convenience, the server also checks" because
 * public.is_admin() is re-verified inside every admin RPC), no equivalent
 * server-side entitlement check exists anywhere in this codebase yet. No
 * RPC or Edge Function currently reads plan_entitlements to authorize a
 * protected operation. This guard is sufficient for gating a UI surface —
 * Interaction Intelligence has no sensitive server-side data behind it
 * beyond its own, already consent-gated, client-side capture — but it is
 * NOT a real security boundary. A user could still reach whatever the
 * gated route's own components/queries can reach by other means (direct
 * navigation is blocked; a direct Supabase call from devtools is not).
 * Real server-side entitlement enforcement (the same SECURITY DEFINER
 * check-inside-the-RPC pattern is_admin() already establishes) is a later
 * requirement, to be added wherever an actual protected server-side
 * operation gated by plan exists — not invented here.
 *
 * Authentication is not this guard's concern. It is only ever mounted
 * nested inside ProtectedRoute (see App.tsx), which already redirects an
 * unauthenticated visitor to /login before this component — or the
 * useEntitlements() fetch it triggers — ever runs.
 */
function RequireEntitlement({ feature }: RequireEntitlementProps) {
  const { status, hasFeature, refresh } = useEntitlements()

  if (status === 'loading') {
    return <FullScreenLoader />
  }

  if (status === 'error') {
    // An entitlement lookup failure is never treated as "not entitled" —
    // a transient network/auth error must not silently deny a paying
    // user access to a feature they're actually entitled to.
    return (
      <FullScreenError
        title="Couldn't verify your subscription"
        description="Something went wrong checking your plan. Please try again."
        onRetry={refresh}
      />
    )
  }

  if (!hasFeature(feature)) {
    return <Navigate to="/subscription" replace />
  }

  return <Outlet />
}

export default RequireEntitlement
