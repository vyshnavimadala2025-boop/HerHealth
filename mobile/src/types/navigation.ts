/**
 * React Navigation param-list types for the Stage 1 navigation skeleton
 * (Section 7). Screens carry no params yet beyond what's structurally
 * necessary — later stages extend these lists as real screens need real
 * params, rather than this file guessing at a shape prematurely.
 *
 * Only two navigators exist: which one is mounted is driven by
 * AuthContext's status (Section 9), not by navigating between them — the
 * officially recommended React Navigation pattern for an auth boundary
 * (see RootNavigator.tsx). This also keeps every screen's navigation prop
 * simply typed against ONE param list, with no cross-navigator
 * composite-prop typing needed for a Stage 1 foundation.
 */

/** Pre-login + authentication screens, one stack (Section 8/9) — unmounted entirely once authenticated. */
export type UnauthenticatedStackParamList = {
  Welcome: undefined
  InteractionIntelligenceIntro: undefined
  SignIn: undefined
  SignUp: undefined
}

/**
 * The authenticated shell's top-level areas (Section 7). Each is a
 * placeholder screen in Stage 1 — full feature screens are Stage 3+.
 * `Journal` nests its own stack (list -> detail/edit) since journal
 * entries carry long-form content that doesn't fit the single-scroll
 * composition used by Home/Wellness.
 */
export type AuthenticatedTabParamList = {
  Home: undefined
  Wellness: undefined
  Journal: undefined
  Insights: undefined
  Reports: undefined
  Profile: undefined
  Settings: undefined
}

/** Journal's own nested stack (Section M3). `entryId` absent = create a new entry. */
export type JournalStackParamList = {
  JournalList: undefined
  JournalEntry: { entryId?: string }
}

/** Wellness's own nested stack (Section M4) — WellnessMain renders the existing Stress & Recovery screen unchanged; CycleTracking is the new destination reachable from it. */
export type WellnessStackParamList = {
  WellnessMain: undefined
  CycleTracking: undefined
}
