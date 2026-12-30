// @vitest-environment jsdom
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import Main, { InsideMainLandmark } from '@/components/shared/Main'

afterEach(cleanup)

describe('Main', () => {
  it('renders a real <main> landmark when nothing above provides one', () => {
    render(<Main id="page" className="p-4">Content</Main>)
    const main = screen.getByRole('main')
    expect(main.id).toBe('page')
    expect(main.className).toBe('p-4')
    expect(main.textContent).toBe('Content')
  })

  it('renders a <div> with the same props inside an app shell', () => {
    const { container } = render(
      <main>
        <InsideMainLandmark>
          <Main id="page" className="p-4" aria-labelledby="t">
            <h1 id="t">Title</h1>
          </Main>
        </InsideMainLandmark>
      </main>,
    )
    expect(container.querySelectorAll('main')).toHaveLength(1)
    const page = container.querySelector('#page')!
    expect(page.tagName).toBe('DIV')
    expect(page.className).toBe('p-4')
    expect(page.getAttribute('aria-labelledby')).toBe('t')
  })

  it('never nests: a Main inside a Main becomes a <div>', () => {
    const { container } = render(
      <Main>
        <Main id="inner">Inner</Main>
      </Main>,
    )
    expect(container.querySelectorAll('main')).toHaveLength(1)
    expect(container.querySelector('#inner')!.tagName).toBe('DIV')
  })

  it('keeps an explicit role (loaders and errors use role="status" / "alert")', () => {
    render(
      <InsideMainLandmark>
        <Main role="status">Loading</Main>
      </InsideMainLandmark>,
    )
    expect(screen.getByRole('status').textContent).toBe('Loading')
  })
})

/**
 * Guard: only the app shells, Main itself and the root error boundary (whose
 * fallback replaces the whole app) may write a raw <main>. Pages and shared
 * layouts use <Main>, so a page never adds a second main landmark.
 */
describe('raw <main> usage', () => {
  const SRC = join(import.meta.dirname, '..', '..')
  const ALLOWED = new Set([
    'components/layout/AppShell.tsx',
    'components/layout/AdminShell.tsx',
    'components/shared/Main.tsx',
    'components/shared/ErrorBoundary.tsx',
  ])

  function walk(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const full = join(dir, name)
      if (statSync(full).isDirectory()) return walk(full)
      return /\.tsx$/.test(name) && !/\.test\.tsx$/.test(name) ? [full] : []
    })
  }

  it('appears only in the shells, Main and the root error boundary', () => {
    const offenders = walk(SRC)
      .map((file) => relative(SRC, file).split('\\').join('/'))
      .filter((rel) => !ALLOWED.has(rel))
      .filter((rel) => /<main[\s>]/.test(readFileSync(join(SRC, rel), 'utf8').replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, '')))
    expect(offenders).toEqual([])
  })
})
