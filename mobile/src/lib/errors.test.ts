import { classifySirilaError } from './errors'

describe('classifySirilaError', () => {
  it('maps a known auth message to its friendly equivalent', () => {
    const result = classifySirilaError({ status: 400, message: 'Invalid login credentials', name: 'AuthApiError' })
    expect(result).toEqual({ category: 'auth', message: 'Incorrect email or password.' })
  })

  it('classifies a 401 auth error as session_expired', () => {
    const result = classifySirilaError({ status: 401, message: 'JWT expired', name: 'AuthApiError' })
    expect(result.category).toBe('session_expired')
  })

  it('classifies a 5xx auth error as backend_unavailable', () => {
    const result = classifySirilaError({ status: 500, message: 'internal error', name: 'AuthApiError' })
    expect(result.category).toBe('backend_unavailable')
  })

  it('falls back to a safe generic message for an unrecognized auth error message', () => {
    const result = classifySirilaError({ status: 400, message: 'some new provider-specific error text', name: 'AuthApiError' })
    expect(result.category).toBe('auth')
    expect(result.message).toBe('Something went wrong. Please try again.')
    expect(result.message).not.toContain('some new provider-specific error text')
  })

  it('classifies a network TypeError as network', () => {
    const result = classifySirilaError(new TypeError('Network request failed'))
    expect(result.category).toBe('network')
  })

  it('classifies an unrecognized error as unknown, with a safe generic message', () => {
    const result = classifySirilaError(new Error('some internal implementation detail: stack trace at line 42'))
    expect(result.category).toBe('unknown')
    expect(result.message).toBe('Something went wrong. Please try again.')
    expect(result.message).not.toContain('implementation detail')
  })

  it('classifies a non-Error thrown value safely', () => {
    expect(classifySirilaError('a raw string').category).toBe('unknown')
    expect(classifySirilaError(null).category).toBe('unknown')
    expect(classifySirilaError(undefined).category).toBe('unknown')
  })

  it('SECURITY: never echoes a raw, non-allowlisted error message into the returned message', () => {
    const secretLookingMessage = 'duplicate key value violates unique constraint "subscriptions_pkey"'
    const result = classifySirilaError(new Error(secretLookingMessage))
    expect(result.message).not.toContain(secretLookingMessage)
    expect(result.message).not.toContain('subscriptions_pkey')
  })
})
