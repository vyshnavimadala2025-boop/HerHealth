/**
 * SIRILA editorial continuous-line woman outlines (redesign M2).
 *
 * Hand-authored vector paths on a 200×240 canvas. Every stroke uses
 * currentColor (so it follows light/dark theme and any text-* class); an
 * `accent` stroke uses --line-accent, which defaults to currentColor.
 * Deliberately abstract and editorial: soft contours, closed or calm eyes,
 * no clinical anatomy, no skin tone, hair or body type implied beyond a
 * single flowing line — so anyone can see themselves in it.
 *
 * Each variant is well under 5 KB (asserted in WomanLineArt.test.tsx).
 */
export type LineArtVariant =
  | 'hero-poise'
  | 'serene-rest'
  | 'botanical-flow'
  | 'maternal-bloom'
  | 'mindful-reflection'
  | 'gentle-empty'

export interface LineArtStroke {
  d: string
  /** Relative stroke weight (1 = base). */
  weight?: number
  /** Drawn in --line-accent instead of currentColor. */
  accent?: boolean
}

export interface LineArtDefinition {
  /** Plain description, used only when a caller opts in to a meaningful (non-decorative) image. */
  description: string
  /** Suggested surfaces (documentation; not enforced). */
  surfaces: string[]
  strokes: LineArtStroke[]
}

export const LINE_ART_VIEWBOX = '0 0 200 240'

/* Shared right-facing profile: crown → brow → nose → lips → chin → neck. */
const PROFILE =
  'M64 78 C62 50 86 30 114 34 C134 37 142 54 139 70 C138 76 141 81 147 89 C143 91 140 92 139 93 ' +
  'C142 96 142 99 139 101 C142 104 140 108 136 109 C136 116 130 120 123 120 C120 127 120 135 122 144'

/* Calm closed eye, matching PROFILE. */
const CLOSED_EYE = 'M121 70 C124 74 130 74 133 70'

export const LINE_ART: Record<LineArtVariant, LineArtDefinition> = {
  'hero-poise': {
    description: 'A continuous-line portrait of a woman in calm profile, eyes closed, hair flowing over her shoulder.',
    surfaces: ['Landing hero', 'Auth / Onboarding'],
    strokes: [
      { d: `${PROFILE} C125 160 148 170 170 178 C184 184 192 198 194 222` },
      { d: 'M64 78 C54 104 66 128 58 154 C51 178 62 200 84 214 C96 222 112 224 124 220' },
      { d: 'M122 144 C108 150 96 162 92 182' , weight: 0.8 },
      { d: CLOSED_EYE, weight: 0.8 },
      { d: 'M150 196 C158 186 170 184 178 188 C170 196 160 200 150 196 Z M150 196 C160 192 168 190 176 189', accent: true, weight: 0.7 },
    ],
  },
  'serene-rest': {
    description: 'A woman resting with eyes closed beneath a crescent moon.',
    surfaces: ['Sleep Tracker', 'Stress & Recovery'],
    strokes: [
      { d: 'M20 196 C46 186 64 170 78 168 C92 166 104 176 118 178 C134 180 150 168 168 170 C182 172 190 182 194 196' },
      { d: 'M78 168 C70 150 76 128 96 122 C116 116 132 128 132 146 C132 160 122 170 108 172', weight: 0.9 },
      { d: 'M94 146 C98 150 104 150 108 146', weight: 0.8 },
      { d: 'M78 168 C60 160 42 168 34 182 C28 194 34 206 50 208 L170 208', weight: 0.8 },
      { d: 'M148 44 A26 26 0 1 0 172 82 A20 20 0 1 1 148 44 Z', accent: true, weight: 0.8 },
      { d: 'M110 70 L110 78 M106 74 L114 74 M128 36 L128 42 M125 39 L131 39', accent: true, weight: 0.6 },
    ],
  },
  'botanical-flow': {
    description: 'A woman in profile whose flowing hair becomes a vine with leaves.',
    surfaces: ['Cycle Tracker', 'Cycle & Mood Patterns', 'PCOS / PCOD Wellness', 'Fertility Journey'],
    strokes: [
      { d: `${PROFILE} C124 158 140 168 158 176` },
      { d: 'M64 78 C50 98 56 122 46 144 C36 166 44 192 64 206 C80 218 86 232 84 240' },
      { d: CLOSED_EYE, weight: 0.8 },
      { d: 'M56 118 C42 112 34 116 30 126 C40 130 50 128 56 118 Z', accent: true, weight: 0.8 },
      { d: 'M48 160 C32 158 24 166 24 176 C36 176 44 170 48 160 Z', accent: true, weight: 0.8 },
      { d: 'M70 208 C84 200 96 202 102 210 C92 218 80 216 70 208 Z', accent: true, weight: 0.8 },
      { d: 'M84 40 C80 28 86 18 96 14 C98 26 92 36 84 40 Z', accent: true, weight: 0.8 },
    ],
  },
  'maternal-bloom': {
    description: 'An abstract contour of an expecting woman cradling her bump, with a small bloom.',
    surfaces: ['Baby Growth / Pregnancy'],
    strokes: [
      { d: 'M96 30 C112 26 124 38 122 54 C121 60 124 63 128 68 C124 70 122 72 121 74 C120 82 114 86 108 86 C106 92 106 98 108 104' },
      { d: 'M96 30 C82 34 76 48 80 62 C84 76 80 92 72 104 C62 120 64 140 72 156 C78 170 76 196 70 230' },
      { d: 'M108 104 C126 112 150 128 154 152 C158 176 140 194 116 196 C104 197 96 204 96 230', weight: 1 },
      { d: 'M110 70 C112 72 116 72 118 70', weight: 0.8 },
      { d: 'M86 36 C76 28 64 36 68 48 C71 56 80 56 84 50', weight: 0.9 },
      { d: 'M84 130 C96 150 112 168 134 176 C140 178 144 174 140 170', weight: 0.8 },
      { d: 'M126 150 C126 144 132 140 136 144 C140 140 146 144 144 150 C142 156 134 160 134 160 C134 160 126 156 126 150 Z', accent: true, weight: 0.7 },
    ],
  },
  'mindful-reflection': {
    description: 'A woman with closed eyes resting her chin on her hand above an open journal.',
    surfaces: ['Dashboard', 'Weekly Wellness Reflection', 'Journal', 'Knowledge Hub'],
    strokes: [
      { d: 'M100 32 C126 32 142 52 142 80 C142 110 124 132 100 132 C76 132 58 110 58 80 C58 52 74 32 100 32' },
      { d: 'M100 32 C88 44 74 48 60 62 M100 32 C112 42 128 46 140 60', weight: 0.8 },
      { d: 'M78 84 C82 88 88 88 92 84 M108 84 C112 88 118 88 122 84', weight: 0.8 },
      { d: 'M92 108 C96 112 104 112 108 108', weight: 0.8 },
      { d: 'M84 130 C82 142 70 150 56 152 M116 130 C118 142 130 150 144 152' },
      { d: 'M112 132 C116 120 128 116 134 124 C138 130 132 140 124 144', weight: 0.8 },
      { d: 'M40 196 C64 184 84 186 100 198 C116 186 136 184 160 196 L160 214 C136 202 116 204 100 216 C84 204 64 202 40 214 Z' },
      { d: 'M100 198 L100 216', weight: 0.7 },
      { d: 'M52 198 C64 194 76 194 88 198 M112 198 C124 194 136 194 148 198', accent: true, weight: 0.6 },
    ],
  },
  'gentle-empty': {
    description: 'A small seated figure watering a single sprout.',
    surfaces: ['Empty states across modules'],
    strokes: [
      { d: 'M78 96 C78 84 86 76 96 76 C106 76 114 84 114 96 C114 108 106 116 96 116 C86 116 78 108 78 96' },
      { d: 'M96 116 C80 124 72 142 74 162 C76 178 90 184 108 184 L136 184' },
      { d: 'M84 140 C100 148 114 146 124 136 L134 130', weight: 0.9 },
      { d: 'M134 130 L150 124 L148 134 Z', weight: 0.8 },
      { d: 'M88 96 C90 99 94 99 96 96', weight: 0.7 },
      { d: 'M156 184 L156 160 M156 168 C148 160 140 162 138 168 C146 172 152 170 156 168 M156 162 C162 154 170 154 174 160 C168 166 160 166 156 162', accent: true, weight: 0.8 },
      { d: 'M152 140 L154 146 M158 138 L158 146 M164 140 L162 146', accent: true, weight: 0.5 },
      { d: 'M40 184 L170 184', weight: 0.6 },
    ],
  },
}

export const LINE_ART_VARIANTS = Object.keys(LINE_ART) as LineArtVariant[]
