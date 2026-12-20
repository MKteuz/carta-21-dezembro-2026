import * as THREE from 'three'
import { useMemo, useRef, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { story, readingFocus } from '../core/story'
import { useStore } from '../core/store'
import { useDataTex } from '../textures/pbr'

/**
 * An articulated brass desk lamp with a green enamel shade — the key light of the scene
 * and its only shadow-casting light. Real proportions: a 13 cm weighted base, two arm
 * sections of ~30 cm and ~22 cm, a 13 cm shade.
 */

const UP = new THREE.Vector3(0, 1, 0)

function lathe(points: [number, number][], seg = 64) {
  return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg)
}

/** helical spring between two points */
function springGeometry(a: THREE.Vector3, b: THREE.Vector3, radius: number, turns: number, wire: number) {
  const len = a.distanceTo(b)
  const pts: THREE.Vector3[] = []
  const N = turns * 16
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const ang = t * turns * Math.PI * 2
    pts.push(new THREE.Vector3(Math.cos(ang) * radius, t * len, Math.sin(ang) * radius))
  }
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N * 2, wire, 6, false)
  const q = new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize())
  g.applyQuaternion(q)
  g.translate(a.x, a.y, a.z)
  return g
}

export function Lamp({ base, aim }: { base: [number, number, number]; aim: [number, number, number] }) {
  const spot = useRef<THREE.SpotLight>(null!)
  const bulbLight = useRef<THREE.PointLight>(null!)
  const target = useMemo(() => new THREE.Object3D(), [])
  const quality = useStore((s) => s.quality)
  const smudge = useDataTex('smudge', [2, 2])

  const B = useMemo(() => new THREE.Vector3(...base), [base])
  const pivot = useMemo(() => B.clone().add(new THREE.Vector3(0, 0.42, 0)), [B])
  const elbow = useMemo(() => B.clone().add(new THREE.Vector3(0.35, 3.05, -0.25)), [B])
  const head = useMemo(() => B.clone().add(new THREE.Vector3(1.85, 4.15, 0.95)), [B])
  const aimV = useMemo(() => new THREE.Vector3(...aim), [aim])

  const mats = useMemo(() => {
    const brass = new THREE.MeshPhysicalMaterial({ color: '#b48a4c', metalness: 1, roughness: 1, roughnessMap: smudge, clearcoat: 0.2, clearcoatRoughness: 0.5 })
    const darkBrass = new THREE.MeshStandardMaterial({ color: '#6e5330', metalness: 1, roughness: 0.5 })
    const enamel = new THREE.MeshPhysicalMaterial({ color: '#173b2c', roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.18, side: THREE.BackSide })
    const inner = new THREE.MeshStandardMaterial({ color: '#f3ead8', emissive: '#ffd29a', emissiveIntensity: 0.35, roughness: 0.5, side: THREE.FrontSide })
    const bulb = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffd9a8', emissiveIntensity: 7, toneMapped: false })
    const felt = new THREE.MeshStandardMaterial({ color: '#1d2a20', roughness: 1 })
    return { brass, darkBrass, enamel, inner, bulb, felt }
  }, [smudge])

  const geos = useMemo(() => {
    const baseG = lathe([[0, 0.012], [0.6, 0.012], [0.64, 0.03], [0.65, 0.07], [0.62, 0.1], [0.5, 0.12], [0.34, 0.15], [0.2, 0.2], [0.13, 0.27], [0.1, 0.36], [0.0, 0.38]])
    const feltG = new THREE.CylinderGeometry(0.62, 0.62, 0.012, 48)
    // shade: a dome with a rolled rim, opening downward along −Y
    const shade = lathe([[0.07, 0.0], [0.13, -0.025], [0.24, -0.1], [0.38, -0.24], [0.52, -0.42], [0.62, -0.6], [0.67, -0.7], [0.685, -0.73], [0.69, -0.75]], 72)
    const rim = new THREE.TorusGeometry(0.69, 0.016, 10, 72)
    rim.rotateX(Math.PI / 2)
    rim.translate(0, -0.75, 0)
    const socket = lathe([[0.0, 0.05], [0.09, 0.05], [0.1, 0.0], [0.08, -0.16], [0.07, -0.2], [0, -0.2]], 32)
    return { baseG, feltG, shade, rim, socket }
  }, [])

  const rod = (a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material = mats.brass) => {
    const mid = a.clone().add(b).multiplyScalar(0.5)
    const len = a.distanceTo(b)
    const q = new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize())
    return (
      <mesh position={mid} quaternion={q} material={mat} castShadow>
        <cylinderGeometry args={[r, r, len, 20]} />
      </mesh>
    )
  }

  // arm side plates: two parallel rods per section
  const side = new THREE.Vector3(0.0, 0, 1).cross(elbow.clone().sub(pivot)).normalize().multiplyScalar(0.035)
  const side2 = new THREE.Vector3(0.0, 0, 1).cross(head.clone().sub(elbow)).normalize().multiplyScalar(0.03)

  const headQ = useMemo(() => {
    const dir = aimV.clone().sub(head).normalize()
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir)
  }, [aimV, head])

  const springs = useMemo(
    () => [
      springGeometry(pivot.clone().add(new THREE.Vector3(0.1, 0.12, 0.05)), elbow.clone().lerp(pivot, 0.45).add(new THREE.Vector3(0.08, 0, 0.05)), 0.028, 18, 0.006),
      springGeometry(elbow.clone().add(new THREE.Vector3(0.06, 0.1, 0.04)), elbow.clone().lerp(head, 0.4).add(new THREE.Vector3(0.05, 0.08, 0.04)), 0.024, 14, 0.005),
    ],
    [pivot, elbow, head],
  )

  useEffect(() => {
    spot.current.target = target
    target.position.copy(aimV)
    target.updateMatrixWorld()
  }, [aimV, target])

  useEffect(() => {
    const s = spot.current
    const size = quality === 'high' ? 2048 : quality === 'medium' ? 1024 : 512
    s.shadow.mapSize.set(size, size)
    s.shadow.map?.dispose()
    ;(s.shadow as any).map = null
    s.castShadow = quality !== 'low'
  }, [quality])

  useFrame(() => {
    // while reading the lamp is nudged up a touch (as if turned toward the page)
    const boost = readingFocus()
    spot.current.intensity = 21 + boost * 3
    bulbLight.current.intensity = 0.9 + boost * 0.3
  })

  const bulbPos = new THREE.Vector3(0, -0.26, 0).applyQuaternion(headQ).add(head)

  return (
    <group>
      {/* weighted base on felt */}
      <mesh geometry={geos.feltG} material={mats.felt} position={[B.x, B.y + 0.006, B.z]} receiveShadow />
      <mesh geometry={geos.baseG} material={mats.brass} position={[B.x, B.y, B.z]} castShadow receiveShadow />
      {/* switch */}
      <mesh position={[B.x + 0.34, B.y + 0.155, B.z + 0.2]} material={mats.darkBrass} castShadow>
        <cylinderGeometry args={[0.035, 0.04, 0.06, 16]} />
      </mesh>
      {/* pivot knuckle */}
      <mesh position={pivot} material={mats.brass} castShadow>
        <sphereGeometry args={[0.075, 24, 16]} />
      </mesh>
      <mesh position={pivot} rotation={[Math.PI / 2, 0, 0]} material={mats.darkBrass}>
        <cylinderGeometry args={[0.05, 0.05, 0.2, 20]} />
      </mesh>
      {/* lower arm: twin rods */}
      {rod(pivot.clone().add(side), elbow.clone().add(side), 0.018)}
      {rod(pivot.clone().sub(side), elbow.clone().sub(side), 0.018)}
      {/* elbow joint with tension knob */}
      <mesh position={elbow} rotation={[Math.PI / 2, 0, 0]} material={mats.brass} castShadow>
        <cylinderGeometry args={[0.06, 0.06, 0.13, 24]} />
      </mesh>
      <mesh position={elbow.clone().add(new THREE.Vector3(0, 0, 0.1))} rotation={[Math.PI / 2, 0, 0]} material={mats.darkBrass} castShadow>
        <cylinderGeometry args={[0.045, 0.05, 0.06, 18]} />
      </mesh>
      {/* upper arm */}
      {rod(elbow.clone().add(side2), head.clone().add(side2), 0.015)}
      {rod(elbow.clone().sub(side2), head.clone().sub(side2), 0.015)}
      {springs.map((g, i) => (
        <mesh key={i} geometry={g} material={mats.brass} castShadow />
      ))}
      {/* head */}
      <group position={head} quaternion={headQ}>
        <mesh material={mats.brass} castShadow>
          <sphereGeometry args={[0.06, 20, 14]} />
        </mesh>
        <mesh geometry={geos.socket} material={mats.darkBrass} />
        <mesh geometry={geos.shade} material={mats.enamel} castShadow />
        <mesh geometry={geos.shade} material={mats.inner} />
        <mesh geometry={geos.rim} material={mats.brass} castShadow />
        <mesh position={[0, -0.26, 0]} material={mats.bulb}>
          <sphereGeometry args={[0.1, 24, 16]} />
        </mesh>
      </group>
      <spotLight
        ref={spot}
        position={bulbPos}
        angle={0.72}
        penumbra={0.9}
        decay={2}
        distance={0}
        color="#ffe0bf"
        castShadow
        shadow-bias={-0.0003}
        shadow-normalBias={0.025}
        shadow-radius={5}
        shadow-camera-near={0.6}
        shadow-camera-far={11}
      />
      {/* light caught inside the shade */}
      <pointLight ref={bulbLight} position={bulbPos.clone().add(new THREE.Vector3(0, 0.12, 0))} color="#ffbd7a" decay={2} distance={1.6} />
      <primitive object={target} />
    </group>
  )
}
