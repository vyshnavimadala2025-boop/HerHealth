import {
  Activity,
  BarChart3,
  CreditCard,
  Gift,
  LayoutDashboard,
  MessageSquareHeart,
  Receipt,
  ServerCog,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { isFeatureVisible, type FeatureKey } from '@/features/featureAvailability/featureAvailability'

/**
 * Single source of truth for the admin sidebar nav, mirroring the existing
 * *Catalog.ts pattern used by the public/authenticated nav (see
 * wellnessCatalog.ts, lifestyleCatalog.ts). `href: null` means "planned,
 * not yet built" — rendered as an inert, clearly-labeled disabled row
 * rather than a dead link or a /coming-soon/:slug placeholder.
 */
export interface AdminNavItem {
  key: string
  name: string
  icon: LucideIcon
  href: string | null
  /** NavLink `end` — true only for routes that must NOT stay highlighted on their own sub-routes (e.g. Dashboard at exactly /admin). Defaults to false. */
  end?: boolean
  /** Only listed while this feature is visible in the central feature-availability config. */
  requiresFeature?: FeatureKey
  /** Shows a small "Preview" tag: a development-only prototype with illustrative data. */
  preview?: boolean
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { key: 'dashboard', name: 'Dashboard', icon: LayoutDashboard, href: '/admin', end: true },
  { key: 'users', name: 'Users', icon: Users, href: '/admin/users' },
  { key: 'plans', name: 'Plans', icon: CreditCard, href: '/admin/plans', requiresFeature: 'payments' },
  { key: 'subscriptions', name: 'Subscriptions', icon: Receipt, href: '/admin/subscriptions', requiresFeature: 'payments' },
  { key: 'activity', name: 'Activity', icon: Activity, href: '/admin/activity' },
  { key: 'feedback', name: 'Feedback', icon: MessageSquareHeart, href: '/admin/feedback' },
  { key: 'feature-usage', name: 'Feature Usage', icon: BarChart3, href: '/admin/feature-usage' },
  { key: 'platform-health', name: 'Platform Health', icon: ServerCog, href: '/admin/health' },
  // CareBox admin prototype: development builds only (removed from production builds).
  ...(import.meta.env.DEV ? [{ key: 'carebox', name: 'CareBox', icon: Gift, href: '/admin/carebox', preview: true }] : []),
  { key: 'settings', name: 'Settings', icon: Settings, href: '/admin/settings' },
]

/**
 * The admin nav as currently shown: drops entries whose feature is hidden
 * (e.g. Plans and Subscriptions while payments are paused — both depend on
 * the held 0042–0046 schema). Their routes are guarded separately in
 * App.tsx, so hiding the link is not the only protection.
 */
export function getVisibleAdminNavItems(): AdminNavItem[] {
  return ADMIN_NAV_ITEMS.filter((item) => !item.requiresFeature || isFeatureVisible(item.requiresFeature))
}
