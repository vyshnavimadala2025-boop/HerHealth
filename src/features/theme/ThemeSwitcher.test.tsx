// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import ThemeProvider from './ThemeProvider'
import ThemeSwitcher from './ThemeSwitcher'
import { THEME_STORAGE_KEY } from './theme'

function installStorage() {
  const data: Record<string, string> = {}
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
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  })
  return data
}

describe('ThemeSwitcher', () => {
  let data: Record<string, string>
  beforeEach(() => {
    data = installStorage()
    document.documentElement.classList.remove('dark')
  })
  afterEach(() => cleanup())

  it('starts on Light and leaves the page light by default', () => {
    render(
      <ThemeProvider>
        <ThemeSwitcher />
      </ThemeProvider>,
    )
    expect((screen.getByRole('radio', { name: 'Light' }) as HTMLInputElement).checked).toBe(true)
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('applies and persists Dark when chosen', () => {
    render(
      <ThemeProvider>
        <ThemeSwitcher />
      </ThemeProvider>,
    )
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }))
    expect((screen.getByRole('radio', { name: 'Dark' }) as HTMLInputElement).checked).toBe(true)
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(data[THEME_STORAGE_KEY]).toBe('dark')
  })

  it('System follows the OS (light here)', () => {
    render(
      <ThemeProvider>
        <ThemeSwitcher />
      </ThemeProvider>,
    )
    fireEvent.click(screen.getByRole('radio', { name: 'System' }))
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(data[THEME_STORAGE_KEY]).toBe('system')
  })
})
