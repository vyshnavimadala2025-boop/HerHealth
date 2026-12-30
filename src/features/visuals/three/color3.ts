import { Color, SRGBColorSpace } from 'three'
import type { Rgb } from './cssColor'

/**
 * Resolved CSS colours are sRGB; three.js lit materials work in linear
 * space, so tag them as sRGB or every tone renders washed out.
 */
export function toColor([r, g, b]: Rgb): Color {
  return new Color().setRGB(r, g, b, SRGBColorSpace)
}
