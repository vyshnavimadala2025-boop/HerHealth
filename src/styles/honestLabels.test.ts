/**
 * Honest Intelligence guard (redesign M6). SIRILA's insight modules are
 * rule-based; conversational AI is unavailable. This fails if user-facing
 * copy outside the real AI feature folders labels something as AI again
 * (e.g. the former "AI Lifestyle Insights" / "AI Weekly Reflection" titles).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = path.resolve(import.meta.dirname, '..')
// Folders that ARE the (currently unavailable) AI feature or admin tooling about it.
const EXEMPT = ['features/aiIntelligence', 'features/visualInsight', 'pages/ai', 'pages/admin', 'features/subscription']

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name)
    if (statSync(full).isDirectory()) return walk(full)
    return /\.(tsx|ts)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : []
  })
}

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
}

const files = walk(SRC).filter((file) => !EXEMPT.some((dir) => file.includes(`${path.sep}${dir.replace('/', path.sep)}`)))

describe('no AI labels on rule-based surfaces', () => {
  it.each([
    ['an "AI …" card title', /<CardTitle>\s*AI\b/],
    ['"AI-powered" copy', /AI-powered/i],
    ['"AI reflection" copy', /\bAI reflection/i],
    ['an "AI Insights" label', /['"]AI (Health )?Insights['"]/],
  ])('none use %s', (_label, pattern) => {
    const offenders = files.filter((file) => pattern.test(stripComments(readFileSync(file, 'utf8'))))
    expect(offenders.map((f) => path.relative(SRC, f))).toEqual([])
  })
})
