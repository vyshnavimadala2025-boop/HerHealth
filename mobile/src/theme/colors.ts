/**
 * SIRILA design tokens — Stage 1 (Section 12).
 *
 * These are NOT guessed or approximated. React Native's StyleSheet has no
 * oklch() support (unlike the web app's src/index.css, which defines
 * every token as an OKLCH CSS custom property), so each hex value below
 * was computed from that file's actual, current OKLCH values using the
 * standard CSS Color Module 4 OKLCH -> sRGB conversion (Björn Ottosson's
 * OKLab reference formulas) — not hand-picked to "look about right." If
 * src/index.css's tokens ever change, these values will drift and should
 * be recomputed the same way, not edited by eye.
 *
 * LIGHT MODE ONLY for Stage 1 — src/index.css also defines a `.dark`
 * variant; porting it is straightforward (same conversion, the dark
 * block's OKLCH values) but deliberately deferred rather than doubling
 * this file's scope before a single mobile screen exists to use it.
 */
export const colors = {
  background: '#FBF5F2',
  foreground: '#211815',
  card: '#FFFDFB',
  primary: '#623265', // deep plum
  primaryForeground: '#FBF7FB',
  secondary: '#FAEDE7',
  secondaryForeground: '#4F2F51',
  muted: '#F9F2EE',
  mutedForeground: '#6F5F5A',
  accent: '#F0DEF1',
  accentForeground: '#472349',
  support: '#C0DDC5', // sage
  supportForeground: '#1C3422',
  lavender: '#DBDCF3', // soft lavender
  lavenderForeground: '#2F2B59',
  blush: '#FAD2D7', // warm blush
  blushForeground: '#5D202D',
  peach: '#F9D6BF', // gentle peach
  peachForeground: '#5F2D15',
  attention: '#F0D7AE',
  attentionForeground: '#553200',
  destructive: '#D73626',
  destructiveForeground: '#FFF8F7',
  border: '#EADFDA',
} as const

export type SirilaColorToken = keyof typeof colors
