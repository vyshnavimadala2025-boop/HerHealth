// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import InsightProvenance, { type ProvenanceKind } from './InsightProvenance'

afterEach(() => cleanup())

describe('InsightProvenance', () => {
  it.each<[ProvenanceKind, string]>([
    ['rule-based', 'Rule-based'],
    ['education', 'General education · not personalised'],
    ['your-data', 'Your log'],
    ['estimate', 'Estimate'],
  ])('labels %s honestly', (kind, label) => {
    const { container } = render(<InsightProvenance kind={kind} />)
    expect(container.textContent).toBe(label)
  })

  it('never says AI', () => {
    for (const kind of ['rule-based', 'education', 'your-data', 'estimate'] as const) {
      const { container } = render(<InsightProvenance kind={kind} detail="from 3 entries" />)
      expect(container.textContent).not.toMatch(/\bAI\b|artificial|intelligen/i)
      cleanup()
    }
  })
})
