/**
 * SIRILA "Lotus Woman Profile" emblem — the single source of truth for its
 * geometry, shared by the 2D SVG (SirilaLotusProfile2D) and the 3D
 * extrusion (three/SirilaLotusScene). Both render the EXACT path strings
 * exported here, so 2D, 3D, reduced-motion and light/dark always match.
 *
 * Composition (inspired by the owner-supplied reference, redrawn by hand):
 * a left-facing serene profile whose hair sweeps back and down into a
 * central stem, rising from a symmetrical four-petal open lotus.
 *
 * How the shapes are defined: every element is a hand-placed CENTRELINE
 * (points on a 1024-wide canvas, joined by a Catmull–Rom spline) plus a
 * TAPER profile (stroke width along its length). buildRibbonPath() turns
 * that into a closed, tapered brush-stroke outline — a filled shape that
 * SVG can fill and three.js SVGLoader + ExtrudeGeometry can extrude.
 * Petals on the right are exact mirrors of the left (x' = 2·AXIS − x).
 *
 * Deterministic and dependency-free; the output is pure path data.
 */

export type LotusLayerId = 'outerPetals' | 'innerPetals' | 'hair' | 'profile'

type Pt = readonly [number, number]

interface Taper {
  /** Width at the start of the centreline. */
  start: number
  /** Maximum width. */
  peak: number
  /** Position of the maximum along the stroke, 0–1. */
  peakAt: number
  /** Width at the end. */
  end: number
}

interface RibbonSpec {
  id: string
  layer: LotusLayerId
  points: readonly Pt[]
  taper: Taper
}

/** Vertical symmetry axis of the lotus. */
export const LOTUS_AXIS_X = 534
/** Tight frame around the emblem (x, y, width, height). */
export const LOTUS_VIEWBOX = '28 70 1012 744'
export const LOTUS_ASPECT = 1012 / 744

const mirror = (points: readonly Pt[]): Pt[] => points.map(([x, y]) => [2 * LOTUS_AXIS_X - x, y] as const)

/* ---- Hand-placed centrelines (reference canvas: 1024 × 808) ---------- */

const PROFILE: Pt[] = [
  [487, 148], [474, 174], [465, 206], [455, 234], [432, 254], [404, 264], [386, 272],
  [396, 284], [407, 296], [404, 306], [397, 316], [404, 328], [407, 336], [401, 346],
  [397, 356], [403, 368], [403, 379], [396, 391], [392, 405], [401, 421], [426, 433],
  [462, 441], [495, 457], [515, 487], [525, 527], [528, 577], [530, 628],
]

const HAIR_OUTER: Pt[] = [
  [488, 84], [508, 140], [543, 190], [598, 226], [654, 266], [690, 322], [708, 392],
  [704, 462], [681, 522], [639, 571], [590, 612], [545, 656], [511, 702], [494, 752], [497, 806],
]

const HAIR_INNER: Pt[] = [[505, 190], [514, 236], [544, 282], [584, 332], [607, 392], [605, 446], [582, 496]]

const HAIR_STRAND: Pt[] = [[632, 282], [650, 322], [660, 382], [652, 442], [630, 490], [607, 522]]

const UPPER_PETAL_OUTER: Pt[] = [[168, 370], [181, 440], [205, 505], [250, 560], [320, 615], [400, 660], [446, 680]]
const UPPER_PETAL_INNER: Pt[] = [[168, 370], [238, 394], [298, 430], [344, 464], [380, 490]]
const LOWER_PETAL_TOP: Pt[] = [[48, 638], [130, 612], [220, 600], [300, 614], [380, 647], [446, 680]]
const LOWER_PETAL_BOTTOM: Pt[] = [[48, 638], [100, 690], [170, 739], [260, 767], [350, 778], [436, 775]]

const PETAL_TAPER: Taper = { start: 4, peak: 18, peakAt: 0.16, end: 1 }
const PETAL_TAPER_SHORT: Taper = { start: 4, peak: 15, peakAt: 0.2, end: 1 }

export const LOTUS_RIBBONS: readonly RibbonSpec[] = [
  // Outer (lower, splayed) petals — furthest back.
  { id: 'lower-left-top', layer: 'outerPetals', points: LOWER_PETAL_TOP, taper: PETAL_TAPER },
  { id: 'lower-left-bottom', layer: 'outerPetals', points: LOWER_PETAL_BOTTOM, taper: PETAL_TAPER },
  { id: 'lower-right-top', layer: 'outerPetals', points: mirror(LOWER_PETAL_TOP), taper: PETAL_TAPER },
  { id: 'lower-right-bottom', layer: 'outerPetals', points: mirror(LOWER_PETAL_BOTTOM), taper: PETAL_TAPER },
  // Inner (upper, curved) petals.
  { id: 'upper-left-outer', layer: 'innerPetals', points: UPPER_PETAL_OUTER, taper: PETAL_TAPER },
  { id: 'upper-left-inner', layer: 'innerPetals', points: UPPER_PETAL_INNER, taper: PETAL_TAPER_SHORT },
  { id: 'upper-right-outer', layer: 'innerPetals', points: mirror(UPPER_PETAL_OUTER), taper: PETAL_TAPER },
  { id: 'upper-right-inner', layer: 'innerPetals', points: mirror(UPPER_PETAL_INNER), taper: PETAL_TAPER_SHORT },
  // Hair ribbons sweeping into the stem.
  { id: 'hair-outer', layer: 'hair', points: HAIR_OUTER, taper: { start: 1.5, peak: 30, peakAt: 0.5, end: 15 } },
  { id: 'hair-inner', layer: 'hair', points: HAIR_INNER, taper: { start: 2, peak: 18, peakAt: 0.5, end: 1 } },
  { id: 'hair-strand', layer: 'hair', points: HAIR_STRAND, taper: { start: 1.5, peak: 13, peakAt: 0.45, end: 1 } },
  // Face profile: forehead → nose → lips → chin → neck → stem.
  { id: 'profile', layer: 'profile', points: PROFILE, taper: { start: 1.5, peak: 17, peakAt: 0.82, end: 10 } },
]

/* ---- Ribbon outline builder -------------------------------------------- */

const SAMPLES_PER_SEGMENT = 8

/** Uniform Catmull–Rom spline through `points` (end points duplicated). */
export function sampleCentreline(points: readonly Pt[]): Pt[] {
  const out: Pt[] = []
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] ?? p2
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      const t = s / SAMPLES_PER_SEGMENT
      const t2 = t * t
      const t3 = t2 * t
      const coord = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
      out.push([coord(p0[0], p1[0], p2[0], p3[0]), coord(p0[1], p1[1], p2[1], p3[1])])
    }
  }
  out.push(points[points.length - 1])
  return out
}

const smooth = (x: number) => x * x * (3 - 2 * x)

export function taperWidth(taper: Taper, t: number): number {
  if (t <= taper.peakAt) return taper.start + (taper.peak - taper.start) * smooth(t / taper.peakAt)
  return taper.peak + (taper.end - taper.peak) * smooth((t - taper.peakAt) / (1 - taper.peakAt))
}

const r1 = (n: number) => Math.round(n * 10) / 10

/** Closed outline (left side forward, right side back) of a tapered brush stroke. */
export function buildRibbonPath(points: readonly Pt[], taper: Taper): string {
  const c = sampleCentreline(points)
  const lengths = [0]
  for (let i = 1; i < c.length; i += 1) lengths.push(lengths[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]))
  const total = lengths[lengths.length - 1]

  const left: Pt[] = []
  const right: Pt[] = []
  c.forEach((p, i) => {
    const prev = c[Math.max(0, i - 1)]
    const next = c[Math.min(c.length - 1, i + 1)]
    const dx = next[0] - prev[0]
    const dy = next[1] - prev[1]
    const len = Math.hypot(dx, dy) || 1
    const nx = -dy / len
    const ny = dx / len
    const half = taperWidth(taper, lengths[i] / total) / 2
    left.push([p[0] + nx * half, p[1] + ny * half])
    right.push([p[0] - nx * half, p[1] - ny * half])
  })

  const ring = [...left, ...right.reverse()]
  return `M${ring.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')}Z`
}

/* ---- Public, layered output -------------------------------------------- */

export interface LotusLayer {
  id: LotusLayerId
  /** Back-to-front order; also the 3D Z layer (0 = furthest back). */
  zIndex: number
  /** 3D: offset along Z in SVG units, and extrusion depth. */
  z: number
  depth: number
  paths: { id: string; d: string }[]
}

const LAYER_META: Record<LotusLayerId, Pick<LotusLayer, 'zIndex' | 'z' | 'depth'>> = {
  outerPetals: { zIndex: 0, z: 0, depth: 10 },
  innerPetals: { zIndex: 1, z: 16, depth: 10 },
  hair: { zIndex: 2, z: 30, depth: 12 },
  profile: { zIndex: 3, z: 40, depth: 12 },
}

export const LOTUS_LAYER_ORDER: readonly LotusLayerId[] = ['outerPetals', 'innerPetals', 'hair', 'profile']

/** The canonical layered emblem, computed once. */
export const LOTUS_LAYERS: readonly LotusLayer[] = LOTUS_LAYER_ORDER.map((id) => ({
  id,
  ...LAYER_META[id],
  paths: LOTUS_RIBBONS.filter((r) => r.layer === id).map((r) => ({ id: r.id, d: buildRibbonPath(r.points, r.taper) })),
}))

/** Standalone SVG markup of one path — the exact input fed to three.js SVGLoader. */
export function pathToSvgMarkup(d: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${LOTUS_VIEWBOX}"><path d="${d}"/></svg>`
}
