// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import ThemeProvider from './ThemeProvider'
import ThemeSwitcher from './ThemeSwitcher'
import { THEME_STORAGE_KEY } from './theme'

type Listener = (event: { matches: boolean }) => void

function installEnvironment({ osDark }: { osDark: boolean }) {
  const data: Record<string, string> = {}
  const listeners = new Set<Listener>()
  const os = { dark: osDark }
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => (k in data ? data[k] : null),
      setItem: (k: string, v: string) => {
        data[k] = v
      },
      removeItem: (k: string) => {
        delete data[k]
      },
      clear: () => Object.keys(data).forEach((k) => delete data[k]),
    },
  })
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      get matches() {
        return query === '(prefers-color-scheme: dark)' ? os.dark : false
      },
      media: query,
      addEventListener: (_type: string, fn: Listener) => listeners.add(fn),
      removeEventListener: (_type: string, fn: Listener) => listeners.delete(fn),
    }),
  })
  return {
    data,
    setOsDark(dark: boolean) {
      os.dark = dark
      listeners.forEach((fn) => fn({ matches: dark }))
    },
  }
}

const isDark = () => document.documentElement.classList.contains('dark')
const radio = (name: string) => screen.getByRole('radio', { name }) as HTMLInputElement

function renderSwitcher() {
  return render(
    <ThemeProvider>
      <ThemeSwitcher />
    </ThemeProvider>,
  )
}

beforeEach(() => document.documentElement.classList.remove('dark'))
afterEach(() => cleanup())

describe('ThemeSwitcher — System default', () => {
  it('starts on System and follows a light OS', () => {
    installEnvironment({ osDark: false })
    renderSwitcher()
    expect(radio('System').checked).toBe(true)
    expect(isDark()).toBe(false)
  })

  it('starts on System and follows a dark OS', () => {
    installEnvironment({ osDark: true })
    renderSwitcher()
    expect(radio('System').checked).toBe(true)
    expect(isDark()).toBe(true)
  })

  it('tracks a live OS change while on System', () => {
    const env = installEnvironment({ osDark: false })
    renderSwitcher()
    act(() => env.setOsDark(true))
    expect(isDark()).toBe(true)
    act(() => env.setOsDark(false))
    expect(isDark()).toBe(false)
  })
})

describe('ThemeSwitcher — transitions and persistence', () => {
  it('system → light → dark → system, persisting each choice', () => {
    const env = installEnvironment({ osDark: true })
    renderSwitcher()

    fireEvent.click(radio('Light'))
    expect(isDark()).toBe(false)
    expect(env.data[THEME_STORAGE_KEY]).toBe('light')

    fireEvent.click(radio('Dark'))
    expect(isDark()).toBe(true)
    expect(env.data[THEME_STORAGE_KEY]).toBe('dark')

    fireEvent.click(radio('System'))
    expect(isDark()).toBe(true) // OS is dark
    expect(env.data[THEME_STORAGE_KEY]).toBe('system')
  })

  it('an explicit Light choice ignores a dark OS', () => {
    const env = installEnvironment({ osDark: true })
    renderSwitcher()
    fireEvent.click(radio('Light'))
    act(() => env.setOsDark(true))
    expect(isDark()).toBe(false)
  })

  it('restores the stored choice on the next visit (remount)', () => {
    const env = installEnvironment({ osDark: false })
    env.data[THEME_STORAGE_KEY] = 'dark'
    renderSwitcher()
    expect(radio('Dark').checked).toBe(true)
    expect(isDark()).toBe(true)
  })
})
