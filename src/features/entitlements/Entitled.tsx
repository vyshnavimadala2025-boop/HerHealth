import type { ReactNode } from 'react'
import { useEntitlement } from '@/features/entitlements/useEntitlement'
import { PREMIUM_FEATURES, type PremiumFeatureKey } from '@/features/entitlements/premiumCatalog'

interface EntitledProps {
  feature: PremiumFeatureKey
  children: ReactNode
}

/**
 * Renders a premium feature only when the viewer is entitled. In
 * development builds the feature is labelled as a preview. In production it
 * renders nothing: there is no "Premium" badge or upgrade card while premium
 * can't actually be bought (doc 04 §5).
 */
function Entitled({ feature, children }: EntitledProps) {
  const entitlement = useEntitlement(feature)
  if (!entitlement.allowed) return null
  return (
    <section aria-label={PREMIUM_FEATURES[feature].label} data-entitlement={feature} className="flex flex-col gap-2">
      <p className="text-caption text-muted-foreground">
        Development preview of a planned premium feature: {PREMIUM_FEATURES[feature].label}. Not in the live app.
      </p>
      {children}
    </section>
  )
}

export default Entitled
