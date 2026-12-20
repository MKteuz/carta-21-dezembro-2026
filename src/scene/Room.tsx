import * as THREE from 'three'
import { useMemo } from 'react'
import { RoundedBox, useTexture } from '@react-three/drei'
import { nightTexture } from '../textures/procedural'
import { usePBR, useDataTex, addMacroVariation, texUrl } from '../textures/pbr'
import { cutUrl, type CutName } from '../letter/assets'
import { Bookshelf } from './Bookshelf'

type V3 = [number, number, number]

export const WALL_Z = -3.4
export const SHELF = { x: 2.7, y: 1.95, len: 5 }
const WIN = { x0: -7.6, x1: -4.3, y0: 1.35, y1: 8.4 }
const DESK = { w: 13, d: 6.6, t: 0.36, z: -0.05 }

/* -------------------------------------------------------------------- desk */

function Desk() {
  const wood = usePBR('wood', [13 / 3.3, 6.6 / 3.3])
  const woodSide = usePBR('wood', [13 / 3.3, 0.3])
  const macro = useTexture(texUrl('macro'))
  const mats = useMemo(() => {
    const top = new THREE.MeshPhysicalMaterial({
      map: wood.map,
      normalMap: wood.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: wood.roughnessMap,
      roughness: 1,
      clearcoat: 0.18,
      clearcoatRoughness: 0.4,
    })
    addMacroVariation(top, macro, 0.08, 0.22)
    const side = new THREE.MeshStandardMaterial({ map: woodSide.map, normalMap: woodSide.normalMap, roughnessMap: woodSide.roughnessMap, roughness: 1, color: '#d8c8bc' })
    const brass = new THREE.MeshStandardMaterial({ color: '#a77c3e', metalness: 1, roughness: 0.38 })
    return { top, side, brass }
  }, [wood, woodSide, macro])

  // top face UVs span the whole surface so the boards run the length of the desk
  const topGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(DESK.w, DESK.d, 1, 1)
    g.rotateX(-Math.PI / 2)
    return g
  }, [])

  return (
    <group>
      {/* top surface */}
      <mesh geometry={topGeo} material={mats.top} position={[0, 0, DESK.z]} receiveShadow />
      {/* the slab with a softened front edge */}
      <RoundedBox args={[DESK.w, DESK.t, DESK.d]} radius={0.05} smoothness={4} position={[0, -DESK.t / 2 - 0.0015, DESK.z]} material={mats.side} receiveShadow castShadow />
      {/* apron and drawers */}
      <mesh position={[0, -0.78, DESK.z + DESK.d / 2 - 0.3]} material={mats.side} receiveShadow>
        <boxGeometry args={[DESK.w - 0.5, 0.82, 0.1]} />
      </mesh>
      {/* four square legs, slightly tapered, down to the floor (76 cm) */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[sx * (DESK.w / 2 - 0.45), (-DESK.t - 7.6) / 2, DESK.z + sz * (DESK.d / 2 - 0.45)]} rotation={[0, Math.PI / 4, 0]} material={mats.side} castShadow receiveShadow>
            <cylinderGeometry args={[0.36, 0.27, 7.6 - DESK.t, 4, 1]} />
          </mesh>
        )),
      )}
      {[-3.4, 3.4].map((x) => (
        <group key={x}>
          <RoundedBox args={[4.0, 0.6, 0.06]} radius={0.02} smoothness={2} position={[x, -0.78, DESK.z + DESK.d / 2 - 0.22]} material={mats.side} />
          <mesh position={[x, -0.78, DESK.z + DESK.d / 2 - 0.17]} material={mats.brass} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.055, 0.065, 0.06, 24]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/* -------------------------------------------------------------------- wall */

function Wall() {
  const paper = usePBR('wall', [9, 6])
  const paperN = paper.normalMap
  const wood = usePBR('wood', [6, 0.6])
  const mats = useMemo(() => {
    const wp = new THREE.MeshStandardMaterial({ map: paper.map, normalMap: paperN, normalScale: new THREE.Vector2(0.6, 0.6), roughnessMap: paper.roughnessMap, roughness: 1 })
    const panel = new THREE.MeshStandardMaterial({ color: '#1a1714', roughness: 0.55, normalMap: wood.normalMap, normalScale: new THREE.Vector2(0.3, 0.3) })
    const trim = new THREE.MeshStandardMaterial({ color: '#211a15', roughness: 0.45, map: wood.map })
    return { wp, panel, trim }
  }, [paper, paperN, wood])
  const T = 0.3
  const z = WALL_Z - T / 2
  const RAIL = 1.05
  // wall with an opening for the window
  const parts: { p: V3; s: V3 }[] = [
    { p: [(-20 + WIN.x0) / 2, 6, z], s: [WIN.x0 + 20, 24, T] },
    { p: [(WIN.x1 + 20) / 2, 6, z], s: [20 - WIN.x1, 24, T] },
    { p: [(WIN.x0 + WIN.x1) / 2, (WIN.y1 + 18) / 2, z], s: [WIN.x1 - WIN.x0, 18 - WIN.y1, T] },
    { p: [(WIN.x0 + WIN.x1) / 2, (WIN.y0 - 6) / 2, z], s: [WIN.x1 - WIN.x0, WIN.y0 + 6, T] },
  ]
  return (
    <group>
      {parts.map((pt, i) => (
        <mesh key={i} position={pt.p} receiveShadow material={mats.wp}>
          <boxGeometry args={pt.s} />
        </mesh>
      ))}
      {/* lower panelling (mostly behind the desk) and the rail */}
      <mesh position={[0, (RAIL - 7.6) / 2, WALL_Z + 0.03]} material={mats.panel} receiveShadow>
        <boxGeometry args={[40, RAIL + 7.6, 0.06]} />
      </mesh>
      <RoundedBox args={[40, 0.1, 0.09]} radius={0.03} smoothness={3} position={[0, RAIL, WALL_Z + 0.06]} material={mats.trim} receiveShadow castShadow />
      <RoundedBox args={[40, 0.05, 0.06]} radius={0.02} smoothness={2} position={[0, RAIL - 0.09, WALL_Z + 0.05]} material={mats.trim} receiveShadow />
    </group>
  )
}

/* ------------------------------------------------------------------ window */

function Window() {
  const night = nightTexture()
  const linen = useDataTex('linen_normal', [6, 30])
  const mats = useMemo(() => {
    const frame = new THREE.MeshStandardMaterial({ color: '#6e675e', roughness: 0.62 })
    const glass = new THREE.MeshPhysicalMaterial({ color: '#a9bad6', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.1, envMapIntensity: 1.4, clearcoat: 1, depthWrite: false })
    const curtain = new THREE.MeshPhysicalMaterial({
      color: '#3b1a24',
      roughness: 0.82,
      sheen: 1,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color('#8e4a5c'),
      normalMap: linen,
      normalScale: new THREE.Vector2(0.5, 0.5),
      side: THREE.DoubleSide,
    })
    const rod = new THREE.MeshStandardMaterial({ color: '#5e4426', metalness: 0.9, roughness: 0.42 })
    return { frame, glass, curtain, rod }
  }, [linen])
  const cx = (WIN.x0 + WIN.x1) / 2
  const cy = (WIN.y0 + WIN.y1) / 2
  const w = WIN.x1 - WIN.x0
  const h = WIN.y1 - WIN.y0

  const curtainGeo = useMemo(() => {
    const W = 1.7
    const H = 16.4 // floor length, just clearing the boards
    const g = new THREE.PlaneGeometry(W, H, 90, 30)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      const y = p.getY(i)
      const top = (y + H / 2) / H // 0 bottom … 1 top
      const gather = 0.6 + 0.4 * top
      // irregular pleats: several waves of different lengths
      const z =
        Math.sin(x * 11 + Math.sin(y * 0.3) * 0.6) * 0.09 * gather +
        Math.sin(x * 5.3 + 1.7) * 0.06 +
        Math.sin(x * 23 + y * 0.12) * 0.015
      p.setZ(i, z + (1 - top) * 0.06)
    }
    g.computeVertexNormals()
    return g
  }, [])

  const bars: { p: V3; s: V3 }[] = [
    { p: [cx, WIN.y1 + 0.11, WALL_Z + 0.04], s: [w + 0.44, 0.24, 0.2] },
    { p: [WIN.x0 - 0.11, cy, WALL_Z + 0.04], s: [0.22, h + 0.44, 0.2] },
    { p: [WIN.x1 + 0.11, cy, WALL_Z + 0.04], s: [0.22, h + 0.44, 0.2] },
    { p: [cx, cy + 0.6, WALL_Z - 0.12], s: [w, 0.08, 0.09] },
    { p: [cx, cy, WALL_Z - 0.12], s: [0.08, h, 0.09] },
  ]
  return (
    <group>
      <mesh position={[cx + 0.6, cy + 0.4, -8]}>
        <planeGeometry args={[w * 2.6, h * 1.9]} />
        <meshBasicMaterial map={night} toneMapped={false} color="#9aa6c4" fog={false} />
      </mesh>
      {bars.map((b, i) => (
        <RoundedBox key={i} args={b.s} radius={0.025} smoothness={3} position={b.p} material={mats.frame} castShadow receiveShadow />
      ))}
      {/* reveal (wall thickness around the opening) */}
      <mesh position={[cx, WIN.y0 - 0.02, WALL_Z - 0.15]} material={mats.frame} receiveShadow>
        <boxGeometry args={[w, 0.04, 0.3]} />
      </mesh>
      <mesh position={[cx, cy, WALL_Z - 0.15]} material={mats.glass}>
        <planeGeometry args={[w, h]} />
      </mesh>
      {/* sill */}
      <RoundedBox args={[w + 0.9, 0.12, 0.62]} radius={0.03} smoothness={3} position={[cx, WIN.y0 - 0.12, WALL_Z + 0.22]} material={mats.frame} castShadow receiveShadow />
      {/* curtains + rod */}
      <mesh position={[cx, WIN.y1 + 0.55, WALL_Z + 0.36]} rotation={[0, 0, Math.PI / 2]} material={mats.rod}>
        <cylinderGeometry args={[0.045, 0.045, w + 3.8, 16]} />
      </mesh>
      <mesh geometry={curtainGeo} material={mats.curtain} position={[WIN.x0 - 0.5, WIN.y1 + 0.5 - 8.2, WALL_Z + 0.3]} castShadow receiveShadow />
      <mesh geometry={curtainGeo} material={mats.curtain} position={[WIN.x1 + 0.55, WIN.y1 + 0.5 - 8.2, WALL_Z + 0.3]} rotation={[0, Math.PI, 0]} castShadow receiveShadow />
    </group>
  )
}

/* ---------------------------------------------------------- framed prints */

/** A print of one of the reference illustrations, matted and framed behind glass. */
function FramedPrint({ name, position, size, art = 0.78, tilt = 0 }: { name: string; position: V3; size: [number, number]; art?: number; tilt?: number }) {
  const img = useTexture(cutUrl(name as CutName))
  const wood = usePBR('wood', [0.6, 0.6])
  const { printTex, mats } = useMemo(() => {
    // the illustration printed on warm paper
    const im = img.image as HTMLImageElement
    const c = document.createElement('canvas')
    c.width = 768
    c.height = Math.round((768 * size[1]) / size[0])
    const x = c.getContext('2d')!
    x.fillStyle = '#e8dfcc'
    x.fillRect(0, 0, c.width, c.height)
    const g = x.createRadialGradient(c.width / 2, c.height / 2, 50, c.width / 2, c.height / 2, c.height * 0.7)
    g.addColorStop(0, 'rgba(255,255,255,0.15)')
    g.addColorStop(1, 'rgba(120,90,50,0.15)')
    x.fillStyle = g
    x.fillRect(0, 0, c.width, c.height)
    const ih = c.height * art
    const iw = (ih * im.width) / im.height
    x.drawImage(im, (c.width - iw) / 2, (c.height - ih) / 2, iw, ih)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    const frame = new THREE.MeshPhysicalMaterial({ map: wood.map, normalMap: wood.normalMap, color: '#4a3326', roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.3 })
    const gold = new THREE.MeshStandardMaterial({ color: '#a8823f', metalness: 1, roughness: 0.4 })
    const print = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 })
    const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.02, transparent: true, opacity: 0.06, clearcoat: 1, envMapIntensity: 2, depthWrite: false })
    return { printTex: t, mats: { frame, gold, print, glass } }
  }, [img, wood, size, art])
  void printTex
  const [W, H] = size
  const F = 0.12 // moulding width
  return (
    <group position={position} rotation={[tilt, 0, 0]}>
      {[
        { p: [0, H / 2 + F / 2, 0] as V3, s: [W + 2 * F, F, 0.08] as V3 },
        { p: [0, -H / 2 - F / 2, 0] as V3, s: [W + 2 * F, F, 0.08] as V3 },
        { p: [-W / 2 - F / 2, 0, 0] as V3, s: [F, H, 0.08] as V3 },
        { p: [W / 2 + F / 2, 0, 0] as V3, s: [F, H, 0.08] as V3 },
      ].map((b, i) => (
        <RoundedBox key={i} args={b.s} radius={0.025} smoothness={3} position={b.p} material={mats.frame} castShadow receiveShadow />
      ))}
      <mesh position={[0, 0, 0.012]} material={mats.gold}>
        <boxGeometry args={[W + 0.02, H + 0.02, 0.01]} />
      </mesh>
      <mesh position={[0, 0, 0.02]} material={mats.print} receiveShadow>
        <planeGeometry args={[W, H]} />
      </mesh>
      <mesh position={[0, 0, 0.035]} material={mats.glass}>
        <planeGeometry args={[W, H]} />
      </mesh>
    </group>
  )
}

export function Room() {
  return (
    <group>
      <Desk />
      <Wall />
      <Window />
      <FramedPrint name="house" position={[-1.75, 3.35, WALL_Z + 0.06]} size={[1.35, 1.65]} art={0.84} />
      {/* a wall shelf with the Agatha Christie collection; the small Alice print leans at its end */}
      <Bookshelf position={[SHELF.x, SHELF.y, WALL_Z]} length={SHELF.len} />
      <FramedPrint name="alice" position={[SHELF.x + SHELF.len / 2 - 0.5, SHELF.y + 0.607, WALL_Z + 0.1]} size={[0.68, 0.98]} art={0.86} tilt={-0.1} />
    </group>
  )
}

export const WINDOW = WIN
