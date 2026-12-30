import { describe, expect, it } from 'vitest'
import { FeatureUnavailableError, isFeatureUnavailableError, isMissingSchemaError } from '@/lib/supabaseErrors'

describe('isMissingSchemaError', () => {
  it.each(['PGRST202', 'PGRST205', '42P01', '42883'])('recognises %s as a missing table or function', (code) => {
    expect(isMissingSchemaError({ code, message: 'x' })).toBe(true)
  })

  it.each(['42501', 'PGRST301', 'PGRST116', '23505', '', undefined])('does not treat %s as missing schema', (code) => {
    expect(isMissingSchemaError({ code, message: 'x' })).toBe(false)
  })

  it('ignores values that are not error objects', () => {
    expect(isMissingSchemaError(null)).toBe(false)
    expect(isMissingSchemaError('PGRST205')).toBe(false)
    expect(isMissingSchemaError(new Error('Failed to fetch'))).toBe(false)
  })
})

describe('FeatureUnavailableError', () => {
  it('is recognised by isFeatureUnavailableError and nothing else is', () => {
    expect(isFeatureUnavailableError(new FeatureUnavailableError())).toBe(true)
    expect(isFeatureUnavailableError(new Error('Unable to load'))).toBe(false)
    expect(isFeatureUnavailableError({ name: 'FeatureUnavailableError' })).toBe(false)
  })
})
