import { lazy, Suspense, useState } from 'react'
import { cn } from '@/lib/utils'
import SceneErrorBoundary from '@/features/visuals/SceneErrorBoundary'
import { useSceneMode } from '@/features/visuals/useSceneMode'
import still1120 from './carebox-gift-1120.webp'
import still560 from './carebox-gift-560.webp'
import './careBoxGift.css'

const CareBoxGiftScene = lazy(() => import('./CareBoxGiftScene'))

export const CAREBOX_GIFT_LABEL =
  'Illustration of a SIRILA CareBox: a blush-pink gift box with a deep-rose satin ribbon and bow, its lid lifted to show tissue paper, a pack of pads, a knitted hot-water bag, hand cream, a wellness journal and wrapped chocolates, with an affirmation card beside it. Sample contents; final items may vary.'

/**
 * The CareBox hero visual.
 *
 * - 3D (desktop/tablet with WebGL, motion allowed): the real-time gift box
 *   opens once, then floats with a subtle pointer parallax. A soft glow holds
 *   the space while its chunk loads, so nothing shifts and the opening is
 *   not spoiled by a static frame first.
 * - Everyone else (phones, reduced motion, Save-Data, low-end devices, no
 *   WebGL) and any 3D error: a still render of the same scene (WebP with
 *   transparency), floating gently unless reduced motion is on.
 *
 * The box is a fixed aspect ratio, so swapping layers never moves the layout.
 * The whole visual is one image to assistive tech (role="img" + label).
 */
function CareBoxGiftVisual({ className }: { className?: string }) {
  const mode = useSceneMode()
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const use3d = mode === '3d' && !failed

  return (
    <div role="img" aria-label={CAREBOX_GIFT_LABEL} className={cn('relative aspect-[5/4] w-full', className)}>
      {!use3d && (
        <img
          src={still1120}
          srcSet={`${still560} 560w, ${still1120} 1120w`}
          sizes="(min-width: 1024px) 560px, (min-width: 768px) 45vw, 92vw"
          alt=""
          width={1120}
          height={896}
          decoding="async"
          data-testid="carebox-gift-still"
          className="carebox-gift-float absolute inset-0 size-full object-contain"
        />
      )}
      {use3d && (
        <>
          <div
            aria-hidden="true"
            data-testid="carebox-gift-loading"
            className={cn(
              'absolute inset-[12%] rounded-full transition-opacity duration-700 motion-safe:animate-pulse',
              ready ? 'opacity-0' : 'opacity-100',
            )}
            style={{ background: 'radial-gradient(closest-side, color-mix(in oklch, #e8b8bf, transparent 35%), transparent)' }}
          />
          <div
            aria-hidden="true"
            className={cn('absolute inset-0 transition-opacity duration-700 ease-soft', ready ? 'opacity-100' : 'opacity-0')}
          >
            <SceneErrorBoundary fallback={null} onError={() => setFailed(true)}>
              <Suspense fallback={null}>
                <CareBoxGiftScene lifecycle={{ onReady: () => setReady(true), onLost: () => setFailed(true) }} />
              </Suspense>
            </SceneErrorBoundary>
          </div>
        </>
      )}
    </div>
  )
}

export default CareBoxGiftVisual
