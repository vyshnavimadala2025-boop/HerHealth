/**
 * Resolves a CSS colour expression (including oklch() and var(--token)
 * references) to linear-ish sRGB components for three.js, by painting one
 * pixel on a 2D canvas. three.Color cannot parse oklch(), and the theme
 * tokens are oklch, so this is how scenes follow the active theme without
 * hard-coding a second palette.
 */
export type Rgb = [number, number, number]

let ctx: CanvasRenderingContext2D | null | undefined

export function resolveCssColor(expression: string, element: Element = document.documentElement): Rgb {
  const probe = document.createElement('span')
  probe.style.color = expression
  probe.style.display = 'none'
  element.appendChild(probe)
  const computed = getComputedStyle(probe).color
  probe.remove()

  if (ctx === undefined) {
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    ctx = canvas.getContext('2d', { willReadFrequently: true })
  }
  if (!ctx) return [0.6, 0.4, 0.6]
  ctx.clearRect(0, 0, 1, 1)
  ctx.fillStyle = '#000'
  ctx.fillStyle = computed
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return [r / 255, g / 255, b / 255]
}
