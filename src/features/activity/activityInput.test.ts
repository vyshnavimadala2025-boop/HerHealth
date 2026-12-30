import { describe, expect, it } from 'vitest'
import { parseManualActivity } from './activityInput'

describe('parseManualActivity', () => {
  it('keeps blank fields as null', () => {
    expect(parseManualActivity({ steps: '4,200', distanceKm: '', activeMinutes: '' })).toEqual({
      ok: true,
      value: { steps: 4200, distanceM: null, activeMinutes: null },
    })
  })

  it('converts kilometres to metres, accepting a comma decimal', () => {
    expect(parseManualActivity({ steps: '', distanceKm: '3,5', activeMinutes: '20' })).toEqual({
      ok: true,
      value: { steps: null, distanceM: 3500, activeMinutes: 20 },
    })
  })

  it('accepts an explicit 0', () => {
    expect(parseManualActivity({ steps: '0', distanceKm: '', activeMinutes: '' })).toMatchObject({ ok: true, value: { steps: 0 } })
  })

  it.each([
    [{ steps: '', distanceKm: '', activeMinutes: '' }, 'Enter at least one value.'],
    [{ steps: '12.5', distanceKm: '', activeMinutes: '' }, 'Steps must be a whole number up to 200,000.'],
    [{ steps: '300000', distanceKm: '', activeMinutes: '' }, 'Steps must be a whole number up to 200,000.'],
    [{ steps: '', distanceKm: 'far', activeMinutes: '' }, 'Distance must be a number of kilometres up to 500, like 3.5.'],
    [{ steps: '', distanceKm: '', activeMinutes: '1500' }, 'Active minutes must be a whole number up to 1,440.'],
    [{ steps: '-5', distanceKm: '', activeMinutes: '' }, 'Steps must be a whole number up to 200,000.'],
  ])('rejects %o', (input, error) => {
    expect(parseManualActivity(input)).toEqual({ ok: false, error })
  })
})
