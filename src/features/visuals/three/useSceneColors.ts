import { useMemo } from 'react'
import { useTheme } from '@/features/theme/useTheme'
import { resolveCssColor, type Rgb } from './cssColor'

/** Resolves named CSS colour expressions, re-resolving when the theme changes. */
export function useSceneColors<K extends string>(expressions: Record<K, string>): Record<K, Rgb> {
  const { resolvedTheme } = useTheme()
  const key = JSON.stringify(expressions)
  return useMemo(() => {
    // Token values change with the theme, so the theme is a real input here.
    void resolvedTheme
    const out = {} as Record<K, Rgb>
    for (const name of Object.keys(expressions) as K[]) out[name] = resolveCssColor(expressions[name])
    return out
  }, [key, resolvedTheme]) // eslint-disable-line react-hooks/exhaustive-deps
}
