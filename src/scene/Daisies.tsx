import * as THREE from 'three'
import { useMemo, useRef, useLayoutEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { usePBR } from '../textures/pbr'

/**
 * Ox-eye daisies in a small stoneware vase. Every ray petal is its own instance with its
 * own length, tilt and twist; the yellow disc is built from hundreds of florets in a
 * golden-angle spiral; green bracts cup the head from below; the stem leaves are narrow
 * and toothed, as on real Leucanthemum. Movement is limited to a barely visible sway.
 */

function rng(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** a ray petal, length 1 along +X, slightly cupped, notched at the tip */
function petalGeometry() {
  const g = new THREE.PlaneGeometry(1, 1, 14, 5)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5
    const v = p.getY(i) // −0.5..0.5
    // narrow claw at the base, widest past the middle, rounded tip
    let width = 0.06 + 0.17 * Math.sin(Math.min(1, u * 1.08) * Math.PI * 0.92) * (u < 0.15 ? u / 0.15 : 1)
    if (u > 0.9) width *= Math.sqrt(Math.max(0, 1 - ((u - 0.9) / 0.1) ** 2) * 0.7 + 0.3)
    // three small teeth at the tip
    const notch = u > 0.95 ? (Math.abs(Math.sin(v * Math.PI * 3)) * 0.025) : 0
    const x = u - notch
    const y = v * width
    // cupped across, rising slightly toward the tip, a faint longitudinal ridge
    const z = -Math.abs(v) * width * 0.35 + u * u * 0.05 - Math.cos(v * Math.PI * 6) * 0.003
    p.setXYZ(i, x, y, z)
  }
  g.rotateX(-Math.PI / 2)
  g.computeVertexNormals()
  return g
}

/** a narrow, toothed stem leaf, length 1 along +X, bent downward along its length */
function leafGeometry() {
  const g = new THREE.PlaneGeometry(1, 1, 24, 4)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5
    const v = p.getY(i)
    let width = 0.11 * Math.sin(Math.pow(u, 0.7) * Math.PI) + 0.02
    // serrated margin
    width *= 1 + 0.22 * Math.max(0, Math.sin(u * Math.PI * 14))
    const y = v * width
    const z = -Math.abs(v) * width * 0.6 - u * u * 0.18 // folded at the midrib, arching down
    p.setXYZ(i, u, y, z)
  }
  g.rotateX(-Math.PI / 2)
  g.computeVertexNormals()
  return g
}

function discTexture() {
  const S = 256
  const c = document.createElement('canvas')
  c.width = c.height = S
  const x = c.getContext('2d')!
  const g = x.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2)
  g.addColorStop(0, '#b77412')
  g.addColorStop(0.5, '#d99a1c')
  g.addColorStop(1, '#e5b02a')
  x.fillStyle = g
  x.fillRect(0, 0, S, S)
  // florets: golden-angle spiral, small 5-lobed tubes (lighter rings with a dark centre)
  const N = 520
  for (let i = 0; i < N; i++) {
    const a = i * 2.39996
    const r = Math.sqrt(i / N) * (S * 0.48)
    const cx = S / 2 + Math.cos(a) * r
    const cy = S / 2 + Math.sin(a) * r
    const s = 3.2 + (r / S) * 2.4
    x.fillStyle = `rgba(250,${190 + Math.random() * 30},60,0.75)`
    x.beginPath()
    x.arc(cx, cy, s, 0, Math.PI * 2)
    x.fill()
    x.fillStyle = 'rgba(110,60,5,0.55)'
    x.beginPath()
    x.arc(cx, cy, s * 0.38, 0, Math.PI * 2)
    x.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

interface FlowerDef {
  curve: THREE.CatmullRomCurve3
  tip: THREE.Vector3
  face: THREE.Quaternion
  size: number
  petals: number
  phase: number
  bud: boolean
  base: THREE.Vector3
  leaves: { u: number; yaw: number; pitch: number; len: number }[]
}

const VASE_H = 1.08

export function Daisies({ position }: { position: [number, number, number] }) {
  const sway = useRef<THREE.Group[]>([])
  const ceramic = usePBR('ceramic', [1, 1])

  const { vaseGeo, flowers } = useMemo(() => {
    const r = rng(42)
    // a small bottle vase: round belly, narrow neck, everted lip; with wall thickness
    const outer: [number, number][] = [
      [0.0, 0.0], [0.24, 0.0], [0.29, 0.02], [0.33, 0.08], [0.39, 0.22], [0.42, 0.36], [0.41, 0.5],
      [0.36, 0.63], [0.27, 0.74], [0.18, 0.82], [0.14, 0.9], [0.135, 0.98], [0.15, 1.04], [0.17, 1.07], [0.168, VASE_H],
    ]
    const inner: [number, number][] = [[0.15, VASE_H - 0.005], [0.13, 1.03], [0.115, 0.96], [0.12, 0.88], [0.0, 0.86]]
    const prof = [...outer, ...inner].map(([x, y]) => new THREE.Vector2(x + (r() - 0.5) * 0.002, y))
    const vaseGeo = new THREE.LatheGeometry(prof, 72)

    const fl: FlowerDef[] = []
    const heights = [1.95, 1.62, 1.38, 2.18, 1.25, 1.78, 1.5, 1.05, 2.02]
    for (let i = 0; i < heights.length; i++) {
      const a = (i / heights.length) * Math.PI * 2 + r() * 0.5
      const spread = 0.28 + r() * 0.55
      const height = heights[i]
      const base = new THREE.Vector3(Math.cos(a) * 0.03, 0.9, Math.sin(a) * 0.03)
      const tip = new THREE.Vector3(Math.cos(a) * spread, VASE_H + height, Math.sin(a) * spread)
      const m1 = base.clone().lerp(tip, 0.35)
      m1.x *= 0.45
      m1.z *= 0.45
      const m2 = base.clone().lerp(tip, 0.72)
      m2.x *= 0.82
      m2.z *= 0.82
      m2.y += 0.04
      const curve = new THREE.CatmullRomCurve3([base, m1, m2, tip])
      const tangent = curve.getTangent(1)
      // heads turn partly toward the light (the lamp is to the left, in front)
      const toLight = new THREE.Vector3(-0.5, 0.6, 0.6).normalize()
      const faceDir = tangent.clone().lerp(toLight, 0.45).normalize()
      const face = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), faceDir)
      const bud = i === 4 || i === 7
      const leaves = [0.3, 0.52].map((u, k) => ({ u: u + r() * 0.08, yaw: r() * Math.PI * 2, pitch: 0.5 + r() * 0.4, len: (0.32 + r() * 0.12) * (k ? 0.8 : 1) }))
      fl.push({ curve, tip, face, base, size: bud ? 0.07 : 0.17 + r() * 0.05, petals: bud ? 0 : 24 + Math.floor(r() * 9), phase: r() * 10, bud, leaves })
    }
    return { vaseGeo, flowers: fl }
  }, [])

  const mats = useMemo(() => {
    const vase = new THREE.MeshPhysicalMaterial({
      map: ceramic.map,
      normalMap: ceramic.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughnessMap: ceramic.roughnessMap,
      roughness: 1,
      clearcoat: 0.25,
      clearcoatRoughness: 0.35,
      side: THREE.DoubleSide,
    })
    const stem = new THREE.MeshStandardMaterial({ color: '#56703a', roughness: 0.62 })
    const leaf = new THREE.MeshPhysicalMaterial({ color: '#4c6a31', roughness: 0.55, side: THREE.DoubleSide, sheen: 0.3, sheenColor: new THREE.Color('#9fbf7a') })
    const bract = new THREE.MeshStandardMaterial({ color: '#3f5a2c', roughness: 0.7, side: THREE.DoubleSide })
    const petal = new THREE.MeshPhysicalMaterial({
      color: '#f7f4ec',
      roughness: 0.62,
      side: THREE.DoubleSide,
      sheen: 0.5,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color('#fffaf0'),
    })
    const disc = new THREE.MeshStandardMaterial({ map: discTexture(), roughness: 0.9 })
    const budMat = new THREE.MeshStandardMaterial({ color: '#7a8a4a', roughness: 0.7 })
    return { vase, stem, leaf, bract, petal, disc, budMat }
  }, [ceramic])

  const petalGeo = useMemo(() => petalGeometry(), [])
  const leafGeo = useMemo(() => leafGeometry(), [])
  const bractGeo = useMemo(() => {
    const g = petalGeometry()
    return g
  }, [])
  const discGeo = useMemo(() => {
    // a low dome
    const g = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.42)
    g.scale(1, 0.42, 1)
    // planar projection from above so the floret spiral reads correctly
    const p = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 0.5 + 0.5, p.getZ(i) * 0.5 + 0.5)
    return g
  }, [])

  // instanced petals and bracts per flower
  const petalRefs = useRef<(THREE.InstancedMesh | null)[]>([])
  const bractRefs = useRef<(THREE.InstancedMesh | null)[]>([])
  useLayoutEffect(() => {
    const d = new THREE.Object3D()
    flowers.forEach((f, fi) => {
      const r = rng(900 + fi)
      const pm = petalRefs.current[fi]
      if (pm) {
        for (let k = 0; k < f.petals; k++) {
          const row = k % 2
          const a = (k / f.petals) * Math.PI * 2 + (r() - 0.5) * 0.08
          const len = f.size * (0.92 + r() * 0.22) * (row ? 0.96 : 1)
          const tilt = 0.08 + r() * 0.16 - (r() < 0.15 ? 0.25 : 0) // most spread flat, a few droop
          d.position.set(Math.cos(a) * f.size * 0.2, 0.01 + row * 0.006, -Math.sin(a) * f.size * 0.2)
          d.rotation.set(0, 0, 0)
          d.rotateY(a)
          d.rotateZ(tilt)
          d.rotateX((r() - 0.5) * 0.35) // twist
          d.scale.set(len, 1, len * 1.25)
          d.updateMatrix()
          pm.setMatrixAt(k, d.matrix)
        }
        pm.instanceMatrix.needsUpdate = true
        pm.computeBoundingSphere()
      }
      const bm = bractRefs.current[fi]
      if (bm) {
        const n = 14
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2 + r() * 0.2
          const s = f.bud ? f.size * 1.1 : f.size * 0.32
          d.position.set(0, -0.012, 0)
          d.rotation.set(0, 0, 0)
          d.rotateY(a)
          d.rotateZ(f.bud ? 1.15 : -0.55)
          d.scale.set(s, 1, s * 0.9)
          d.updateMatrix()
          bm.setMatrixAt(k, d.matrix)
        }
        bm.instanceMatrix.needsUpdate = true
        bm.computeBoundingSphere()
      }
    })
  }, [flowers])

  useFrame((s) => {
    const t = s.clock.elapsedTime
    sway.current.forEach((g, i) => {
      if (!g) return
      const f = flowers[i]
      g.rotation.z = Math.sin(t * 0.45 + f.phase) * 0.006 + Math.sin(t * 1.3 + f.phase * 2) * 0.002
      g.rotation.x = Math.cos(t * 0.38 + f.phase) * 0.005
    })
  })

  return (
    <group position={position}>
      <mesh geometry={vaseGeo} material={mats.vase} castShadow receiveShadow />
      {flowers.map((f, i) => (
        <group key={i} ref={(el) => (sway.current[i] = el!)} position={f.base}>
          <group position={f.base.clone().negate()}>
            <mesh castShadow material={mats.stem}>
              <tubeGeometry args={[f.curve, 32, 0.0105, 7, false]} />
            </mesh>
            {f.leaves.map((L, k) => {
              const p = f.curve.getPoint(L.u)
              return (
                <group key={k} position={p} rotation={[0, L.yaw, 0]}>
                  <mesh geometry={leafGeo} material={mats.leaf} rotation={[0, 0, L.pitch]} scale={[L.len, 1, L.len]} castShadow />
                </group>
              )
            })}
            <group position={f.tip} quaternion={f.face}>
              <instancedMesh ref={(el) => (bractRefs.current[i] = el)} args={[bractGeo, mats.bract, 14]} castShadow />
              {f.bud ? (
                <mesh material={mats.budMat} position={[0, 0.02, 0]} scale={[1, 0.8, 1]} castShadow>
                  <sphereGeometry args={[f.size * 0.75, 16, 12]} />
                </mesh>
              ) : (
                <>
                  <mesh geometry={discGeo} material={mats.disc} scale={[f.size * 0.27, f.size * 0.27, f.size * 0.27]} position={[0, 0.004, 0]} castShadow />
                  <instancedMesh ref={(el) => (petalRefs.current[i] = el)} args={[petalGeo, mats.petal, f.petals]} castShadow />
                </>
              )}
            </group>
          </group>
        </group>
      ))}
    </group>
  )
}
