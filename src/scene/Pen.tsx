import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { story } from '../core/story'
import { useStore } from '../core/store'
import * as D from './dims'

const { COVER_W } = D

/**
 * A clear hexagonal ballpoint with a black posted cap — modeled along +X,
 * tip at the origin, so the group can be posed by "tip position + direction".
 * Barrel with softened hexagonal edges, a turned metal tip, the refill inside,
 * a lathed cap with a lip at its mouth and a sprung clip ending in a bead.
 */
const LEN = 1.48

function PenModel() {
  const quality = useStore((s) => s.quality)
  const mats = useMemo(() => {
    const clear =
      quality === 'high'
        ? new THREE.MeshPhysicalMaterial({
            color: '#f4f8fa',
            roughness: 0.06,
            metalness: 0,
            transmission: 1,
            thickness: 0.06,
            ior: 1.49,
            clearcoat: 1,
            clearcoatRoughness: 0.05,
            specularIntensity: 1,
            attenuationColor: new THREE.Color('#dfe9ee'),
            attenuationDistance: 0.6,
          })
        : new THREE.MeshPhysicalMaterial({
            color: '#dfe7ea',
            roughness: 0.08,
            metalness: 0,
            transparent: true,
            opacity: 0.32,
            clearcoat: 1,
            clearcoatRoughness: 0.06,
            depthWrite: false,
          })
    const black = new THREE.MeshPhysicalMaterial({ color: '#0c0c0d', roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 })
    const tube = new THREE.MeshStandardMaterial({ color: '#e9e6df', roughness: 0.4, transparent: true, opacity: 0.55 })
    const ink = new THREE.MeshStandardMaterial({ color: '#101014', roughness: 0.3 })
    const metal = new THREE.MeshStandardMaterial({ color: '#c9c9c4', roughness: 0.22, metalness: 1 })
    return { clear, black, tube, ink, metal }
  }, [quality])

  // geometry built once: everything along +X, tip at the origin
  const geo = useMemo(() => {
    const toX = (g: THREE.BufferGeometry) => g.rotateZ(-Math.PI / 2) // lathe/cylinder axis +Y → +X
    // hexagonal barrel with softened edges (the edges catch the light, the faces stay clear)
    const hex = (R: number, cr: number) => {
      const sh = new THREE.Shape()
      for (let i = 0; i < 6; i++) {
        const a0 = (i / 6) * Math.PI * 2
        const a1 = ((i + 1) / 6) * Math.PI * 2
        const p0 = new THREE.Vector2(Math.cos(a0) * R, Math.sin(a0) * R)
        const p1 = new THREE.Vector2(Math.cos(a1) * R, Math.sin(a1) * R)
        const d = p1.clone().sub(p0).normalize()
        const s0 = p0.clone().addScaledVector(d, cr)
        const s1 = p1.clone().addScaledVector(d, -cr)
        if (i === 0) sh.moveTo(s0.x, s0.y)
        else sh.lineTo(s0.x, s0.y)
        sh.lineTo(s1.x, s1.y)
        const a2 = ((i + 2) / 6) * Math.PI * 2
        const p2 = new THREE.Vector2(Math.cos(a2) * R, Math.sin(a2) * R)
        const e = p1.clone().addScaledVector(p2.clone().sub(p1).normalize(), cr)
        sh.quadraticCurveTo(p1.x, p1.y, e.x, e.y)
      }
      return sh
    }
    const barrel = new THREE.ExtrudeGeometry(hex(0.042, 0.007), { depth: 1.1, bevelEnabled: false, curveSegments: 4 })
    barrel.rotateY(Math.PI / 2).translate(0.17, 0, 0)
    // the clear front cone, hexagonal turning round toward the tip
    const cone = toX(new THREE.CylinderGeometry(0.04, 0.013, 0.12, 6, 1)).translate(0.11, 0, 0)
    // metal tip: a fine cone and the ball
    const tip = toX(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.0035, 0.002),
          new THREE.Vector2(0.006, 0.012),
          new THREE.Vector2(0.011, 0.045),
          new THREE.Vector2(0.0125, 0.055),
        ],
        20,
      ),
    )
    // cap: a slightly tapered tube with a rounded end and a lip at its mouth
    const capPts = [
      [0.0, 0.33],
      [0.022, 0.329],
      [0.038, 0.322],
      [0.047, 0.308],
      [0.05, 0.29],
      [0.05, 0.04],
      [0.0515, 0.026],
      [0.0515, 0.006],
      [0.049, 0.0],
      [0.044, 0.0],
    ].map(([r, y]) => new THREE.Vector2(r, y))
    const cap = toX(new THREE.LatheGeometry(capPts, 32)).translate(LEN - 0.33, 0, 0)
    // the clip, seen from the side: it springs from the end of the cap and runs forward
    const cs = new THREE.Shape()
    const x0 = LEN - 0.075
    cs.moveTo(x0, 0.044)
    cs.quadraticCurveTo(x0 - 0.005, 0.064, x0 - 0.04, 0.064)
    cs.lineTo(LEN - 0.29, 0.06)
    cs.quadraticCurveTo(LEN - 0.31, 0.0595, LEN - 0.31, 0.054)
    cs.lineTo(LEN - 0.3, 0.052)
    cs.lineTo(x0 - 0.04, 0.0555)
    cs.quadraticCurveTo(x0 - 0.018, 0.0555, x0 - 0.016, 0.044)
    cs.closePath()
    const clip = new THREE.ExtrudeGeometry(cs, { depth: 0.026, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.002, bevelSegments: 2, curveSegments: 8 })
    clip.translate(0, 0, -0.013)
    return { barrel, cone, tip, cap, clip }
  }, [])

  const Ring = ({ x, r, w, mat }: { x: number; r: number; w: number; mat: THREE.Material }) => (
    <mesh position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={mat}>
      <cylinderGeometry args={[r, r, w, 28, 1]} />
    </mesh>
  )
  const Rod = ({ r, x0, x1, mat, seg = 10 }: { r: number; x0: number; x1: number; mat: THREE.Material; seg?: number }) => (
    <mesh position={[(x0 + x1) / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={mat}>
      <cylinderGeometry args={[r, r, x1 - x0, seg, 1]} />
    </mesh>
  )
  return (
    <group>
      {/* tip and ball */}
      <mesh geometry={geo.tip} material={mats.metal} />
      <mesh position={[0.0015, 0, 0]} material={mats.metal}>
        <sphereGeometry args={[0.0035, 12, 10]} />
      </mesh>
      {/* clear body: front cone and hexagonal barrel */}
      <mesh geometry={geo.cone} material={mats.clear} />
      <mesh geometry={geo.barrel} material={mats.clear} />
      {/* the refill inside: tube, ink, and the plug that closes the barrel */}
      <Rod r={0.011} x0={0.06} x1={1.255} mat={mats.tube} />
      <Rod r={0.0075} x0={0.08} x1={0.9} mat={mats.ink} seg={8} />
      <Ring x={1.262} r={0.03} w={0.014} mat={mats.black} />
      {/* posted cap and its clip */}
      <mesh geometry={geo.cap} material={mats.black} castShadow />
      <mesh geometry={geo.clip} material={mats.black} castShadow />
    </group>
  )
}

/**
 * The pen only rests: on the closed cover (as in the reference photo), then on the desk
 * beside the open notebook while reading, and back on the cover at the end.
 * Lying on a surface it touches at the barrel front (r = 0.042) and the cap (r = 0.05),
 * so its axis rises very slightly toward the cap.
 */
const SLOPE = 0.0062
const AXIS_H = 0.0412 // axis height above the surface at the tip

export function Pen() {
  const g = useRef<THREE.Group>(null!)
  const tip = useMemo(() => new THREE.Vector3(), [])
  const dir = useMemo(() => new THREE.Vector3(1, 0, 0), [])
  const tTip = useMemo(() => new THREE.Vector3(), [])
  const tDir = useMemo(() => new THREE.Vector3(), [])
  const q = useMemo(() => new THREE.Quaternion(), [])
  const roll = useMemo(() => new THREE.Quaternion(), [])
  const X = useMemo(() => new THREE.Vector3(1, 0, 0), [])

  const cover = useMemo(() => ({ tip: new THREE.Vector3(0.3, 0, 0.8), dir: new THREE.Vector3(0.6, 0, -0.8).normalize() }), [])
  const desk = useMemo(() => ({ tip: new THREE.Vector3(COVER_W + 0.36, AXIS_H, 0.62), dir: new THREE.Vector3(0.2, 0, -0.98).normalize() }), [])

  useFrame(() => {
    const st = story.state
    const phase = useStore.getState().phase
    const o = story.open
    const top = D.CLOSED_TOP + AXIS_H
    // poses
    const coverTip = tmpA.copy(cover.tip).setY(top)
    let k = 0 // 0 = on the cover, 1 = on the desk
    if (phase === 'opening' || phase === 'reading') k = o.pen
    if (phase === 'reading' && st.dedication > 0) k = 1 - THREE.MathUtils.smootherstep(st.dedication, 0.05, 0.75)
    tTip.lerpVectors(coverTip, desk.tip, k)
    tTip.y += Math.sin(k * Math.PI) * 0.32
    tDir.lerpVectors(cover.dir, desk.dir, k).normalize()
    tDir.y = SLOPE + Math.sin(k * Math.PI) * 0.12
    tDir.normalize()
    tip.copy(tTip)
    dir.copy(tDir)
    g.current.position.copy(tip)
    q.setFromUnitVectors(X, dir)
    roll.setFromAxisAngle(X, Math.sin(k * Math.PI) * 0.4)
    g.current.quaternion.copy(q).multiply(roll)
  })

  return (
    <group ref={g}>
      <PenModel />
    </group>
  )
}

const tmpA = new THREE.Vector3()
