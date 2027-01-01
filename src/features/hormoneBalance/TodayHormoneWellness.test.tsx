// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import TodayHormoneWellness, { buildTodayHormoneWellnessCards } from '@/features/hormoneBalance/TodayHormoneWellness'

const cards = buildTodayHormoneWellnessCards(null, null)
const byKey = (key: string) => cards.find((card) => card.key === key)

describe('buildTodayHormoneWellnessCards', () => {
  it('never says sleep, stress or hydration tracking is unavailable (those trackers exist)', () => {
    for (const key of ['sleep', 'stress', 'hydration']) {
      expect(byKey(key)?.caption).not.toMatch(/isn’t available/)
    }
  })

  it('links sleep, stress and hydration to the trackers where they are logged', () => {
    expect(byKey('sleep')?.link?.to).toBe('/sleep-intelligence')
    expect(byKey('stress')?.link?.to).toBe('/stress-recovery')
    expect(byKey('hydration')?.link?.to).toBe('/nutrition-companion')
  })

  it('keeps movement honest: no released tracker, so no link and no invented value', () => {
    expect(byKey('movement')?.link).toBeUndefined()
    expect(byKey('movement')?.caption).toBe('Movement tracking isn’t available yet')
    expect(byKey('movement')?.tracked).toBe(false)
  })
})

describe('TodayHormoneWellness', () => {
  it('renders the tracker links', () => {
    render(
      <MemoryRouter>
        <TodayHormoneWellness status="ready" cards={cards} />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: 'Open Sleep Tracker' }).getAttribute('href')).toBe('/sleep-intelligence')
    expect(screen.getByRole('link', { name: 'Open Stress & Recovery' }).getAttribute('href')).toBe('/stress-recovery')
    expect(screen.getByRole('link', { name: 'Open Nutrition Companion' }).getAttribute('href')).toBe('/nutrition-companion')
  })
})
