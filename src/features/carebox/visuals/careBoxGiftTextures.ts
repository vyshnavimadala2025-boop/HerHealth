import { CanvasTexture, SRGBColorSpace, RepeatWrapping, NoColorSpace } from 'three'
import { SIRILA_MARK_HEIGHT, SIRILA_MARK_PATHS, SIRILA_MARK_WIDTH } from '@/components/brand/sirilaLogoMark'

/*
 * Printed artwork for the CareBox gift scene, drawn at runtime on canvases:
 * no image downloads, crisp at any DPR, and the SIRILA mark is the real
 * vector logo (sirilaLogoMark.ts), never a redrawn imitation. Fonts are the
 * app's own (Fraunces display, Inter sans), awaited before drawing.
 */

export const DISPLAY_FONT = '"Fraunces", Georgia, serif'
export const SANS_FONT = '"Inter", system-ui, sans-serif'

/** Resolves once the two brand faces are usable on canvas (or after a short timeout). */
export function loadBrandFonts(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve()
  const wanted = [`500 64px ${DISPLAY_FONT}`, `italic 400 64px ${DISPLAY_FONT}`, `500 32px ${SANS_FONT}`, `600 32px ${SANS_FONT}`]
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, 2500))
  return Promise.race([Promise.all(wanted.map((f) => document.fonts.load(f))).then(() => undefined), timeout]).catch(() => undefined)
}

function canvas(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, color = true): CanvasTexture {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  const ctx = el.getContext('2d')!
  draw(ctx)
  const tex = new CanvasTexture(el)
  tex.colorSpace = color ? SRGBColorSpace : NoColorSpace
  tex.anisotropy = 8
  return tex
}

/** The SIRILA mark, scaled to `height` px, with its top-left at (x, y). */
function drawMark(ctx: CanvasRenderingContext2D, x: number, y: number, height: number, fill: string) {
  const s = height / SIRILA_MARK_HEIGHT
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(s, s)
  ctx.fillStyle = fill
  for (const p of SIRILA_MARK_PATHS) ctx.fill(new Path2D(p.d))
  ctx.restore()
}

function markWidth(height: number) {
  return (SIRILA_MARK_WIDTH / SIRILA_MARK_HEIGHT) * height
}

function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number) {
  // Centred, letter-spaced text (canvas letterSpacing is not universal yet).
  const widths = [...text].map((ch) => ctx.measureText(ch).width)
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (text.length - 1)
  let cx = x - total / 2
  ctx.textAlign = 'left'
  ;[...text].forEach((ch, i) => {
    ctx.fillText(ch, cx, y)
    cx += widths[i] + spacing
  })
}

/**
 * Front-of-box foil artwork as an alpha mask (white = foil): the SIRILA mark,
 * the SIRILA wordmark and the tagline. Used as the alphaMap of a metallic
 * rose-gold plane, so the lettering is real foil in the light.
 */
export function boxFrontFoilMask(): CanvasTexture {
  return canvas(
    1600,
    800,
    (ctx) => {
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, 1600, 800)
      ctx.fillStyle = '#fff'
      const markH = 240
      drawMark(ctx, 800 - markWidth(markH) / 2, 18, markH, '#fff')
      ctx.textBaseline = 'alphabetic'
      ctx.font = `500 230px ${DISPLAY_FONT}`
      spaced(ctx, 'SIRILA', 800, 492, 36)
      // Hairline rules either side of the tagline.
      ctx.fillRect(330, 572, 200, 5)
      ctx.fillRect(1070, 572, 200, 5)
      ctx.font = `italic 400 92px ${DISPLAY_FONT}`
      ctx.textAlign = 'center'
      ctx.fillText('A Little Care, Delivered to You.', 800, 700)
    },
    false,
  )
}

/** Sanitary pad pack front (own-brand, no third-party marks). */
export function padPackFront(): CanvasTexture {
  return canvas(640, 820, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 820)
    g.addColorStop(0, '#fbf3f1')
    g.addColorStop(1, '#f3dfe0')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 640, 820)
    // Soft petal wave band.
    ctx.fillStyle = '#e7b9c0'
    ctx.beginPath()
    ctx.moveTo(0, 560)
    ctx.bezierCurveTo(200, 500, 420, 640, 640, 560)
    ctx.lineTo(640, 820)
    ctx.lineTo(0, 820)
    ctx.fill()
    ctx.fillStyle = '#d79aa6'
    ctx.beginPath()
    ctx.moveTo(0, 640)
    ctx.bezierCurveTo(220, 590, 400, 720, 640, 650)
    ctx.lineTo(640, 820)
    ctx.lineTo(0, 820)
    ctx.fill()
    drawMark(ctx, 320 - markWidth(110) / 2, 70, 110, '#a8677a')
    ctx.fillStyle = '#6f3446'
    ctx.textAlign = 'center'
    ctx.font = `500 46px ${DISPLAY_FONT}`
    spaced(ctx, 'SIRILA', 320, 245, 10)
    ctx.font = `500 74px ${DISPLAY_FONT}`
    ctx.textAlign = 'center'
    ctx.fillText('Ultra-soft', 320, 360)
    ctx.fillText('pads', 320, 440)
    ctx.font = `600 30px ${SANS_FONT}`
    ctx.fillStyle = '#8b4d5e'
    spaced(ctx, 'REGULAR · 10 PADS', 320, 505, 4)
    ctx.fillStyle = '#fff'
    ctx.font = `500 30px ${SANS_FONT}`
    ctx.textAlign = 'center'
    ctx.fillText('Breathable · Individually wrapped', 320, 760)
  })
}

/** Wellness journal cover: linen rose with a foil title. */
export function journalCover(): CanvasTexture {
  return canvas(600, 800, (ctx) => {
    ctx.fillStyle = '#b97585'
    ctx.fillRect(0, 0, 600, 800)
    // Linen weave.
    ctx.globalAlpha = 0.07
    ctx.fillStyle = '#fff'
    for (let y = 0; y < 800; y += 4) ctx.fillRect(0, y, 600, 1)
    for (let x = 0; x < 600; x += 5) ctx.fillRect(x, 0, 1, 800)
    ctx.globalAlpha = 1
    ctx.strokeStyle = '#f1d3b8'
    ctx.lineWidth = 3
    ctx.strokeRect(46, 46, 508, 708)
    drawMark(ctx, 300 - markWidth(120) / 2, 170, 120, '#f6dcc4')
    ctx.fillStyle = '#f6dcc4'
    ctx.textAlign = 'center'
    ctx.font = `italic 400 62px ${DISPLAY_FONT}`
    ctx.fillText('my wellness', 300, 420)
    ctx.font = `500 70px ${DISPLAY_FONT}`
    ctx.fillText('journal', 300, 500)
    ctx.font = `600 24px ${SANS_FONT}`
    spaced(ctx, 'SIRILA', 300, 680, 12)
  })
}

/** Hand-cream bottle label (wraps around the cylinder). */
export function creamLabel(): CanvasTexture {
  return canvas(1024, 512, (ctx) => {
    ctx.fillStyle = '#f8f1e8'
    ctx.fillRect(0, 0, 1024, 512)
    // The visible front is the middle of the wrap.
    ctx.fillStyle = '#c9967a'
    ctx.fillRect(0, 60, 1024, 6)
    ctx.fillRect(0, 446, 1024, 6)
    drawMark(ctx, 512 - markWidth(80) / 2, 100, 80, '#b0727f')
    ctx.fillStyle = '#6f3446'
    ctx.textAlign = 'center'
    ctx.font = `500 34px ${DISPLAY_FONT}`
    spaced(ctx, 'SIRILA', 512, 232, 8)
    ctx.font = `italic 400 52px ${DISPLAY_FONT}`
    ctx.fillText('Gentle', 512, 310)
    ctx.font = `500 44px ${DISPLAY_FONT}`
    ctx.fillText('hand cream', 512, 364)
    ctx.font = `500 22px ${SANS_FONT}`
    ctx.fillStyle = '#8b4d5e'
    ctx.fillText('50 ml', 512, 412)
  })
}

/** Affirmation card: ivory, foil border, a short affirmation in the display face. */
export function affirmationCard(): CanvasTexture {
  return canvas(560, 780, (ctx) => {
    ctx.fillStyle = '#fbf6ee'
    ctx.fillRect(0, 0, 560, 780)
    ctx.strokeStyle = '#c9967a'
    ctx.lineWidth = 4
    ctx.strokeRect(30, 30, 500, 720)
    ctx.lineWidth = 1.5
    ctx.strokeRect(44, 44, 472, 692)
    drawMark(ctx, 280 - markWidth(96) / 2, 110, 96, '#c08a7c')
    ctx.fillStyle = '#5e2f3d'
    ctx.textAlign = 'center'
    ctx.font = `italic 400 58px ${DISPLAY_FONT}`
    ctx.fillText('You deserve', 280, 340)
    ctx.fillText('gentle care,', 280, 410)
    ctx.fillText('every day.', 280, 480)
    ctx.fillStyle = '#c9967a'
    ctx.fillRect(230, 540, 100, 3)
    ctx.font = `600 22px ${SANS_FONT}`
    ctx.fillStyle = '#8b4d5e'
    spaced(ctx, 'SIRILA', 280, 640, 10)
  })
}

/** Ribbed knit for the hot-water-bag cover: colour map and matching bump map. */
export function knitTextures(): { map: CanvasTexture; bump: CanvasTexture } {
  const draw = (ctx: CanvasRenderingContext2D, bump: boolean) => {
    ctx.fillStyle = bump ? '#808080' : '#d9a3ac'
    ctx.fillRect(0, 0, 256, 256)
    for (let x = 0; x < 256; x += 16) {
      const g = ctx.createLinearGradient(x, 0, x + 16, 0)
      if (bump) {
        g.addColorStop(0, '#303030')
        g.addColorStop(0.5, '#f0f0f0')
        g.addColorStop(1, '#303030')
      } else {
        g.addColorStop(0, '#c78e98')
        g.addColorStop(0.5, '#e6b7bf')
        g.addColorStop(1, '#c78e98')
      }
      ctx.fillStyle = g
      ctx.fillRect(x, 0, 16, 256)
    }
    // Stitch rows.
    ctx.globalAlpha = bump ? 0.35 : 0.12
    ctx.fillStyle = bump ? '#000' : '#7a3f4c'
    for (let y = 0; y < 256; y += 8) ctx.fillRect(0, y, 256, 2)
    ctx.globalAlpha = 1
  }
  const map = canvas(256, 256, (ctx) => draw(ctx, false))
  const bump = canvas(256, 256, (ctx) => draw(ctx, true), false)
  for (const t of [map, bump]) {
    t.wrapS = t.wrapT = RepeatWrapping
    t.repeat.set(3, 3)
  }
  return { map, bump }
}

/** Soft radial contact shadow (alpha), for under the box and the products outside it. */
export function softShadow(): CanvasTexture {
  return canvas(
    256,
    256,
    (ctx) => {
      const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
      g.addColorStop(0, 'rgba(255,255,255,1)')
      g.addColorStop(0.45, 'rgba(255,255,255,0.55)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 256, 256)
    },
    false,
  )
}
