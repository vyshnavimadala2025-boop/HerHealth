import type { TimelinePoint } from '@/features/lifestyleIntelligence/lifestyleCalculations'

/**
 * View model for Mood Tide (redesign M4). Consumes the TimelinePoint[]
 * averages the pages already compute (lifestyleCalculations) — no new
 * aggregation. Days/weeks without check-ins become GAPS: the tide is never
 * interpolated across missing data, so a line never implies a value that
 * wasn't recorded.
 */
export const TIDE_MAX = 5

export interface TidePoint {
  index: number
  /** 0–1 (value / 5), or null when nothing was recorded. */
  value: number | null
}

export interface MoodTideModel {
  labels: string[]
  mood: TidePoint[][]
  energy: TidePoint[][]
  recordedCount: number
  total: number
}

/** Splits a series into runs of consecutive recorded points. */
export function toSegments(values: (number | null)[]): TidePoint[][] {
  const segments: TidePoint[][] = []
  let current: TidePoint[] = []
  values.forEach((raw, index) => {
    if (raw == null) {
      if (current.length) segments.push(current)
      current = []
      return
    }
    current.push({ index, value: Math.min(1, Math.max(0, raw / TIDE_MAX)) })
  })
  if (current.length) segments.push(current)
  return segments
}

export function buildMoodTideModel(points: TimelinePoint[]): MoodTideModel {
  return {
    labels: points.map((p) => p.label),
    mood: toSegments(points.map((p) => p.moodAverage)),
    energy: toSegments(points.map((p) => p.energyAverage)),
    recordedCount: points.filter((p) => p.moodAverage != null || p.energyAverage != null).length,
    total: points.length,
  }
}

/**
 * Smooth SVG path through one segment (Catmull–Rom converted to cubic
 * Béziers, tension 0.5, with control points clamped to the chart box so
 * the curve never overshoots above 5/5 or below 0).
 */
export function segmentPath(segment: { x: number; y: number }[], minY: number, maxY: number): string {
  if (segment.length === 0) return ''
  if (segment.length === 1) return `M${segment[0].x},${segment[0].y}`
  const clampY = (y: number) => Math.min(maxY, Math.max(minY, y))
  let d = `M${segment[0].x},${segment[0].y}`
  for (let i = 0; i < segment.length - 1; i += 1) {
    const p0 = segment[i - 1] ?? segment[i]
    const p1 = segment[i]
    const p2 = segment[i + 1]
    const p3 = segment[i + 2] ?? p2
    const c1x = p1.x + (p2.x - p0.x) / 6
    const c1y = clampY(p1.y + (p2.y - p0.y) / 6)
    const c2x = p2.x - (p3.x - p1.x) / 6
    const c2y = clampY(p2.y - (p3.y - p1.y) / 6)
    d += ` C${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${p2.x},${p2.y}`
  }
  return d
}
