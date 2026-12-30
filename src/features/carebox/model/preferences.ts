/**
 * CareBox preferences (docs/product/carebox/03 §3.3, 07 §1). Every field is
 * optional; `null` / empty means "not answered" and is always valid. Nothing
 * here is ever derived from wellness or cycle data.
 */

export type PackageTier = 'mini' | 'comfort' | 'signature'
export type PackageSlug = PackageTier | 'wellness'

export const MENSTRUAL_PRODUCT_TYPES = ['pads', 'liners'] as const
export const PAD_SIZES = ['regular', 'large', 'extra_large'] as const
export const PACK_TYPES = ['day', 'night', 'mixed'] as const
export const CHOCOLATE_OPTIONS = ['milk', 'dark', 'none'] as const
export const FOOD_EXCLUSIONS = ['nuts', 'peanuts', 'dairy', 'gluten', 'soy', 'egg'] as const
export const PERSONAL_CARE_EXCLUSIONS = ['fragrance', 'alcohol_based'] as const

/** Free-text limit, matching the proposed database check (doc 05 §3.7). */
export const PREFERENCE_TEXT_LIMIT = 200
/** Gift message limit (doc 05 §3.9). */
export const GIFT_MESSAGE_LIMIT = 240

export interface CareBoxPreferences {
  /** null = decide later. false selects the Wellness box. */
  wantsMenstrualProducts: boolean | null
  menstrualProductTypes: (typeof MENSTRUAL_PRODUCT_TYPES)[number][]
  padSize: (typeof PAD_SIZES)[number] | null
  packType: (typeof PACK_TYPES)[number] | null
  chocolate: (typeof CHOCOLATE_OPTIONS)[number] | null
  foodExclusions: (typeof FOOD_EXCLUSIONS)[number][]
  foodExclusionsOther: string
  personalCareExclusions: (typeof PERSONAL_CARE_EXCLUSIONS)[number][]
  personalCareOther: string
  preferredTier: PackageTier | null
}

export const EMPTY_PREFERENCES: CareBoxPreferences = Object.freeze({
  wantsMenstrualProducts: null,
  menstrualProductTypes: [],
  padSize: null,
  packType: null,
  chocolate: null,
  foodExclusions: [],
  foodExclusionsOther: '',
  personalCareExclusions: [],
  personalCareOther: '',
  preferredTier: null,
}) as CareBoxPreferences

const clip = (text: string) => text.trim().slice(0, PREFERENCE_TEXT_LIMIT)

/**
 * Cleans preferences before saving: choosing "no menstrual products" clears
 * every menstrual answer (so nothing sensitive lingers), free text is
 * trimmed and length-limited, and duplicates are removed.
 */
export function normalisePreferences(prefs: CareBoxPreferences): CareBoxPreferences {
  const noMenstrual = prefs.wantsMenstrualProducts === false
  return {
    ...prefs,
    menstrualProductTypes: noMenstrual ? [] : [...new Set(prefs.menstrualProductTypes)],
    padSize: noMenstrual || !prefs.menstrualProductTypes.includes('pads') ? null : prefs.padSize,
    packType: noMenstrual || !prefs.menstrualProductTypes.includes('pads') ? null : prefs.packType,
    foodExclusions: [...new Set(prefs.foodExclusions)],
    foodExclusionsOther: clip(prefs.foodExclusionsOther),
    personalCareExclusions: [...new Set(prefs.personalCareExclusions)],
    personalCareOther: clip(prefs.personalCareOther),
  }
}

/**
 * The package a claim would use. A member who prefers no menstrual
 * products always gets the Wellness box at no disadvantage; otherwise the
 * tier their entitlement covers. (Server-side resolution is authoritative.)
 */
export function resolvePackageSlug(prefs: CareBoxPreferences, entitledTier: PackageTier): PackageSlug {
  return prefs.wantsMenstrualProducts === false ? 'wellness' : entitledTier
}

export type PreferenceStep = 'box_type' | 'menstrual' | 'treats' | 'personal_care' | 'package'

/** Steps shown in the stepper; the menstrual step is skipped for a Wellness box. */
export function preferenceSteps(prefs: CareBoxPreferences): PreferenceStep[] {
  const steps: PreferenceStep[] = ['box_type', 'menstrual', 'treats', 'personal_care', 'package']
  return prefs.wantsMenstrualProducts === false ? steps.filter((s) => s !== 'menstrual') : steps
}
