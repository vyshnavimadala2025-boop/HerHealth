import {
  Activity,
  BarChart3,
  CreditCard,
  LayoutDashboard,
  MessageSquareHeart,
  Receipt,
  ServerCog,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react'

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
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { key: 'dashboard', name: 'Dashboard', icon: LayoutDashboard, href: '/admin', end: true },
  { key: 'users', name: 'Users', icon: Users, href: '/admin/users' },
  { key: 'plans', name: 'Plans', icon: CreditCard, href: '/admin/plans' },
  { key: 'subscriptions', name: 'Subscriptions', icon: Receipt, href: '/admin/subscriptions' },
  { key: 'activity', name: 'Activity', icon: Activity, href: '/admin/activity' },
  { key: 'feedback', name: 'Feedback', icon: MessageSquareHeart, href: '/admin/feedback' },
  { key: 'feature-usage', name: 'Feature Usage', icon: BarChart3, href: '/admin/feature-usage' },
  { key: 'platform-health', name: 'Platform Health', icon: ServerCog, href: '/admin/health' },
  { key: 'settings', name: 'Settings', icon: Settings, href: '/admin/settings' },
]
