import { describe, expect, it } from 'vitest'
import { buildGrowthBloomModel, trimesterOfWeek } from './growthBloomModel'

const progress = (currentWeek: number) => ({
  currentWeek,
  trimester: trimesterOfWeek(currentWeek),
  daysUntilDue: (40 - currentWeek) * 7,
  isPastDue: false,
})

describe('buildGrowthBloomModel', () => {
  it('has exactly one petal per week, 40 in total', () => {
    const model = buildGrowthBloomModel(progress(12))
    expect(model.petals).toHaveLength(40)
    expect(model.petals.map((p) => p.week)).toEqual(Array.from({ length: 40 }, (_, i) => i + 1))
  })

  it('marks past, current and upcoming weeks from the existing currentWeek only', () => {
    const model = buildGrowthBloomModel(progress(12))
    expect(model.petals.filter((p) => p.state === 'past')).toHaveLength(11)
    expect(model.petals.filter((p) => p.state === 'current').map((p) => p.week)).toEqual([12])
    expect(model.petals.filter((p) => p.state === 'upcoming')).toHaveLength(28)
  })

  it('uses the same trimester boundaries as calculatePregnancyProgress', () => {
    expect([1, 13, 14, 27, 28, 40].map(trimesterOfWeek)).toEqual([1, 1, 2, 2, 3, 3])
  })

  it('keeps every petal inside the unit circle', () => {
    const model = buildGrowthBloomModel(progress(40))
    expect(Math.max(...model.petals.map((p) => p.radius))).toBeLessThanOrEqual(1)
  })
})
