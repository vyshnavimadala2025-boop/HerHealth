import { use, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NeutralToneMapping,
  PlaneGeometry,
  PMREMGenerator,
  Shape,
  SphereGeometry,
  Vector2,
  Vector3,
  type Group,
  type Material,
  type Texture,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import SceneCanvas from '@/features/visuals/three/SceneCanvas'
import type { SceneLifecycle } from '@/features/visuals/SceneSlot'
import {
  affirmationCard,
  boxFrontFoilMask,
  creamLabel,
  journalCover,
  knitTextures,
  loadBrandFonts,
  padPackFront,
  softShadow,
} from './careBoxGiftTextures'

/*
 * SIRILA CareBox — 3D opening gift box (CareBox landing hero).
 *
 * Everything is built from three.js primitives at runtime: a rigid blush
 * gift box with an ivory interior, a lifted lid wrapped in deep-rose satin
 * ribbon with a bow, tissue paper, and SIRILA-branded products (pads, a
 * knitted hot-water bag, hand cream, a journal, wrapped chocolates and an
 * affirmation card). The front carries the real SIRILA mark and wordmark as
 * rose-gold foil. No model or image downloads; product colours are fixed
 * (a physical product does not change with the app theme).
 *
 * Motion: on first frame the bow loosens, the lid lifts and tilts back and
 * the products rise into view (~2.6 s), then the whole piece floats gently
 * with a subtle pointer parallax. Reduced motion, small screens, no WebGL
 * and errors never mount this: CareBoxGiftVisual shows a still render.
 */

// ── Dimensions (world units) ────────────────────────────────────────────
const W = 2.4 // box width (x)
const D = 1.7 // box depth (z)
const H = 0.86 // box height (y)
const T = 0.05 // board thickness
const LW = W + 0.08
const LD = D + 0.08
const LH = 0.2 // lid skirt
const RW = 0.2 // ribbon width
const BED = 0.5 // top of the tissue bed inside the box

// ── Palette (sRGB) ──────────────────────────────────────────────────────
const BLUSH = '#e2a6b0'
const IVORY = '#f6eee3'
const SATIN = '#a9475f'
const ROSE_GOLD = '#c99478'
const TISSUE = '#fbf4f0'

// ── Opening timeline (seconds from first frame) ─────────────────────────
const BOW_END = 0.8
const LID_START = 0.35
const LID_DURATION = 1.8
const PRODUCTS_START = 0.9
const PRODUCTS_DURATION = 1.5
const SETTLED = LID_START + LID_DURATION
const PRODUCTS_DROP = 0.44

const CLOSED_LID = { pos: new Vector3(0, H + T, 0), rot: new Vector3(0, 0, 0) }
const OPEN_LID = { pos: new Vector3(0.06, H + 0.98, -1.08), rot: new Vector3(1.0, 0.04, -0.06) }

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2)
const easeOut = (x: number) => 1 - (1 - x) ** 3

let fontsPromise: Promise<void> | undefined
const brandFonts = () => (fontsPromise ??= loadBrandFonts())

/** Deterministic smooth noise for tissue folds. */
function folds(x: number, y: number, seed: number) {
  return (
    Math.sin(x * 7.1 + seed) * 0.5 +
    Math.sin(y * 9.3 + seed * 1.7) * 0.35 +
    Math.sin((x + y) * 13.7 + seed * 2.3) * 0.22 +
    Math.sin((x - y) * 21.1 + seed * 0.7) * 0.12
  )
}

/**
 * A flat satin ribbon swept along a curve. `across` is the direction the
 * ribbon's width should run (projected perpendicular to the path).
 */
function ribbonStrip(points: Vector3[], width: number, across: Vector3, segments = 90): BufferGeometry {
  const curve = new CatmullRomCurve3(points, false, 'centripetal')
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  const side = new Vector3()
  for (let i = 0; i <= segments; i++) {
    const u = i / segments
    const p = curve.getPointAt(u)
    const t = curve.getTangentAt(u)
    side.copy(across).addScaledVector(t, -across.dot(t)).normalize().multiplyScalar(width / 2)
    pos.push(p.x - side.x, p.y - side.y, p.z - side.z, p.x + side.x, p.y + side.y, p.z + side.z)
    uv.push(u, 0, u, 1)
    if (i < segments) {
      const a = i * 2
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** A sheet of tissue paper with soft folds; optionally folded over at `foldAt` (fraction of height). */
function tissueSheet(w: number, h: number, seed: number, fold?: { at: number; angle: number }): BufferGeometry {
  const g = new PlaneGeometry(w, h, 28, 24)
  const p = g.attributes.position
  const v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const amp = 0.035 + 0.025 * Math.abs(Math.sin(v.x * 3 + seed))
    v.z += folds(v.x, v.y, seed) * amp
    if (fold) {
      const pivot = -h / 2 + fold.at * h
      if (v.y > pivot) {
        const r = v.y - pivot
        const a = fold.angle * Math.min(1, r / 0.12)
        const z0 = v.z
        v.y = pivot + Math.cos(a) * r - Math.sin(a) * z0 * 0.2
        v.z = z0 + Math.sin(a) * r
      }
    }
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return g
}

/**
 * A bow tail in lid space: along the lid top to its front edge, then hanging
 * "down" for the open lid (world down expressed in the lid's tilted frame).
 */
function tailPoints(side: 1 | -1): Vector3[] {
  const a = OPEN_LID.rot.x
  const down = new Vector3(0, -Math.cos(a), Math.sin(a))
  const x = side === 1 ? 0.3 : -0.42
  const edge = new Vector3(x, -0.01, LD / 2 + 0.03)
  const len = side === 1 ? [0.22, 0.48, 0.72] : [0.2, 0.4, 0.56]
  return [
    new Vector3(side * 0.03, 0.03, 0.06),
    new Vector3(x * 0.4, 0.02, 0.32),
    new Vector3(x * 0.8, 0.02, 0.64),
    edge,
    ...len.map((d, i) => edge.clone().addScaledVector(down, d).add(new Vector3(side * 0.03 * (i + 1), 0, 0.02 * (i + 1)))),
  ]
}

/** Classic hot-water-bag silhouette (body + neck), puffed by bevels. */
function hotWaterBag(): BufferGeometry {
  const s = new Shape()
  const bw = 0.25
  const top = 0.24
  const bottom = -0.36
  const r = 0.13
  const nw = 0.075
  const nh = 0.12
  s.moveTo(-bw + r, bottom)
  s.lineTo(bw - r, bottom)
  s.quadraticCurveTo(bw, bottom, bw, bottom + r)
  s.lineTo(bw, top - r)
  s.quadraticCurveTo(bw, top, bw - r, top)
  s.lineTo(nw + 0.04, top)
  s.quadraticCurveTo(nw, top, nw, top + 0.04)
  s.lineTo(nw, top + nh)
  s.lineTo(-nw, top + nh)
  s.lineTo(-nw, top + 0.04)
  s.quadraticCurveTo(-nw, top, -nw - 0.04, top)
  s.lineTo(-bw + r, top)
  s.quadraticCurveTo(-bw, top, -bw, top - r)
  s.lineTo(-bw, bottom + r)
  s.quadraticCurveTo(-bw, bottom, -bw + r, bottom)
  const g = new ExtrudeGeometry(s, {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.035,
    bevelSegments: 6,
    curveSegments: 20,
  })
  g.center()
  return g
}

/** Twist end of a wrapped chocolate (a flared foil fan), pointing along +y. */
function wrapperTwist(): BufferGeometry {
  return new LatheGeometry(
    [new Vector2(0.0, 0), new Vector2(0.03, 0.0), new Vector2(0.018, 0.035), new Vector2(0.045, 0.075), new Vector2(0.07, 0.09)],
    14,
  )
}

interface Built {
  geometries: BufferGeometry[]
  materials: Material[]
  textures: Texture[]
}

function useDisposables<T extends Built>(build: () => T): T {
  const built = useMemo(build, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(
    () => () => {
      built.geometries.forEach((g) => g.dispose())
      built.materials.forEach((m) => m.dispose())
      built.textures.forEach((t) => t.dispose())
    },
    [built],
  )
  return built
}

function useStudioEnvironment() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    const pmrem = new PMREMGenerator(gl)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    scene.environmentIntensity = 0.55
    return () => {
      scene.environment = null
      env.dispose()
      pmrem.dispose()
    }
  }, [gl, scene])
}

function useCamera() {
  const camera = useThree((s) => s.camera)
  useLayoutEffect(() => {
    camera.position.set(0, 3.45, 6.95)
    camera.lookAt(0, 1.06, -0.1)
    camera.updateProjectionMatrix()
  }, [camera])
}

/** Neutral tone mapping keeps the blush, rose and gold true (ACES desaturates pastels). */
function useNeutralTone() {
  const gl = useThree((s) => s.gl)
  useLayoutEffect(() => {
    const prev = [gl.toneMapping, gl.toneMappingExposure] as const
    gl.toneMapping = NeutralToneMapping
    gl.toneMappingExposure = 0.92
    return () => {
      gl.toneMapping = prev[0]
      gl.toneMappingExposure = prev[1]
    }
  }, [gl])
}

function GiftBox() {
  useStudioEnvironment()
  useCamera()
  useNeutralTone()

  const b = useDisposables(() => {
    const textures: Texture[] = []
    const tex = <X extends Texture>(t: X) => (textures.push(t), t)
    const knit = knitTextures()
    textures.push(knit.map, knit.bump)

    const blush = new MeshPhysicalMaterial({ color: BLUSH, roughness: 0.62, sheen: 0.5, sheenColor: new Color('#fff0f2'), sheenRoughness: 0.6, clearcoat: 0.08 })
    const ivory = new MeshPhysicalMaterial({ color: IVORY, roughness: 0.8, sheen: 0.3, sheenColor: new Color('#ffffff') })
    const satin = new MeshPhysicalMaterial({
      color: SATIN,
      roughness: 0.34,
      sheen: 1,
      sheenColor: new Color('#ffc9d4'),
      sheenRoughness: 0.35,
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
      side: DoubleSide,
    })
    const foil = new MeshPhysicalMaterial({ color: ROSE_GOLD, metalness: 1, roughness: 0.26, clearcoat: 0.4, clearcoatRoughness: 0.2, envMapIntensity: 1.3 })
    const logoFoil = new MeshPhysicalMaterial({
      color: ROSE_GOLD,
      metalness: 1,
      roughness: 0.3,
      envMapIntensity: 1.4,
      alphaMap: tex(boxFrontFoilMask()),
      transparent: true,
      alphaTest: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
    const tissue = new MeshPhysicalMaterial({ color: TISSUE, roughness: 0.95, sheen: 0.6, sheenColor: new Color('#ffffff'), side: DoubleSide })
    const padMat = new MeshPhysicalMaterial({ color: '#f8ecea', roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.35 })
    const padFront = new MeshPhysicalMaterial({ map: tex(padPackFront()), roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35 })
    const journalMat = new MeshPhysicalMaterial({ color: '#b97585', roughness: 0.75, sheen: 0.4, sheenColor: new Color('#ffd6de') })
    const journalFront = new MeshPhysicalMaterial({ map: tex(journalCover()), roughness: 0.72, sheen: 0.4, sheenColor: new Color('#ffd6de') })
    const pages = new MeshPhysicalMaterial({ color: '#f7f1e6', roughness: 0.9 })
    const knitMat = new MeshPhysicalMaterial({ map: knit.map, bumpMap: knit.bump, bumpScale: 2.2, roughness: 0.9, sheen: 1, sheenColor: new Color('#ffdbe1'), sheenRoughness: 0.8 })
    const creamMat = new MeshPhysicalMaterial({ map: tex(creamLabel()), roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 })
    const cardMat = new MeshPhysicalMaterial({ map: tex(affirmationCard()), roughness: 0.7 })
    const cardEdge = new MeshPhysicalMaterial({ color: '#f3e9dc', roughness: 0.8 })
    const pinkFoil = new MeshPhysicalMaterial({ color: '#e4a3b0', metalness: 0.85, roughness: 0.3, clearcoat: 0.5, envMapIntensity: 1.2, side: DoubleSide })
    const goldFoil = new MeshPhysicalMaterial({ color: '#d4a383', metalness: 1, roughness: 0.28, envMapIntensity: 1.3, side: DoubleSide })
    const elastic = new MeshPhysicalMaterial({ color: '#6e2f40', roughness: 0.6 })
    const blob = new MeshBasicMaterial({ color: '#6a3544', alphaMap: tex(softShadow()), transparent: true, opacity: 0.2, depthWrite: false })

    // Face order for box geometries: +x, -x, +y, -y, +z, -z.
    const wall = (outer: number) => [0, 1, 2, 3, 4, 5].map((f) => (f === outer ? blush : f === (outer ^ 1) ? ivory : blush))
    const rb = (w: number, h: number, d: number, r = 0.012) => new RoundedBoxGeometry(w, h, d, 2, r)

    const geometries: BufferGeometry[] = []
    const g = <X extends BufferGeometry>(x: X) => (geometries.push(x), x)

    const geo = {
      bottom: g(rb(W, T, D)),
      fbWall: g(rb(W, H, T)),
      sideWall: g(rb(T, H, D - 2 * T)),
      lidTop: g(rb(LW, T, LD, 0.02)),
      lidFB: g(rb(LW, LH, T)),
      lidSide: g(rb(T, LH, LD - 2 * T)),
      ribbonTopX: g(rb(LW + 0.014, 0.012, RW, 0.004)),
      ribbonTopZ: g(rb(RW, 0.014, LD + 0.014, 0.004)),
      ribbonLidSide: g(rb(0.012, LH + 0.004, RW, 0.004)),
      ribbonLidFB: g(rb(RW, LH + 0.004, 0.012, 0.004)),
      ribbonBodySide: g(rb(0.012, H, RW, 0.004)),
      knot: g(rb(0.2, 0.13, 0.24, 0.055)),
      loopR: g(
        ribbonStrip(
          [new Vector3(0.02, 0.06, 0), new Vector3(0.16, 0.2, 0.01), new Vector3(0.38, 0.3, 0), new Vector3(0.55, 0.22, -0.01), new Vector3(0.5, 0.06, 0), new Vector3(0.24, 0.03, 0), new Vector3(0.04, 0.05, 0)],
          0.21,
          new Vector3(0, 0, 1),
        ),
      ),
      loopL: g(
        ribbonStrip(
          [new Vector3(-0.02, 0.06, 0), new Vector3(-0.17, 0.19, -0.01), new Vector3(-0.4, 0.28, 0), new Vector3(-0.56, 0.18, 0.01), new Vector3(-0.48, 0.04, 0), new Vector3(-0.23, 0.03, 0), new Vector3(-0.04, 0.05, 0)],
          0.21,
          new Vector3(0, 0, 1),
        ),
      ),
      tailR: g(ribbonStrip(tailPoints(1), 0.17, new Vector3(1, 0, 0))),
      tailL: g(ribbonStrip(tailPoints(-1), 0.17, new Vector3(1, 0, 0))),
      logo: g(new PlaneGeometry(1.5, 0.75)),
      bed: g(tissueSheet(W - 2 * T - 0.02, D - 2 * T - 0.02, 1.3)),
      sheetBack: g(tissueSheet(1.1, 0.8, 2.1)),
      sheetRight: g(tissueSheet(0.9, 0.62, 3.7, { at: 0.62, angle: 2.2 })),
      pad: g(rb(0.64, 0.82, 0.24, 0.06)),
      journal: g(rb(0.56, 0.74, 0.07, 0.015)),
      band: g(rb(0.035, 0.745, 0.075, 0.008)),
      bag: g(hotWaterBag()),
      cap: g(new CylinderGeometry(0.06, 0.068, 0.09, 24)),
      bottle: g(new CylinderGeometry(0.105, 0.105, 0.44, 40, 1, false)),
      bottleCap: g(new CylinderGeometry(0.072, 0.08, 0.13, 32)),
      card: g(rb(0.48, 0.66, 0.012, 0.004)),
      choc: g(new SphereGeometry(0.1, 28, 18)),
      twist: g(wrapperTwist()),
      blob: g(new PlaneGeometry(1, 1)),
    }

    const materials: Material[] = [blush, ivory, satin, foil, logoFoil, tissue, padMat, padFront, journalMat, journalFront, pages, knitMat, creamMat, cardMat, cardEdge, pinkFoil, goldFoil, elastic, blob]
    return {
      geometries,
      materials,
      textures,
      geo,
      mat: { blush, ivory, satin, foil, logoFoil, tissue, padFront, journalFront, knitMat, creamMat, cardMat, pinkFoil, goldFoil, elastic, blob },
      wall,
      padFaces: [padMat, padMat, padMat, padMat, padFront, padMat],
      journalFaces: [pages, journalMat, pages, pages, journalFront, journalMat],
      cardFaces: [cardEdge, cardEdge, cardEdge, cardEdge, cardMat, cardEdge],
    }
  })
  const { geo, mat } = b

  // Pointer parallax (the canvas ignores pointer events, so listen on window).
  const pointer = useRef({ x: 0, y: 0 })
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  const root = useRef<Group>(null)
  const lid = useRef<Group>(null)
  const bow = useRef<Group>(null)
  const tails = useRef<Group>(null)
  const products = useRef<Group>(null)
  const start = useRef<number | null>(null)

  useFrame((state, delta) => {
    if (start.current === null) start.current = state.clock.elapsedTime
    const t = state.clock.elapsedTime - start.current
    const k = 1 - Math.exp(-delta * 2.2)
    const settle = clamp01((t - SETTLED) / 1.2)

    const lidP = easeInOut(clamp01((t - LID_START) / LID_DURATION))
    const bowP = easeOut(clamp01(t / BOW_END))
    const prodP = easeOut(clamp01((t - PRODUCTS_START) / PRODUCTS_DURATION))

    if (root.current) {
      const r = root.current
      const targetY = 0.42 + pointer.current.x * 0.16
      const targetX = pointer.current.y * 0.05
      r.rotation.y += (targetY - r.rotation.y) * k
      r.rotation.x += (targetX - r.rotation.x) * k
      r.position.y = Math.sin(t * 0.85) * 0.022 * settle
    }
    if (lid.current) {
      const l = lid.current
      l.position.lerpVectors(CLOSED_LID.pos, OPEN_LID.pos, lidP)
      // A slight arc: the lid rises a touch before drifting back.
      l.position.z += Math.sin(lidP * Math.PI) * 0.12
      l.position.y += Math.sin(t * 0.85 + 1.3) * 0.035 * settle
      l.rotation.set(
        OPEN_LID.rot.x * lidP,
        OPEN_LID.rot.y * lidP,
        OPEN_LID.rot.z * lidP + Math.sin(t * 0.6) * 0.012 * settle,
      )
    }
    if (bow.current) bow.current.scale.setScalar(0.86 + 0.14 * bowP)
    if (tails.current) tails.current.rotation.x = 0.28 * (1 - bowP) + Math.sin(t * 1.1) * 0.025 * settle
    // Products start fully below the closed lid, then rise into view.
    if (products.current) products.current.position.y = -PRODUCTS_DROP * (1 - prodP)
  })

  const wallFront = b.wall(4)
  const wallBack = b.wall(5)
  const wallRight = b.wall(0)
  const wallLeft = b.wall(1)

  const chocolate = (key: string, position: [number, number, number], rotation: [number, number, number], foil: Material) => (
    <group key={key} position={position} rotation={rotation}>
      <mesh geometry={geo.choc} material={foil} scale={[1.25, 0.72, 0.72]} castShadow receiveShadow />
      <mesh geometry={geo.twist} material={foil} position={[0.12, 0, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow />
      <mesh geometry={geo.twist} material={foil} position={[-0.12, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow />
    </group>
  )

  return (
    <>
      <hemisphereLight args={['#fff6f0', '#e8c6cb', 0.35]} />
      <directionalLight
        position={[-3.2, 6, 4.6]}
        intensity={1.7}
        color="#fff3ea"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
        shadow-radius={5}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-camera-near={1}
        shadow-camera-far={18}
      />
      <directionalLight position={[3.4, 2.6, -4]} intensity={1.2} color="#ffd8de" />
      <directionalLight position={[4, 1.5, 3]} intensity={0.45} color="#ffeef0" />

      <group ref={root} rotation={[0, 0.42, 0]}>
        <mesh geometry={geo.blob} material={mat.blob} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0.05]} scale={[W * 1.25, D * 1.35, 1]} />

        {/* Box body */}
        <mesh geometry={geo.bottom} material={b.wall(3)} position={[0, T / 2, 0]} castShadow receiveShadow />
        <mesh geometry={geo.fbWall} material={wallFront} position={[0, H / 2, D / 2 - T / 2]} castShadow receiveShadow />
        <mesh geometry={geo.fbWall} material={wallBack} position={[0, H / 2, -D / 2 + T / 2]} castShadow receiveShadow />
        <mesh geometry={geo.sideWall} material={wallRight} position={[W / 2 - T / 2, H / 2, 0]} castShadow receiveShadow />
        <mesh geometry={geo.sideWall} material={wallLeft} position={[-W / 2 + T / 2, H / 2, 0]} castShadow receiveShadow />
        <mesh geometry={geo.ribbonBodySide} material={mat.satin} position={[W / 2 + 0.006, H / 2, 0]} castShadow />
        <mesh geometry={geo.ribbonBodySide} material={mat.satin} position={[-W / 2 - 0.006, H / 2, 0]} castShadow />
        <mesh geometry={geo.logo} material={mat.logoFoil} position={[0, 0.41, D / 2 + 0.003]} />

        {/* Tissue */}
        <mesh geometry={geo.bed} material={mat.tissue} rotation={[-Math.PI / 2, 0, 0]} position={[0, BED, 0]} receiveShadow castShadow />

        {/* Products (rise into view as the lid lifts) */}
        <group ref={products}>
          <mesh geometry={geo.sheetBack} material={mat.tissue} position={[-0.25, BED + 0.38, -D / 2 + 0.14]} rotation={[-0.12, 0.08, 0.04]} castShadow receiveShadow />
          <mesh geometry={geo.sheetRight} material={mat.tissue} position={[W / 2 - 0.16, BED + 0.1, 0.3]} rotation={[0, -Math.PI / 2, 0.06]} castShadow receiveShadow />
          <mesh geometry={geo.pad} material={b.padFaces} position={[-0.62, BED + 0.36, -0.42]} rotation={[-0.16, 0.16, 0.04]} castShadow receiveShadow />
          <group position={[0.06, BED + 0.34, -0.64]} rotation={[-0.2, -0.08, -0.05]}>
            <mesh geometry={geo.journal} material={b.journalFaces} castShadow receiveShadow />
            <mesh geometry={geo.band} material={mat.elastic} position={[0.2, 0, 0.002]} />
          </group>
          <group position={[0.74, BED + 0.21, -0.46]} rotation={[-0.06, -0.5, 0.02]}>
            <mesh geometry={geo.bottle} material={mat.creamMat} castShadow receiveShadow />
            <mesh geometry={geo.bottleCap} material={mat.foil} position={[0, 0.285, 0]} castShadow />
          </group>
          <group position={[0.36, BED + 0.33, -0.2]} rotation={[-0.42, 0.2, -0.28]} scale={1.12}>
            <mesh geometry={geo.bag} material={mat.knitMat} castShadow receiveShadow />
            <mesh geometry={geo.cap} material={b.materials[1]} position={[0, 0.425, 0]} castShadow />
          </group>
          {chocolate('c1', [-0.2, BED + 0.11, -0.1], [0.2, 0.5, 0.1], mat.pinkFoil)}
          {chocolate('c2', [-0.42, BED + 0.11, 0.12], [-0.1, -0.4, 0.15], mat.goldFoil)}
          {chocolate('c3', [-0.98, BED + 0.11, -0.02], [0.1, 0.9, -0.1], mat.goldFoil)}
          {chocolate('c4', [0.9, BED + 0.12, 0.02], [0.15, 0.2, 0.2], mat.pinkFoil)}
        </group>

        {/* Outside the box: the affirmation card and two chocolates */}
        <mesh geometry={geo.card} material={b.cardFaces} position={[-1.02, 0.33, D / 2 + 0.2]} rotation={[-0.3, 0.32, 0.02]} castShadow receiveShadow />
        {chocolate('c5', [0.98, 0.065, D / 2 + 0.34], [0, 0.6, 0], mat.goldFoil)}
        {chocolate('c6', [1.24, 0.065, D / 2 + 0.1], [0, -0.3, 0], mat.pinkFoil)}

        {/* Lid with satin ribbon and bow */}
        <group ref={lid} position={CLOSED_LID.pos.toArray()}>
          <mesh geometry={geo.lidTop} material={b.wall(2)} position={[0, -T / 2, 0]} castShadow receiveShadow />
          <mesh geometry={geo.lidFB} material={wallFront} position={[0, -LH / 2, LD / 2 - T / 2]} castShadow />
          <mesh geometry={geo.lidFB} material={wallBack} position={[0, -LH / 2, -LD / 2 + T / 2]} castShadow />
          <mesh geometry={geo.lidSide} material={wallRight} position={[LW / 2 - T / 2, -LH / 2, 0]} castShadow />
          <mesh geometry={geo.lidSide} material={wallLeft} position={[-LW / 2 + T / 2, -LH / 2, 0]} castShadow />
          <mesh geometry={geo.ribbonTopX} material={mat.satin} position={[0, 0.006, 0]} castShadow />
          <mesh geometry={geo.ribbonTopZ} material={mat.satin} position={[0, 0.008, 0]} castShadow />
          <mesh geometry={geo.ribbonLidSide} material={mat.satin} position={[LW / 2 + 0.006, -LH / 2, 0]} />
          <mesh geometry={geo.ribbonLidSide} material={mat.satin} position={[-LW / 2 - 0.006, -LH / 2, 0]} />
          <mesh geometry={geo.ribbonLidFB} material={mat.satin} position={[0, -LH / 2, LD / 2 + 0.006]} />
          <mesh geometry={geo.ribbonLidFB} material={mat.satin} position={[0, -LH / 2, -LD / 2 - 0.006]} />
          <group position={[0, 0.015, 0]}>
            <group ref={bow}>
              <mesh geometry={geo.loopR} material={mat.satin} rotation={[-0.78, 0.1, 0]} scale={1.3} castShadow />
              <mesh geometry={geo.loopL} material={mat.satin} rotation={[-0.62, -0.1, 0]} scale={1.3} castShadow />
              <mesh geometry={geo.knot} material={mat.satin} position={[0, 0.06, 0]} castShadow />
            </group>
            <group ref={tails}>
              <mesh geometry={geo.tailR} material={mat.satin} castShadow />
              <mesh geometry={geo.tailL} material={mat.satin} castShadow />
            </group>
          </group>
        </group>
      </group>
    </>
  )
}

function CareBoxGiftScene({ lifecycle }: { lifecycle: SceneLifecycle }) {
  // Printed artwork needs the brand faces: wait for them here, outside the canvas.
  use(brandFonts())
  return (
    <SceneCanvas lifecycle={lifecycle} fov={30} cameraZ={6.95} shadows="percentage">
      <GiftBox />
    </SceneCanvas>
  )
}

export default CareBoxGiftScene
