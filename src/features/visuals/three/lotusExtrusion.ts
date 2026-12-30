import { ExtrudeGeometry, type BufferGeometry } from 'three'
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js'
import { pathToSvgMarkup } from '@/components/brand/sirilaLotusProfileGeometry'

/**
 * Parses one canonical lotus path (the exact string SirilaLotusProfile2D
 * draws) with SVGLoader and extrudes it with a soft bevel, in SVG units.
 */
export function extrudeLotusPath(d: string, depth: number): BufferGeometry[] {
  const data = new SVGLoader().parse(pathToSvgMarkup(d))
  return data.paths.flatMap((shapePath) =>
    shapePath.toShapes().map(
      (shape) =>
        new ExtrudeGeometry(shape, {
          depth,
          curveSegments: 4,
          bevelEnabled: true,
          bevelThickness: 2,
          bevelSize: 1.1,
          bevelSegments: 3,
        }),
    ),
  )
}
