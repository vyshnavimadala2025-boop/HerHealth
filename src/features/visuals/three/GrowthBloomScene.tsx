import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import SceneCanvas from './SceneCanvas'
import { useSceneColors } from './useSceneColors'
import { toColor } from './color3'
import type { SceneLifecycle } from '../SceneSlot'
import type { GrowthBloomModel } from '../growthBloomModel'

/*
 * S4 Growth Bloom — 3D layer (redesign M5). Same model as the SVG bloom:
 * one abstract petal per week (filled = passed, translucent = ahead, the
 * current week glows), cupped slightly so later weeks open outward.
 * Symbolic only — no anatomy, no size claims.
 */
const BOX = 2 * 5 * Math.tan((35 / 2) * (Math.PI / 180)) // visible height at fov 35, z 5
const SPREAD = (78 / 200) * BOX

function Bloom({ model }: { model: GrowthBloomModel }) {
  const raw = useSceneColors({
    t1: 'color-mix(in oklch, var(--blush), var(--blush-foreground) 30%)',
    t2: 'color-mix(in oklch, var(--peach), var(--peach-foreground) 30%)',
    t3: 'color-mix(in oklch, var(--lavender), var(--lavender-foreground) 30%)',
    upcoming: 'var(--muted-foreground)',
    primary: 'var(--primary)',
    key: 'var(--scene-key-light)',
    fill: 'var(--scene-fill)',
  })
  const c = useMemo(
    () => Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, toColor(v)])) as Record<keyof typeof raw, ReturnType<typeof toColor>>,
    [raw],
  )
  const group = useRef<Group>(null)

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const g = group.current
    if (!g) return
    g.rotation.z = t * 0.05
    g.rotation.x = -0.5 + Math.sin(t * 0.25) * 0.04
    const enter = Math.min(1, t / 1.4)
    g.scale.setScalar(0.85 + 0.15 * (1 - (1 - enter) ** 3))
  })

  return (
    <>
      <ambientLight intensity={0.8} />
      <directionalLight position={[-2, 3, 4]} intensity={1.7} color={c.key} />
      <pointLight position={[1.5, -1.5, 2.5]} intensity={5} color={c.fill} />
      <group ref={group}>
        {model.petals.map((petal) => {
          const angle = (petal.angle * Math.PI) / 180
          const r = petal.radius * SPREAD
          const length = (8 + petal.radius * 13) / 200 * BOX
          const tone = petal.trimester === 1 ? c.t1 : petal.trimester === 2 ? c.t2 : c.t3
          const upcoming = petal.state === 'upcoming'
          const current = petal.state === 'current'
          return (
            // Outer group: place + orient the petal radially; inner mesh: lift outer petals (cup).
            <group key={petal.week} position={[Math.cos(angle) * r, Math.sin(angle) * r, (1 - petal.radius) * 0.35]} rotation={[0, 0, angle + Math.PI / 2]}>
              <mesh
                rotation={[-0.35 - petal.radius * 0.5, 0, 0]}
                scale={[(length / 2.1) * (current ? 1.3 : 1), length * (current ? 1.3 : 1), length * 0.28]}
              >
                <sphereGeometry args={[1, 24, 16]} />
                <meshPhysicalMaterial
                  color={upcoming ? c.upcoming : tone}
                  transparent
                  opacity={upcoming ? 0.16 : 0.95}
                  roughness={0.45}
                  sheen={1}
                  sheenColor={c.fill}
                  emissive={current ? c.primary : tone}
                  emissiveIntensity={current ? 0.9 : upcoming ? 0 : 0.06}
                />
              </mesh>
            </group>
          )
        })}
        <mesh position={[0, 0, 0.42]}>
          <sphereGeometry args={[0.07, 24, 24]} />
          <meshPhysicalMaterial color={c.primary} clearcoat={1} roughness={0.2} />
        </mesh>
      </group>
    </>
  )
}

function GrowthBloomScene({ lifecycle, model }: { lifecycle: SceneLifecycle; model: GrowthBloomModel }) {
  return (
    <SceneCanvas lifecycle={lifecycle} fov={35} cameraZ={5}>
      <Bloom model={model} />
    </SceneCanvas>
  )
}

export default GrowthBloomScene
