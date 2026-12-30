import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { MeshPhysicalMaterial, PMREMGenerator, type Group } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { LOTUS_LAYERS, LOTUS_VIEWBOX } from '@/components/brand/sirilaLotusProfileGeometry'
import { extrudeLotusPath } from './lotusExtrusion'
import SceneCanvas from './SceneCanvas'
import { useSceneColors } from './useSceneColors'
import { toColor } from './color3'
import type { SceneLifecycle } from '../SceneSlot'

/*
 * S0 SIRILA Lotus Woman Profile — 3D (landing hero). Takes NO user data.
 *
 * Extrudes the EXACT canonical path strings from sirilaLotusProfileGeometry
 * (the ones SirilaLotusProfile2D draws) via SVGLoader → ExtrudeGeometry, so
 * the 3D emblem is the 2D emblem with depth. Each layer sits at its own Z
 * (petals behind, hair, then profile in front). Brushed metallic gold from
 * the --lotus-gold-* tokens, lit by a soft room environment, a key light and
 * a warm rim light from behind. Motion: slow float + gentle pointer parallax.
 * Reduced motion / no WebGL / errors never reach here — SceneSlot shows the 2D.
 */

const [VB_X, VB_Y, VB_W, VB_H] = LOTUS_VIEWBOX.split(' ').map(Number)
/** SVG units → world units: the emblem spans ~3.9 world units wide. */
const SCALE = 3.9 / VB_W

function useRoomEnvironment() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    const pmrem = new PMREMGenerator(gl)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    return () => {
      scene.environment = null
      env.dispose()
      pmrem.dispose()
    }
  }, [gl, scene])
}

function LotusEmblem() {
  useRoomEnvironment()
  const colors = useSceneColors({ gold: 'var(--lotus-gold-2)', rim: 'var(--lotus-gold-3)' })

  const layers = useMemo(
    () => LOTUS_LAYERS.map((layer) => ({ layer, geometries: layer.paths.flatMap((p) => extrudeLotusPath(p.d, layer.depth)) })),
    [],
  )
  const material = useMemo(
    () =>
      new MeshPhysicalMaterial({
        color: toColor(colors.gold),
        metalness: 1,
        roughness: 0.3,
        anisotropy: 0.55, // brushed-metal streaks
        anisotropyRotation: Math.PI / 2,
        clearcoat: 0.35,
        clearcoatRoughness: 0.25,
        envMapIntensity: 1.05,
      }),
    [colors],
  )

  useEffect(
    () => () => {
      for (const { geometries } of layers) for (const g of geometries) g.dispose()
    },
    [layers],
  )
  useEffect(() => () => material.dispose(), [material])

  // Pointer parallax (the canvas itself ignores pointer events, so listen on window).
  const pointer = useRef({ x: 0, y: 0 })
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  const group = useRef<Group>(null)
  useFrame((state, delta) => {
    const g = group.current
    if (!g) return
    const t = state.clock.elapsedTime
    const k = 1 - Math.exp(-delta * 2.5) // frame-rate independent easing
    const targetY = pointer.current.x * 0.22 + Math.sin(t * 0.25) * 0.05
    const targetX = pointer.current.y * 0.12
    g.rotation.y += (targetY - g.rotation.y) * k
    g.rotation.x += (targetX - g.rotation.x) * k
    g.position.y = Math.sin(t * (Math.PI / 3.5)) * 0.045
  })

  return (
    <group ref={group}>
      {/* SVG space is y-down: flip Y and centre the viewBox on the origin. */}
      <group scale={[SCALE, -SCALE, SCALE]} position={[-(VB_X + VB_W / 2) * SCALE, (VB_Y + VB_H / 2) * SCALE, 0]}>
        {layers.map(({ layer, geometries }) => (
          <group key={layer.id} position={[0, 0, layer.z - 20]}>
            {geometries.map((geometry, i) => (
              <mesh key={i} geometry={geometry} material={material} />
            ))}
          </group>
        ))}
      </group>
      <directionalLight position={[-2.5, 3, 4]} intensity={1.4} />
      {/* Warm rim from behind gives the gold its edge glow. */}
      <directionalLight position={[1.5, 1, -4]} intensity={2.2} color={toColor(colors.rim)} />
      <ambientLight intensity={0.25} />
    </group>
  )
}

function SirilaLotusScene({ lifecycle }: { lifecycle: SceneLifecycle }) {
  return (
    <SceneCanvas lifecycle={lifecycle} fov={30} cameraZ={6.2}>
      <LotusEmblem />
    </SceneCanvas>
  )
}

export default SirilaLotusScene
