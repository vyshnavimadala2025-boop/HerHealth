import type { CSSProperties } from 'react'
import type { HeroImage } from '@/assets/images/hero'

/**
 * Style for elements that paint a hero as a CSS background. Pair with the
 * `hero-bg` class (src/index.css), which serves AVIF via image-set() where
 * supported and falls back to the JPEG. `overlay` is an optional gradient
 * layered above the photo (same role as the old inline `linear-gradient(...), url(...)`).
 */
export function heroBackgroundStyle(image: HeroImage, overlay?: string): CSSProperties {
  return {
    '--hero-img-avif': `url("${image.avif}")`,
    '--hero-img-jpg': `url("${image.jpg}")`,
    ...(overlay ? { '--hero-overlay': overlay } : {}),
  } as CSSProperties
}
