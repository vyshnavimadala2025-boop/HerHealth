import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Object3D, type Group, type InstancedMesh } from 'three'
import SceneCanvas from './SceneCanvas'
import { useSceneColors } from './useSceneColors'
import { toColor } from './color3'
import type { SceneLifecycle } from '../SceneSlot'
import type { CycleHaloModel } from '../cycleHaloModel'

/*
 * S1 Cycle Halo — 3D layer (redesign M5). Same CycleHaloModel as the 2D
 * dial, same rules: recorded period = solid arc; estimate = a dotted ring;
 * today = a pearl. No phase arcs. The dial's centre text stays rendered in
 * HTML above this canvas (SceneSlot render-function twin).
 *
 * Geometry is sized to sit exactly under the 2D ring: the SVG ring radius
 * is 41% of the box; at fov 35 / z 5 the visible height is ~3.153 units.
 */
const R = 0.41 * 2 * 5 * Math.tan((35 / 2) * (Math.PI / 180))
const DOTS = 64

/** TorusGeometry arcs start on +x and run counter-clockwise; rotate so they start at 12 o'clock and run clockwise. */
const arcRotation = (arc: number) => Math.PI / 2 - arc

function EstimateDots({ color }: { color: ReturnType<typeof toColor> }) {
  const ref = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    for (let i = 0; i < DOTS; i += 1) {
      const a = (i / DOTS) * Math.PI * 2
      dummy.position.set(Math.cos(a) * R, Math.sin(a) * R, 0.09)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }, [dummy])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, DOTS]}>
      <sphereGeometry args={[0.016, 8, 8]} />
      <meshBasicMaterial color={color} transparent opacity={0.7} />
    </instancedMesh>
  )
}

function Halo({ model }: { model: CycleHaloModel }) {
  const c = useSceneColors({
    track: 'var(--muted)',
    period: 'color-mix(in oklch, var(--blush), var(--blush-foreground) 38%)',
    estimate: 'var(--lavender-foreground)',
    primary: 'var(--primary)',
    key: 'var(--scene-key-light)',
    fill: 'var(--scene-fill)',
  })
  const colors = useMemo(
    () => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, toColor(v)])) as Record<keyof typeof c, ReturnType<typeof toColor>>,
    [c],
  )
  const group = useRef<Group>(null)
  const pearl = useRef<Group>(null)

  const periodArc = model.ring?.periodFraction != null ? model.ring.periodFraction * Math.PI * 2 : null
  const todayArc = model.ring?.todayFraction != null ? model.ring.todayFraction * Math.PI * 2 : null
  const pearlAngle = todayArc != null ? Math.PI / 2 - todayArc : null

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const g = group.current
    if (g) {
      g.rotation.x = -0.38 + Math.sin(t * 0.3) * 0.035
      g.rotation.y = Math.sin(t * 0.21) * 0.07
      const enter = Math.min(1, t / 1.2)
      g.scale.setScalar(0.92 + 0.08 * (1 - (1 - enter) ** 3))
    }
    if (pearl.current) pearl.current.scale.setScalar(1 + Math.sin(t * 1.4) * 0.06)
  })

  return (
    <>
      <ambientLight intensity={0.75} />
      <directionalLight position={[-2.5, 3, 4]} intensity={1.6} color={colors.key} />
      <pointLight position={[2, -2, 3]} intensity={6} color={colors.fill} />
      <group ref={group}>
        <mesh>
          <torusGeometry args={[R, 0.055, 24, 160]} />
          <meshStandardMaterial color={colors.track} roughness={0.7} transparent opacity={0.6} />
        </mesh>
        {model.ring && <EstimateDots color={colors.estimate} />}
        {periodArc != null && periodArc > 0 && (
          <mesh rotation={[0, 0, arcRotation(periodArc)]}>
            <torusGeometry args={[R, 0.085, 32, 120, periodArc]} />
            <meshPhysicalMaterial color={colors.period} roughness={0.32} clearcoat={0.7} clearcoatRoughness={0.25} />
          </mesh>
        )}
        {todayArc != null && todayArc > 0 && (
          <mesh rotation={[0, 0, arcRotation(todayArc)]} position={[0, 0, 0.06]}>
            <torusGeometry args={[R, 0.022, 12, 160, todayArc]} />
            <meshStandardMaterial color={colors.primary} transparent opacity={0.55} roughness={0.5} />
          </mesh>
        )}
        {pearlAngle != null && (
          <group ref={pearl} position={[Math.cos(pearlAngle) * R, Math.sin(pearlAngle) * R, 0.1]}>
            <mesh>
              <sphereGeometry args={[0.2, 24, 24]} />
              <meshBasicMaterial color={colors.primary} transparent opacity={0.14} />
            </mesh>
            <mesh>
              <sphereGeometry args={[0.115, 40, 40]} />
              <meshPhysicalMaterial
                color={colors.primary}
                emissive={colors.primary}
                emissiveIntensity={0.25}
                roughness={0.18}
                clearcoat={1}
                sheen={1}
                sheenColor={colors.fill}
              />
            </mesh>
          </group>
        )}
      </group>
    </>
  )
}

function CycleHaloScene({ lifecycle, model }: { lifecycle: SceneLifecycle; model: CycleHaloModel }) {
  return (
    <SceneCanvas lifecycle={lifecycle} fov={35} cameraZ={5}>
      <Halo model={model} />
    </SceneCanvas>
  )
}

export default CycleHaloScene
