/**
 * A small, deliberately minimal spacing/radius scale — enough for Stage
 * 1's placeholder screens to look intentional rather than default-styled,
 * not a full typography/elevation system. Mirrors src/index.css's
 * `--radius: 0.75rem` (12px at the default 16px root font size) for the
 * one token ported so far. Fonts are not addressed here — the web app's
 * "premium/calm/editorial" identity depends partly on a specific
 * typeface, and bundling a real font file (via expo-font) is real,
 * separate setup deliberately left for a later stage rather than
 * approximated with a system font and called equivalent.
 */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const

export const radius = {
  default: 12,
} as const
