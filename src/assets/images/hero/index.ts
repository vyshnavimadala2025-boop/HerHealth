/**
 * Optimised hero imagery (redesign M3).
 *
 * Generated from the original 1.5–2.2 MB PNGs in ../ with macOS `sips`:
 *   <name>.avif      1600px long edge, AVIF quality 55   (~40–100 kB)
 *   <name>-900.avif   900px long edge, AVIF quality 55   (~20–40 kB)
 *   <name>.jpg       1600px long edge, JPEG quality 72  (fallback, ~190–330 kB)
 * Re-generate the same way if an original changes; do not hand-edit.
 */
export interface HeroImage {
  avif: string
  avifSmall: string
  jpg: string
}

import bannerLandscapeAvif from './banner-landscape.avif'
import bannerLandscapeAvif900 from './banner-landscape-900.avif'
import bannerLandscapeJpg from './banner-landscape.jpg'
import aboutHeroAvif from './herhealth-about-hero.avif'
import aboutHeroAvif900 from './herhealth-about-hero-900.avif'
import aboutHeroJpg from './herhealth-about-hero.jpg'
import authWellnessAvif from './herhealth-auth-wellness.avif'
import authWellnessAvif900 from './herhealth-auth-wellness-900.avif'
import authWellnessJpg from './herhealth-auth-wellness.jpg'
import cycleTrackerHeroAvif from './herhealth-cycle-tracker-hero.avif'
import cycleTrackerHeroAvif900 from './herhealth-cycle-tracker-hero-900.avif'
import cycleTrackerHeroJpg from './herhealth-cycle-tracker-hero.jpg'
import dashboardHeroAvif from './herhealth-dashboard-hero.avif'
import dashboardHeroAvif900 from './herhealth-dashboard-hero-900.avif'
import dashboardHeroJpg from './herhealth-dashboard-hero.jpg'
import onboardingWellnessAvif from './herhealth-onboarding-wellness.avif'
import onboardingWellnessAvif900 from './herhealth-onboarding-wellness-900.avif'
import onboardingWellnessJpg from './herhealth-onboarding-wellness.jpg'
import privacyPersonalSpaceAvif from './herhealth-privacy-personal-space.avif'
import privacyPersonalSpaceAvif900 from './herhealth-privacy-personal-space-900.avif'
import privacyPersonalSpaceJpg from './herhealth-privacy-personal-space.jpg'
import howItWorksHeroAvif from './how-it-works-hero.avif'
import howItWorksHeroAvif900 from './how-it-works-hero-900.avif'
import howItWorksHeroJpg from './how-it-works-hero.jpg'
import pcosWellnessHeroAvif from './pcos-pcod-wellness-hero.avif'
import pcosWellnessHeroAvif900 from './pcos-pcod-wellness-hero-900.avif'
import pcosWellnessHeroJpg from './pcos-pcod-wellness-hero.jpg'
import goalsHeroAvif from './wellness-goals-personal-progress-hero.avif'
import goalsHeroAvif900 from './wellness-goals-personal-progress-hero-900.avif'
import goalsHeroJpg from './wellness-goals-personal-progress-hero.jpg'

export const bannerLandscape: HeroImage = { avif: bannerLandscapeAvif, avifSmall: bannerLandscapeAvif900, jpg: bannerLandscapeJpg }
export const aboutHero: HeroImage = { avif: aboutHeroAvif, avifSmall: aboutHeroAvif900, jpg: aboutHeroJpg }
export const authWellness: HeroImage = { avif: authWellnessAvif, avifSmall: authWellnessAvif900, jpg: authWellnessJpg }
export const cycleTrackerHero: HeroImage = { avif: cycleTrackerHeroAvif, avifSmall: cycleTrackerHeroAvif900, jpg: cycleTrackerHeroJpg }
export const dashboardHero: HeroImage = { avif: dashboardHeroAvif, avifSmall: dashboardHeroAvif900, jpg: dashboardHeroJpg }
export const onboardingWellness: HeroImage = { avif: onboardingWellnessAvif, avifSmall: onboardingWellnessAvif900, jpg: onboardingWellnessJpg }
export const privacyPersonalSpace: HeroImage = { avif: privacyPersonalSpaceAvif, avifSmall: privacyPersonalSpaceAvif900, jpg: privacyPersonalSpaceJpg }
export const howItWorksHero: HeroImage = { avif: howItWorksHeroAvif, avifSmall: howItWorksHeroAvif900, jpg: howItWorksHeroJpg }
export const pcosWellnessHero: HeroImage = { avif: pcosWellnessHeroAvif, avifSmall: pcosWellnessHeroAvif900, jpg: pcosWellnessHeroJpg }
export const goalsHero: HeroImage = { avif: goalsHeroAvif, avifSmall: goalsHeroAvif900, jpg: goalsHeroJpg }
