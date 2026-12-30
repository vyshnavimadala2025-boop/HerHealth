import { Link } from 'react-router-dom'
import {
  Bell,
  Crown,
  Download,
  Lock,
  LogOut,
  Monitor,
  Moon,
  Settings,
  Sun,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/features/auth/useAuth'
import { useLogout } from '@/features/auth/useLogout'
import { isFeatureVisible } from '@/features/featureAvailability/featureAvailability'
import { useTheme } from '@/features/theme/useTheme'
import type { ThemePreference } from '@/features/theme/theme'

const NEXT_THEME: Record<ThemePreference, ThemePreference> = { light: 'dark', dark: 'system', system: 'light' }
const THEME_LABEL: Record<ThemePreference, string> = { light: 'Light', dark: 'Dark', system: 'System' }
const THEME_ICON = { light: Sun, dark: Moon, system: Monitor } as const

function getInitials(name: string | undefined, email: string | undefined): string {
  const source = name?.trim() || email?.trim() || ''
  if (!source) return '?'
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

const ITEM_CLASS = 'text-hero-panel-foreground hover:bg-hero-panel-foreground/8 focus:bg-hero-panel-foreground/8 focus:text-hero-panel-foreground'

/**
 * Profile ▾ — avatar dropdown. Every item links to a real, already-built
 * destination — Notifications → the real reminder preferences on
 * /goals#reminders, Privacy and Security → the real data-privacy section
 * on /profile (that one section honestly covers both), Export Data → the
 * real export card on /reports#export, Delete Data → the same real
 * data-deletion section on /profile — rather than a placeholder, since
 * all of this functionality already exists. Sign Out reuses the existing
 * useLogout() hook unchanged. Subscription is only listed while payments
 * are available (central feature-availability config) — while paused, it
 * would lead only to a "paused" notice.
 */
function ProfileMenu() {
  const { profile, user } = useAuth()
  const { logout, isLoggingOut } = useLogout()
  const initials = getInitials(profile?.fullName, user?.email)
  const { preference, setPreference } = useTheme()
  const ThemeIcon = THEME_ICON[preference]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex size-8 items-center justify-center rounded-full bg-peach text-xs font-semibold text-peach-foreground outline-none ring-1 ring-hero-panel-foreground/15 transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-hero-panel-accent"
        aria-label="Open profile menu"
      >
        {initials}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="min-w-64 rounded-2xl border border-hero-panel-foreground/15 bg-hero-panel/70 text-hero-panel-foreground shadow-[0_12px_40px_rgba(0,0,0,0.35),0_0_28px_rgba(168,120,255,0.12)] backdrop-blur-xl"
      >
        {(profile?.fullName || user?.email) && (
          <div className="px-2 py-1.5">
            {profile?.fullName && <p className="truncate text-sm font-medium text-hero-panel-foreground">{profile.fullName}</p>}
            {user?.email && <p className="truncate text-caption text-hero-panel-foreground/60">{user.email}</p>}
          </div>
        )}
        <DropdownMenuSeparator className="bg-hero-panel-foreground/12" />
        <DropdownMenuItem asChild className={ITEM_CLASS}>
          <Link to="/profile" className="flex items-center gap-2">
            <User className="size-4 text-peach" aria-hidden="true" />
            Profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={ITEM_CLASS}>
          <Link to="/profile#account-settings" className="flex items-center gap-2">
            <Settings className="size-4 text-peach" aria-hidden="true" />
            Account Settings
          </Link>
        </DropdownMenuItem>
        {isFeatureVisible('payments') && (
          <DropdownMenuItem asChild className={ITEM_CLASS}>
            <Link to="/subscription" className="flex items-center gap-2">
              <Crown className="size-4 text-peach" aria-hidden="true" />
              Subscription
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild className={ITEM_CLASS}>
          <Link to="/goals#reminders" className="flex items-center gap-2">
            <Bell className="size-4 text-peach" aria-hidden="true" />
            Notifications
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={ITEM_CLASS}>
          <Link to="/profile#privacy" className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-peach" aria-hidden="true" />
            Privacy
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={ITEM_CLASS}>
          <Link to="/profile#privacy" className="flex items-center gap-2">
            <Lock className="size-4 text-peach" aria-hidden="true" />
            Security
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={ITEM_CLASS}>
          <Link to="/reports#export" className="flex items-center gap-2">
            <Download className="size-4 text-peach" aria-hidden="true" />
            Export Data
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={ITEM_CLASS}>
          <Link to="/profile#privacy" className="flex items-center gap-2">
            <Trash2 className="size-4 text-destructive" aria-hidden="true" />
            Delete Data
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-hero-panel-foreground/12" />
        {/* Cycles Light → Dark → System; preventDefault keeps the menu open so the change is visible. Full control lives on /profile#appearance. */}
        <DropdownMenuItem
          className={ITEM_CLASS}
          onSelect={(event) => {
            event.preventDefault()
            setPreference(NEXT_THEME[preference])
          }}
          aria-label={`Appearance: ${THEME_LABEL[preference]}. Switch to ${THEME_LABEL[NEXT_THEME[preference]]}`}
        >
          <ThemeIcon className="size-4 text-peach" aria-hidden="true" />
          Appearance
          <span className="ml-auto text-caption text-hero-panel-foreground/60">{THEME_LABEL[preference]}</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-hero-panel-foreground/12" />
        <DropdownMenuItem onClick={logout} disabled={isLoggingOut} className={ITEM_CLASS}>
          <LogOut className="size-4" aria-hidden="true" />
          {isLoggingOut ? 'Signing out…' : 'Sign Out'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default ProfileMenu
