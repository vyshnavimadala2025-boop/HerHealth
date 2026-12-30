import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Mesh, ShaderMaterial } from 'three'
import SceneCanvas from './SceneCanvas'
import { useSceneColors } from './useSceneColors'
import type { SceneLifecycle } from '../SceneSlot'

/*
 * S0 Living Orb — the decorative brand scene for the landing hero
 * (redesign M5). Takes NO user data. A slowly breathing, noise-displaced
 * sphere with a fresnel rim in plum → blush → peach.
 */

// Ashima Arts / Stefan Gustavson 3D simplex noise (MIT).
const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`

const VERTEX = /* glsl */ `
uniform float uTime;
varying vec3 vNormal;
varying vec3 vViewPos;
varying float vDisp;
${NOISE}
void main(){
  float d = snoise(position * 1.05 + vec3(uTime * 0.09)) * 0.065
          + snoise(position * 2.6 - vec3(uTime * 0.05)) * 0.012;
  vDisp = d;
  vec3 displaced = position + normal * d;
  vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
  vViewPos = mv.xyz;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}`

const FRAGMENT = /* glsl */ `
uniform vec3 uDeep;
uniform vec3 uBlush;
uniform vec3 uGlow;
varying vec3 vNormal;
varying vec3 vViewPos;
varying float vDisp;
void main(){
  float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(-vViewPos))), 2.0);
  vec3 n = normalize(vNormal);
  float key = dot(n, normalize(vec3(-0.45, 0.6, 0.65))) * 0.5 + 0.5;
  vec3 body = mix(uDeep, uBlush, smoothstep(-0.07, 0.08, vDisp) * 0.75 + key * 0.25);
  body *= mix(0.72, 1.12, key);
  vec3 col = mix(body, uGlow, fresnel * 0.8);
  // Soft specular sheen, like light on silk.
  float sheen = pow(max(dot(n, normalize(vec3(-0.3, 0.5, 0.8))), 0.0), 24.0) * 0.18;
  gl_FragColor = vec4(col + sheen, 0.96);
}`

function Orb() {
  const colors = useSceneColors({
    deep: 'oklch(0.36 0.1 325)',
    blush: 'var(--hero-panel-accent)',
    glow: 'var(--peach)',
  })
  const mesh = useRef<Mesh>(null)
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uDeep: { value: colors.deep }, uBlush: { value: colors.blush }, uGlow: { value: colors.glow } }),
    [colors],
  )

  useFrame((state, delta) => {
    const m = mesh.current
    if (!m) return
    ;(m.material as ShaderMaterial).uniforms.uTime.value = state.clock.elapsedTime
    m.rotation.y += delta * 0.06
    m.rotation.x = Math.sin(state.clock.elapsedTime * 0.15) * 0.12
    const breathe = 1 + Math.sin(state.clock.elapsedTime * (Math.PI / 3)) * 0.015
    m.scale.setScalar(breathe)
  })

  return (
    <mesh ref={mesh}>
      <icosahedronGeometry args={[0.98, 48]} />
      <shaderMaterial vertexShader={VERTEX} fragmentShader={FRAGMENT} uniforms={uniforms} transparent />
    </mesh>
  )
}

function LivingOrbScene({ lifecycle }: { lifecycle: SceneLifecycle }) {
  return (
    <SceneCanvas lifecycle={lifecycle} fov={32} cameraZ={4.6}>
      <Orb />
    </SceneCanvas>
  )
}

export default LivingOrbScene
