import type { ImgHTMLAttributes } from 'react'
import type { HeroImage } from '@/assets/images/hero'

type ResponsiveImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'srcSet'> & {
  image: HeroImage
  /** Passed to the AVIF <source> so the browser can pick 900w vs 1600w. */
  sizes?: string
}

/**
 * <picture> with AVIF (900w / 1600w) and a JPEG fallback. All other <img>
 * props (alt, width/height for CLS, loading, className…) pass straight
 * through, so call sites keep their existing markup.
 */
function ResponsiveImage({ image, sizes = '100vw', ...imgProps }: ResponsiveImageProps) {
  return (
    <picture className="contents">
      <source type="image/avif" srcSet={`${image.avifSmall} 900w, ${image.avif} 1600w`} sizes={sizes} />
      <img src={image.jpg} {...imgProps} />
    </picture>
  )
}

export default ResponsiveImage
