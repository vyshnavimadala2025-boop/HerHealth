// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import DevSupabaseTargetBanner, { HOSTED_WARNING } from './DevSupabaseTargetBanner'
import { classifySupabaseUrl } from './supabaseTarget'

/**
 * Local development must target the local Supabase stack. The dev-only
 * banner makes an accidental hosted connection obvious on screen and in the
 * console (see scripts/dev-local.sh and `npm run dev:local`).
 */

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const HOSTED = 'https://example-project-ref.supabase.co'

describe('classifySupabaseUrl', () => {
  it.each(['http://127.0.0.1:54321', 'http://localhost:54321', 'http://[::1]:54321'])('treats %s as local', (url) => {
    expect(classifySupabaseUrl(url)).toEqual({ kind: 'local' })
  })

  it('treats *.supabase.co as hosted', () => {
    expect(classifySupabaseUrl(HOSTED)).toEqual({ kind: 'hosted', host: 'example-project-ref.supabase.co' })
  })

  it('treats any other host as remote', () => {
    expect(classifySupabaseUrl('https://db.example.com')).toEqual({ kind: 'remote', host: 'db.example.com' })
  })

  it.each([undefined, '', 'not a url'])('treats %j as invalid', (url) => {
    expect(classifySupabaseUrl(url)).toEqual({ kind: 'invalid' })
  })
})

describe('DevSupabaseTargetBanner', () => {
  it('warns on screen and in the console for a hosted *.supabase.co URL', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(<DevSupabaseTargetBanner url={HOSTED} />)
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toContain(HOSTED_WARNING)
    expect(alert.textContent).toContain('example-project-ref.supabase.co')
    expect(HOSTED_WARNING).toContain('npm run dev:local')
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('hosted Supabase')
  })

  it('renders nothing and logs nothing for the local stack', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { container } = render(<DevSupabaseTargetBanner url="http://127.0.0.1:54321" />)
    expect(container.innerHTML).toBe('')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(warn).not.toHaveBeenCalled()
  })

  it('also warns for other non-local hosts and for a missing URL', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(<DevSupabaseTargetBanner url="https://db.example.com" />)
    expect(screen.getByRole('alert').textContent).toContain('non-local Supabase (db.example.com)')
    cleanup()
    render(<DevSupabaseTargetBanner url={undefined} />)
    expect(screen.getByRole('alert').textContent).toContain('missing or invalid')
  })

  it('logs once, not on every re-render', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { rerender } = render(<DevSupabaseTargetBanner url={HOSTED} />)
    rerender(<DevSupabaseTargetBanner url={HOSTED} />)
    rerender(<DevSupabaseTargetBanner url={HOSTED} />)
    expect(warn).toHaveBeenCalledTimes(1)
  })
})
