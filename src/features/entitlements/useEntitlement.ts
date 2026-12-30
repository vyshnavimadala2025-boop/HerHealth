import { resolveEntitlement, type Entitlement } from '@/features/entitlements/resolveEntitlement'
import type { PremiumFeatureKey } from '@/features/entitlements/premiumCatalog'

/**
 * Pages ask this hook, never a plan ID. It is a hook (not a plain call) so
 * the plan lookup can be added later without touching any caller.
 */
export function useEntitlement(feature: PremiumFeatureKey): Entitlement {
  return resolveEntitlement(feature, { isDevBuild: import.meta.env.DEV })
}
