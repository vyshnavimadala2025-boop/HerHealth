import { describe, expect, it } from 'vitest'
import {
  DEFAULT_THEME_PREFERENCE,
  THEME_STORAGE_KEY,
  applyResolvedTheme,
  parseThemePreference,
  readThemePreference,
  resolveTheme,
  writeThemePreference,
} from './theme'

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial }
  return {
    data,
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => {
      data[k] = v
    },
  }
}

describe('theme preference', () => {
  it('defaults to system (follows the OS) when nothing valid is stored', () => {
    expect(DEFAULT_THEME_PREFERENCE).toBe('system')
    expect(readThemePreference(memoryStorage())).toBe('system')
    expect(readThemePreference(undefined)).toBe('system')
  })

  it('rejects unknown stored values instead of trusting them', () => {
    expect(parseThemePreference('neon')).toBe('system')
    expect(parseThemePreference(42)).toBe('system')
    expect(parseThemePreference('dark')).toBe('dark')
  })

  it('round-trips a stored preference', () => {
    const storage = memoryStorage()
    writeThemePreference(storage, 'system')
    expect(storage.data[THEME_STORAGE_KEY]).toBe('system')
    expect(readThemePreference(storage)).toBe('system')
  })

  it('survives storage that throws', () => {
    const throwing = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('denied')
      },
    }
    expect(readThemePreference(throwing)).toBe('system')
    expect(() => writeThemePreference(throwing, 'dark')).not.toThrow()
  })

  it('resolves system against the OS setting and passes explicit choices through', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
    expect(resolveTheme('light', true)).toBe('light')
  })

  it('toggles only the dark class on the root element', () => {
    const classes = new Set<string>(['other'])
    const root = {
      classList: {
        toggle: (name: string, force?: boolean) => {
          if (force) classes.add(name)
          else classes.delete(name)
          return Boolean(force)
        },
      },
    } as unknown as HTMLElement
    applyResolvedTheme(root, 'dark')
    expect([...classes].sort()).toEqual(['dark', 'other'])
    applyResolvedTheme(root, 'light')
    expect([...classes]).toEqual(['other'])
  })
})
