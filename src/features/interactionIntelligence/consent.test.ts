// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import {
  isInteractionIntelligenceEnabled,
  resetInteractionIntelligenceConsent,
  setInteractionIntelligenceEnabled,
} from './consent'

beforeEach(() => {
  window.localStorage.clear()
})

describe('isInteractionIntelligenceEnabled / setInteractionIntelligenceEnabled', () => {
  it('defaults to false when nothing has been set', () => {
    expect(isInteractionIntelligenceEnabled()).toBe(false)
  })

  it('reflects a prior true value', () => {
    setInteractionIntelligenceEnabled(true)
    expect(isInteractionIntelligenceEnabled()).toBe(true)
  })

  it('reflects a prior false value', () => {
    setInteractionIntelligenceEnabled(true)
    setInteractionIntelligenceEnabled(false)
    expect(isInteractionIntelligenceEnabled()).toBe(false)
  })
})

describe('resetInteractionIntelligenceConsent — Stage 7A (P1-2)', () => {
  it('removes a previously-enabled consent flag, reading back as disabled', () => {
    setInteractionIntelligenceEnabled(true)
    expect(isInteractionIntelligenceEnabled()).toBe(true)

    resetInteractionIntelligenceConsent()

    expect(isInteractionIntelligenceEnabled()).toBe(false)
  })

  it('removes the underlying storage key entirely, not just sets it to false', () => {
    setInteractionIntelligenceEnabled(true)
    resetInteractionIntelligenceConsent()

    expect(window.localStorage.getItem('sirila-interaction-intelligence-consent')).toBeNull()
  })

  it('is safe to call when no consent value was ever set', () => {
    expect(() => resetInteractionIntelligenceConsent()).not.toThrow()
    expect(isInteractionIntelligenceEnabled()).toBe(false)
  })

  it('does not affect unrelated localStorage keys', () => {
    window.localStorage.setItem('some-unrelated-key', 'keep-me')
    setInteractionIntelligenceEnabled(true)

    resetInteractionIntelligenceConsent()

    expect(window.localStorage.getItem('some-unrelated-key')).toBe('keep-me')
  })
})
