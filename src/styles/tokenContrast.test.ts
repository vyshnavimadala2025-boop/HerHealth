/**
 * Guards WCAG 2.x AA contrast for every text-on-surface token pair, in BOTH
 * themes, by reading src/index.css directly (OKLCH -> linear sRGB via the
 * OKLab reference matrices, then relative luminance). If a token edit drops
 * a pair below 4.5:1 this fails before it ships.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(path.resolve(import.meta.dirname, '../index.css'), 'utf8')

function block(selector: string): Record<string, string> {
  const match = css.match(new RegExp(`${selector}\\s*\\{([\\s\\S]*?)\\n\\}`))
  if (!match) throw new Error(`no ${selector} block`)
  const out: Record<string, string> = {}
  for (const [, name, value] of match[1].matchAll(/--([\w-]+):\s*oklch\(([^)]*)\)/g)) out[name] = value
  return out
}

function luminance(oklch: string): number {
  const [L, C, H] = oklch.split('/')[0].trim().split(/\s+/).map(Number)
  const a = C * Math.cos((H * Math.PI) / 180)
  const b = C * Math.sin((H * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const clamp = (x: number) => Math.min(Math.max(x, 0), 1)
  const r = clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)
  const g = clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)
  const bl = clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
  return 0.2126 * r + 0.7152 * g + 0.0722 * bl
}

function ratio(fg: string, bg: string): number {
  const [hi, lo] = [luminance(fg), luminance(bg)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const light = block(':root')
const dark = { ...light, ...block('\\.dark') }

const TEXT_PAIRS: [string, string][] = [
  ['foreground', 'background'],
  ['foreground', 'card'],
  ['muted-foreground', 'background'],
  ['muted-foreground', 'muted'],
  ['muted-foreground', 'card'],
  ['primary-foreground', 'primary'],
  ['primary', 'background'],
  ['secondary-foreground', 'secondary'],
  ['accent-foreground', 'accent'],
  ['support-foreground', 'support'],
  ['lavender-foreground', 'lavender'],
  ['blush-foreground', 'blush'],
  ['peach-foreground', 'peach'],
  ['attention-foreground', 'attention'],
  ['destructive-foreground', 'destructive'],
  ['destructive', 'background'],
  ['destructive', 'card'],
]

describe.each([
  ['light', light],
  ['dark', dark],
] as const)('%s theme token contrast (WCAG AA 4.5:1)', (_name, tokens) => {
  it.each(TEXT_PAIRS)('%s on %s', (fg, bg) => {
    expect(tokens[fg], `missing --${fg}`).toBeDefined()
    expect(tokens[bg], `missing --${bg}`).toBeDefined()
    expect(ratio(tokens[fg], tokens[bg])).toBeGreaterThanOrEqual(4.5)
  })
})

describe('focus ring is visible (WCAG 1.4.11 non-text 3:1)', () => {
  it.each([
    ['light', light],
    ['dark', dark],
  ] as const)('%s', (_n, tokens) => {
    expect(ratio(tokens.ring, tokens.background)).toBeGreaterThanOrEqual(3)
  })
})
