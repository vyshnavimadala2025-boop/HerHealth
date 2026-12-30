import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTheme } from './useTheme'
import type { ThemePreference } from './theme'

const OPTIONS: { value: ThemePreference; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
]

/**
 * Segmented Light / Dark / System control. A native radio group (visually
 * styled as pills) so arrow-key navigation and screen-reader semantics come
 * for free instead of being re-implemented.
 */
function ThemeSwitcher({ className }: { className?: string }) {
  const { preference, setPreference } = useTheme()

  return (
    <fieldset className={cn('inline-flex rounded-full border border-border bg-muted p-1', className)}>
      <legend className="sr-only">Appearance</legend>
      {OPTIONS.map(({ value, label, icon: Icon }) => {
        const checked = preference === value
        return (
          <label
            key={value}
            className={cn(
              'relative flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors duration-200 ease-soft has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/40',
              checked ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <input
              type="radio"
              name="sirila-theme"
              value={value}
              checked={checked}
              onChange={() => setPreference(value)}
              className="sr-only"
            />
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </label>
        )
      })}
    </fieldset>
  )
}

export default ThemeSwitcher
