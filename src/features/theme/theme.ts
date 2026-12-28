/**
 * Theme preference (redesign M2).
 *
 * The `.dark` token block in src/index.css has always existed but nothing
 * ever applied it. This module is the single place that decides which theme
 * is active. A device-level display preference only — it holds no health
 * data, so it intentionally survives sign-out (unlike consent/session
 * state, which useLogout clears).
 *
 * Default is 'light' so no existing user's appearance changes until they
 * opt in; 'system' follows prefers-color-scheme.
 */
export type ThemePreference = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'sirila-theme'
export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'light'

const VALID: readonly ThemePreference[] = ['light', 'dark', 'system']

export function parseThemePreference(value: unknown): ThemePreference {
  return typeof value === 'string' && (VALID as readonly string[]).includes(value)
    ? (value as ThemePreference)
    : DEFAULT_THEME_PREFERENCE
}

export function readThemePreference(storage: Pick<Storage, 'getItem'> | undefined): ThemePreference {
  try {
    return parseThemePreference(storage?.getItem(THEME_STORAGE_KEY))
  } catch {
    // Storage can throw (Safari private mode, disabled cookies) — fall back quietly.
    return DEFAULT_THEME_PREFERENCE
  }
}

export function writeThemePreference(storage: Pick<Storage, 'setItem'> | undefined, preference: ThemePreference): void {
  try {
    storage?.setItem(THEME_STORAGE_KEY, preference)
  } catch {
    // Non-fatal: the choice still applies for this session.
  }
}

export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): ResolvedTheme {
  if (preference === 'system') return systemPrefersDark ? 'dark' : 'light'
  return preference
}

export function applyResolvedTheme(root: Pick<HTMLElement, 'classList'>, theme: ResolvedTheme): void {
  root.classList.toggle('dark', theme === 'dark')
}
