import { describe, expect, it } from 'vitest'
import { buildMoodTideModel, segmentPath, toSegments } from './moodTideModel'

describe('toSegments', () => {
  it('breaks the line at missing values instead of bridging them', () => {
    expect(toSegments([5, 2.5, null, null, 4])).toEqual([
      [
        { index: 0, value: 1 },
        { index: 1, value: 0.5 },
      ],
      [{ index: 4, value: 0.8 }],
    ])
  })

  it('returns no segments when nothing was recorded', () => {
    expect(toSegments([null, null])).toEqual([])
  })
})

describe('buildMoodTideModel', () => {
  it('counts recorded points honestly', () => {
    const model = buildMoodTideModel([
      { label: 'Mon', moodAverage: 4, energyAverage: null, entryCount: 1 },
      { label: 'Tue', moodAverage: null, energyAverage: null, entryCount: 0 },
      { label: 'Wed', moodAverage: 3, energyAverage: 2, entryCount: 2 },
    ])
    expect(model.recordedCount).toBe(2)
    expect(model.total).toBe(3)
    expect(model.labels).toEqual(['Mon', 'Tue', 'Wed'])
    expect(model.energy).toEqual([[{ index: 2, value: 0.4 }]])
  })
})

describe('segmentPath', () => {
  it('never places control points outside the chart box', () => {
    const d = segmentPath(
      [
        { x: 0, y: 100 },
        { x: 10, y: 0 },
        { x: 20, y: 100 },
      ],
      0,
      100,
    )
    const ys = [...d.matchAll(/[ ,C]?(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[2]))
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...ys)).toBeLessThanOrEqual(100)
  })

  it('renders a single point as a move-to (drawn as a dot by the caller)', () => {
    expect(segmentPath([{ x: 5, y: 5 }], 0, 10)).toBe('M5,5')
  })
})
