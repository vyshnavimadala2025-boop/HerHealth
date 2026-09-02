import AsyncStorage from '@react-native-async-storage/async-storage'
import { getConsentState, grantConsent, isCaptureAllowed, revokeConsent } from './consentStore'

beforeEach(async () => {
  await AsyncStorage.clear()
})

describe('getConsentState', () => {
  it('defaults to not_consented when nothing has been set (Section 16: OFF BY DEFAULT)', async () => {
    expect(await getConsentState('interaction_intelligence')).toBe('not_consented')
  })

  it('defaults to not_consented for a corrupted stored value', async () => {
    await AsyncStorage.setItem('sirila:consent:interaction_intelligence', 'garbage')
    expect(await getConsentState('interaction_intelligence')).toBe('not_consented')
  })
})

describe('grantConsent / revokeConsent', () => {
  it('grantConsent moves state to consent_granted', async () => {
    await grantConsent('interaction_intelligence')
    expect(await getConsentState('interaction_intelligence')).toBe('consent_granted')
  })

  it('revokeConsent moves state to consent_revoked', async () => {
    await grantConsent('interaction_intelligence')
    await revokeConsent('interaction_intelligence')
    expect(await getConsentState('interaction_intelligence')).toBe('consent_revoked')
  })
})

describe('isCaptureAllowed — the actual capture boundary check (Section 16)', () => {
  it('false before consent', async () => {
    expect(await isCaptureAllowed('interaction_intelligence')).toBe(false)
  })

  it('true only once granted', async () => {
    expect(await isCaptureAllowed('interaction_intelligence')).toBe(false)
    await grantConsent('interaction_intelligence')
    expect(await isCaptureAllowed('interaction_intelligence')).toBe(true)
  })

  it('false again once revoked', async () => {
    await grantConsent('interaction_intelligence')
    expect(await isCaptureAllowed('interaction_intelligence')).toBe(true)
    await revokeConsent('interaction_intelligence')
    expect(await isCaptureAllowed('interaction_intelligence')).toBe(false)
  })
})
