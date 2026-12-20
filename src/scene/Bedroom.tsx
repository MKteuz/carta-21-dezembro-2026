import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox, useTexture } from '@react-three/drei'
import { usePBR, useDataTex, addMacroVariation, texUrl } from '../textures/pbr'
import { readingFocus } from '../core/story'
import { WALL_Z } from './Room'

/**
 * The rest of the room around the desk (1 unit = 10 cm): a small bedroom of about
 * 2.9 × 3.2 m with a 2.6 m ceiling. Oak floor, the same wallpaper and dark panelling
 * as the desk wall, a single bed against the back wall beside the desk, the desk chair
 * pulled out, a wool rug, and a floor lamp in the corner by the window.
 * Nothing is here to fill space: it is the room where the letter was written.
 */
export const FLOOR_Y = -7.6
export const ROOM = { x0: -11.5, x1: 17.5, z0: WALL_Z, z1: 28, y0: FLOOR_Y, y1: 18.4 }
const RAIL = 1.05
type V3 = [number, number, number]

/* ------------------------------------------------------------ helpers */

function canvasTex(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.anisotropy = 8
  return t
}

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

let blobTex: THREE.Texture | null = null
/** soft contact shadow: where furniture meets the floor the light is occluded */
function getBlob() {
  if (blobTex) return blobTex
  blobTex = canvasTex(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 64)
    g.addColorStop(0, 'rgba(0,0,0,1)')
    g.addColorStop(0.45, 'rgba(0,0,0,0.55)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    x.fillStyle = g
    x.fillRect(0, 0, 128, 128)
  }, false)
  return blobTex
}

function Blob({ position, size, opacity = 0.6, rotY = 0 }: { position: V3; size: [number, number]; opacity?: number; rotY?: number }) {
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: getBlob(), transparent: true, opacity, depthWrite: false, color: '#000000', toneMapped: false }), [opacity])
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, rotY]} material={mat} renderOrder={1}>
      <planeGeometry args={size} />
    </mesh>
  )
}

/* -------------------------------------------------------------- shell */

function Shell() {
  const oak = usePBR('wood', [5.5, 9])
  const paperL = usePBR('wall', [9, 6])
  const wood = usePBR('wood', [6, 0.6])
  const macro = useTexture(texUrl('macro'))
  const mats = useMemo(() => {
    // floorboards: the desk's oak, darker and more worn, a satin finish
    const floor = new THREE.MeshPhysicalMaterial({
      map: oak.map,
      normalMap: oak.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: oak.roughnessMap,
      roughness: 1,
      color: '#a88264',
      clearcoat: 0.06,
      clearcoatRoughness: 0.7,
    })
    addMacroVariation(floor, macro, 0.03, 0.35)
    const wp = new THREE.MeshStandardMaterial({ map: paperL.map, normalMap: paperL.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughnessMap: paperL.roughnessMap, roughness: 1 })
    const panel = new THREE.MeshStandardMaterial({ color: '#1a1714', roughness: 0.55, normalMap: wood.normalMap, normalScale: new THREE.Vector2(0.3, 0.3) })
    const trim = new THREE.MeshStandardMaterial({ color: '#211a15', roughness: 0.45, map: wood.map })
    const ceiling = new THREE.MeshStandardMaterial({ color: '#3a342e', roughness: 1 })
    return { floor, wp, panel, trim, ceiling }
  }, [oak, paperL, wood, macro])

  const W = ROOM.x1 - ROOM.x0
  const D = ROOM.z1 - ROOM.z0
  const cx = (ROOM.x0 + ROOM.x1) / 2
  const cz = (ROOM.z0 + ROOM.z1) / 2
  const H = ROOM.y1 - ROOM.y0
  const cy = (ROOM.y0 + ROOM.y1) / 2
  const pH = RAIL - FLOOR_Y // wainscot height

  /** one side wall: wallpaper, panelling up to the rail, the rail, a skirting board */
  const side = (x: number, dir: 1 | -1, key: string) => (
    <group key={key}>
      <mesh position={[x - dir * 0.15, cy, cz]} material={mats.wp} receiveShadow>
        <boxGeometry args={[0.3, H, D]} />
      </mesh>
      <mesh position={[x + dir * 0.03, FLOOR_Y + pH / 2, cz]} material={mats.panel} receiveShadow>
        <boxGeometry args={[0.06, pH, D]} />
      </mesh>
      <RoundedBox args={[0.09, 0.1, D]} radius={0.03} smoothness={2} position={[x + dir * 0.06, RAIL, cz]} material={mats.trim} receiveShadow />
      <RoundedBox args={[0.1, 0.55, D]} radius={0.02} smoothness={2} position={[x + dir * 0.08, FLOOR_Y + 0.27, cz]} material={mats.trim} receiveShadow />
    </group>
  )

  return (
    <group>
      <mesh position={[cx, FLOOR_Y, cz]} rotation={[-Math.PI / 2, 0, 0]} material={mats.floor} receiveShadow>
        <planeGeometry args={[W, D]} />
      </mesh>
      <mesh position={[cx, ROOM.y1, cz]} rotation={[Math.PI / 2, 0, 0]} material={mats.ceiling}>
        <planeGeometry args={[W, D]} />
      </mesh>
      {side(ROOM.x0, 1, 'l')}
      {side(ROOM.x1, -1, 'r')}
      {/* the wall behind the viewer */}
      <mesh position={[cx, cy, ROOM.z1 + 0.15]} material={mats.wp}>
        <boxGeometry args={[W, H, 0.3]} />
      </mesh>
      <mesh position={[cx, FLOOR_Y + pH / 2, ROOM.z1 - 0.03]} material={mats.panel}>
        <boxGeometry args={[W, pH, 0.06]} />
      </mesh>
      {/* skirting along the desk wall (its panelling already reaches the floor) */}
      <RoundedBox args={[W, 0.55, 0.1]} radius={0.02} smoothness={2} position={[cx, FLOOR_Y + 0.27, WALL_Z + 0.1]} material={mats.trim} receiveShadow />
    </group>
  )
}

/* -------------------------------------------------------------- chair */

/** a plain wooden desk chair with a linen seat pad, pulled back from the desk */
function Chair({ position, rotY }: { position: V3; rotY: number }) {
  const wood = usePBR('wood', [0.4, 2])
  const linen = useDataTex('linen_normal', [3, 3])
  const mats = useMemo(() => {
    const w = new THREE.MeshPhysicalMaterial({ map: wood.map, normalMap: wood.normalMap, roughnessMap: wood.roughnessMap, roughness: 1, color: '#7a5a46', clearcoat: 0.25, clearcoatRoughness: 0.35 })
    const pad = new THREE.MeshPhysicalMaterial({ color: '#6b5546', roughness: 0.9, sheen: 0.8, sheenRoughness: 0.5, sheenColor: new THREE.Color('#a08670'), normalMap: linen, normalScale: new THREE.Vector2(0.6, 0.6) })
    return { w, pad }
  }, [wood, linen])
  const SEAT_Y = FLOOR_Y + 4.5
  const S = 4.3 // seat width/depth
  const legs: V3[] = [
    [-S / 2 + 0.25, 0, -S / 2 + 0.25],
    [S / 2 - 0.25, 0, -S / 2 + 0.25],
    [-S / 2 + 0.25, 0, S / 2 - 0.25],
    [S / 2 - 0.25, 0, S / 2 - 0.25],
  ]
  const legH = SEAT_Y - FLOOR_Y - 0.3
  const backH = 4.6
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      {legs.map((l, i) => (
        <mesh key={i} position={[l[0], FLOOR_Y + legH / 2, l[2]]} material={mats.w} castShadow receiveShadow>
          <cylinderGeometry args={[0.17, 0.13, legH, 12]} />
        </mesh>
      ))}
      {/* stretchers */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (S / 2 - 0.25), FLOOR_Y + 1.5, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.w}>
          <cylinderGeometry args={[0.07, 0.07, S - 0.5, 8]} />
        </mesh>
      ))}
      <RoundedBox args={[S, 0.3, S]} radius={0.1} smoothness={3} position={[0, SEAT_Y - 0.15, 0]} material={mats.w} castShadow receiveShadow />
      <RoundedBox args={[S - 0.4, 0.32, S - 0.5]} radius={0.15} smoothness={4} position={[0, SEAT_Y + 0.15, 0.05]} material={mats.pad} castShadow receiveShadow />
      {/* back: two posts rising from the rear legs, a curved top rail and three spindles */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (S / 2 - 0.25), SEAT_Y + backH / 2, S / 2 - 0.25]} rotation={[-0.08, 0, 0]} material={mats.w} castShadow>
          <cylinderGeometry args={[0.13, 0.16, backH, 12]} />
        </mesh>
      ))}
      <mesh position={[0, SEAT_Y + backH - 0.45, S / 2 - 0.05]} rotation={[-0.08, 0, 0]} material={mats.w} castShadow>
        <cylinderGeometry args={[S * 1.1, S * 1.1, 0.9, 24, 1, true, Math.PI - 0.42, 0.84]} />
      </mesh>
      {[-0.7, 0, 0.7].map((x) => (
        <mesh key={x} position={[x, SEAT_Y + backH / 2 - 0.3, S / 2 - 0.2]} rotation={[-0.08, 0, 0]} material={mats.w} castShadow>
          <cylinderGeometry args={[0.07, 0.07, backH - 1.1, 8]} />
        </mesh>
      ))}
      <Blob position={[0, FLOOR_Y + 0.012, 0]} size={[S * 1.7, S * 1.7]} opacity={0.5} />
    </group>
  )
}

/* ---------------------------------------------------------------- bed */

/**
 * The duvet is a subdivided sheet draped over the mattress: flat on top with soft
 * undulations, hanging at the sides and the foot, with folds where it falls.
 */
function duvetGeometry(W: number, L: number, hang: number) {
  const segX = 70
  const segZ = 110
  const g = new THREE.PlaneGeometry(W + hang * 2, L + hang, segX, segZ)
  g.rotateX(-Math.PI / 2)
  g.translate(0, 0, hang / 2)
  const p = g.attributes.position
  const r = rng(5)
  const ph = [r() * 6, r() * 6, r() * 6]
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const z = p.getZ(i)
    const ex = Math.max(0, Math.abs(x) - W / 2)
    const ez = Math.max(0, z - L / 2)
    const e = Math.hypot(ex, ez)
    // top: gentle lumps of a filled duvet
    let y = 0.24 * Math.sin(x * 0.55 + ph[0]) * Math.sin(z * 0.23 + ph[1]) + 0.12 * Math.sin(z * 0.61 + x * 0.2 + ph[2]) + 0.06 * Math.sin(x * 1.7 - z * 0.9)
    y *= Math.min(1, (W / 2 - Math.abs(x) + 0.6) / 1.4)
    let nx = x
    let nz = z
    if (e > 0) {
      // over the edge: roll over a rounded edge, then hang, swinging out a little
      const roll = 0.5
      const a = Math.min(e / roll, 1) * (Math.PI / 2)
      const down = e > roll ? e - roll : 0
      const out = Math.sin(a) * roll * 0.65 + down * 0.05
      const drop = (1 - Math.cos(a)) * roll * 0.65 + down
      const fold = Math.sin(z * 1.3 + x * 0.9) * 0.12 * Math.min(1, down / 1.5)
      if (ex > 0) nx = Math.sign(x) * (W / 2 + out + fold)
      if (ez > 0) nz = L / 2 + out + fold
      y = -drop + y * 0.3
      // the hanging cloth falls in soft folds
      y += Math.sin(z * 2.1 + x * 1.3) * 0.05 * Math.min(1, down)
    }
    p.setXYZ(i, nx, y, nz)
  }
  g.computeVertexNormals()
  return g
}

/** a pillow: boxy in plan, full in the middle, thinning to a seam all round */
function pillowGeometry(w: number, h: number, d: number) {
  const g = new THREE.SphereGeometry(1, 64, 32)
  const p = g.attributes.position
  const sp = (v: number, e: number) => Math.sign(v) * Math.pow(Math.abs(v), e)
  for (let i = 0; i < p.count; i++) {
    const u = sp(p.getX(i), 0.38)
    const v = sp(p.getZ(i), 0.38)
    const t = (1 - Math.pow(Math.abs(u), 5)) * (1 - Math.pow(Math.abs(v), 5))
    const y = p.getY(i) * (h / 2) * (0.12 + 0.88 * Math.pow(Math.max(0, t), 0.6))
    // a little sag where a head has been
    const sag = p.getY(i) > 0 ? 0.12 * Math.exp(-(u * u * 3 + v * v * 4)) : 0
    p.setXYZ(i, u * (w / 2), y - sag, v * (d / 2))
  }
  g.computeVertexNormals()
  return g
}

let quiltTex: THREE.Texture | null = null
/** a quilted cotton duvet: soft diamond stitching and woven grain (used as its bump) */
function getQuilt() {
  if (quiltTex) return quiltTex
  quiltTex = canvasTex(1024, 1024, (x) => {
    const r = rng(23)
    x.fillStyle = '#808080'
    x.fillRect(0, 0, 1024, 1024)
    for (let i = 0; i < 26000; i++) {
      const v = 110 + r() * 40
      x.fillStyle = `rgba(${v},${v},${v},0.25)`
      x.fillRect(r() * 1024, r() * 1024, 1 + r() * 3, 1)
    }
    x.strokeStyle = 'rgba(40,40,40,0.55)'
    x.lineWidth = 3
    x.setLineDash([9, 6])
    for (let k = -1024; k <= 2048; k += 128) {
      x.beginPath()
      x.moveTo(k, 0)
      x.lineTo(k + 1024, 1024)
      x.stroke()
      x.beginPath()
      x.moveTo(k, 1024)
      x.lineTo(k + 1024, 0)
      x.stroke()
    }
  }, false)
  quiltTex.wrapS = quiltTex.wrapT = THREE.RepeatWrapping
  quiltTex.repeat.set(2, 3)
  return quiltTex
}

function Bed({ position }: { position: V3 }) {
  const wood = usePBR('wood', [1, 1])
  const linen = useDataTex('linen_normal', [7, 12])
  const linenS = useDataTex('linen_normal', [3, 2])
  const W = 9.2
  const L = 19.6
  const TOP = FLOOR_Y + 5.4 // mattress top (54 cm)
  const mats = useMemo(() => {
    const frame = new THREE.MeshPhysicalMaterial({ map: wood.map, normalMap: wood.normalMap, roughnessMap: wood.roughnessMap, roughness: 1, color: '#6d4f3e', clearcoat: 0.3, clearcoatRoughness: 0.35 })
    const cloth = (color: string, sheen: string, n = linen) =>
      new THREE.MeshPhysicalMaterial({ color, roughness: 0.92, sheen: 1, sheenRoughness: 0.55, sheenColor: new THREE.Color(sheen), normalMap: n, normalScale: new THREE.Vector2(0.55, 0.55), side: THREE.DoubleSide })
    return {
      frame,
      mattress: cloth('#b8b0a2', '#e8e0d2', linenS),
      duvet: (() => {
        const m = cloth('#a99a84', '#d9ccb6')
        m.bumpMap = getQuilt()
        m.bumpScale = 1.6
        return m
      })(),
      sheet: cloth('#c4bba9', '#ece4d4', linenS),
      pillow: cloth('#c9bfad', '#efe6d6', linenS),
      throw: cloth('#5a2a33', '#a7606f'),
    }
  }, [wood, linen, linenS])
  const duvetGeo = useMemo(() => duvetGeometry(W, L * 0.78, 2.3), [])
  const throwGeo = useMemo(() => duvetGeometry(W * 0.96, 4.2, 2.9), [])
  const pillowGeo = useMemo(() => pillowGeometry(4.1, 1.5, 2.7), [])
  return (
    <group position={position}>
      {/* headboard against the wall, legs, side rails */}
      <RoundedBox args={[W + 0.9, 9.6, 0.5]} radius={0.18} smoothness={4} position={[0, FLOOR_Y + 4.8, 0.25]} material={mats.frame} castShadow receiveShadow />
      {[-1, 1].map((s) => (
        <group key={s}>
          <RoundedBox args={[0.5, 2.0, L]} radius={0.1} smoothness={3} position={[s * (W / 2 + 0.2), FLOOR_Y + 2.6, L / 2 + 0.5]} material={mats.frame} castShadow receiveShadow />
          <mesh position={[s * (W / 2 + 0.2), FLOOR_Y + 0.65, L + 0.3]} material={mats.frame}>
            <boxGeometry args={[0.55, 1.3, 0.55]} />
          </mesh>
        </group>
      ))}
      {/* mattress */}
      <RoundedBox args={[W, 2.0, L]} radius={0.45} smoothness={4} position={[0, TOP - 1.0, L / 2 + 0.5]} material={mats.mattress} receiveShadow />
      {/* the duvet folded back at the head shows the sheet; two pillows */}
      <mesh position={[0, TOP + 0.02, L / 2 + 0.6]} rotation={[-Math.PI / 2, 0, 0]} material={mats.sheet} receiveShadow>
        <planeGeometry args={[W - 0.3, L - 0.4]} />
      </mesh>
      <mesh geometry={duvetGeo} material={mats.duvet} position={[0, TOP + 0.38, 0.5 + L * 0.22 + (L * 0.78) / 2]} castShadow receiveShadow />
      <RoundedBox args={[W + 0.2, 0.55, 1.4]} radius={0.27} smoothness={5} position={[0, TOP + 0.4, 0.5 + L * 0.22 + 0.4]} material={mats.duvet} castShadow receiveShadow />
      {[-2.15, 2.15].map((x, i) => (
        <mesh key={x} geometry={pillowGeo} position={[x, TOP + 0.75, 2.0 + i * 0.15]} rotation={[-0.42, i ? -0.06 : 0.07, i ? 0.03 : -0.02]} material={mats.pillow} castShadow receiveShadow />
      ))}
      {/* a wine-coloured throw across the foot */}
      <mesh geometry={throwGeo} material={mats.throw} position={[0, TOP + 0.72, L - 1.6]} castShadow receiveShadow />
      <Blob position={[0, FLOOR_Y + 0.012, L / 2 + 0.5]} size={[W + 4, L + 4]} opacity={0.72} />
    </group>
  )
}

/* ---------------------------------------------------------------- rug */

function Rug({ position, size }: { position: V3; size: [number, number] }) {
  const linen = useDataTex('linen_normal', [14, 10])
  const mat = useMemo(() => {
    // a worn wool rug: madder red field, indigo border, ivory guards, a central medallion
    const map = canvasTex(1024, 768, (x) => {
      const W = 1024
      const H = 768
      const r = rng(11)
      x.fillStyle = '#5c2323'
      x.fillRect(0, 0, W, H)
      const band = (inset: number, w: number, color: string) => {
        x.strokeStyle = color
        x.lineWidth = w
        x.strokeRect(inset + w / 2, inset + w / 2, W - 2 * inset - w, H - 2 * inset - w)
      }
      band(18, 70, '#22304a')
      band(28, 6, '#cdbb98')
      band(80, 5, '#cdbb98')
      band(102, 14, '#7a3a2a')
      // border motifs
      x.fillStyle = '#b4874d'
      for (let i = 0; i < 40; i++) {
        const t = i / 40
        const pts: [number, number][] = [
          [53 + t * (W - 106), 53],
          [53 + t * (W - 106), H - 53],
          [53, 53 + t * (H - 106)],
          [W - 53, 53 + t * (H - 106)],
        ]
        for (const [px, py] of pts) {
          x.beginPath()
          x.moveTo(px, py - 11)
          x.lineTo(px + 11, py)
          x.lineTo(px, py + 11)
          x.lineTo(px - 11, py)
          x.fill()
        }
      }
      // medallion
      x.save()
      x.translate(W / 2, H / 2)
      for (const [rx, ry, c] of [[230, 170, '#22304a'], [200, 145, '#7a3a2a'], [150, 108, '#b4874d'], [96, 70, '#22304a'], [44, 32, '#cdbb98']] as const) {
        x.fillStyle = c
        x.beginPath()
        x.moveTo(-rx, 0)
        x.lineTo(0, -ry)
        x.lineTo(rx, 0)
        x.lineTo(0, ry)
        x.closePath()
        x.fill()
      }
      x.restore()
      // wear and wool variation
      for (let i = 0; i < 9000; i++) {
        x.fillStyle = r() < 0.5 ? `rgba(0,0,0,${r() * 0.06})` : `rgba(255,235,210,${r() * 0.05})`
        x.fillRect(r() * W, r() * H, 2 + r() * 5, 1 + r() * 2)
      }
      const wear = x.createRadialGradient(W * 0.55, H * 0.5, 40, W * 0.5, H * 0.5, W * 0.6)
      wear.addColorStop(0, 'rgba(230,200,170,0.12)')
      wear.addColorStop(1, 'rgba(0,0,0,0.12)')
      x.fillStyle = wear
      x.fillRect(0, 0, W, H)
    })
    return new THREE.MeshStandardMaterial({ map, normalMap: linen, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.97 })
  }, [linen])
  return (
    <RoundedBox args={[size[0], 0.08, size[1]]} radius={0.035} smoothness={2} position={[position[0], FLOOR_Y + 0.04, position[2]]} material={mat} receiveShadow />
  )
}

/* ---------------------------------------------------------- floor lamp */

/** a brass floor lamp with a linen drum shade: the warm light that keeps the room visible */
function FloorLamp({ position }: { position: V3 }) {
  const light = useRef<THREE.PointLight>(null!)
  const shadeMat = useRef<THREE.MeshPhysicalMaterial>(null!)
  const linen = useDataTex('linen_normal', [4, 2])
  const mats = useMemo(() => {
    const brass = new THREE.MeshStandardMaterial({ color: '#9a7440', metalness: 1, roughness: 0.35 })
    const base = new THREE.MeshStandardMaterial({ color: '#2a2420', metalness: 0.6, roughness: 0.45 })
    return { brass, base }
  }, [])
  const H = 15.2
  useFrame(() => {
    // reading draws the eye to the page; the corner lamp softens but never goes out
    const k = 1 - 0.35 * readingFocus()
    light.current.intensity = 95 * k
    if (shadeMat.current) shadeMat.current.emissiveIntensity = 0.85 * k
  })
  return (
    <group position={position}>
      <mesh position={[0, FLOOR_Y + 0.12, 0]} material={mats.base} castShadow receiveShadow>
        <cylinderGeometry args={[1.3, 1.45, 0.24, 40]} />
      </mesh>
      <mesh position={[0, FLOOR_Y + H / 2, 0]} material={mats.brass} castShadow>
        <cylinderGeometry args={[0.1, 0.12, H, 12]} />
      </mesh>
      <mesh position={[0, FLOOR_Y + H - 0.2, 0]} material={mats.brass}>
        <cylinderGeometry args={[0.05, 0.05, 1.8, 8]} />
      </mesh>
      <mesh position={[0, FLOOR_Y + H + 0.6, 0]}>
        <cylinderGeometry args={[1.75, 2.0, 2.8, 48, 1, true]} />
        <meshPhysicalMaterial
          ref={shadeMat}
          color="#e8d6b4"
          emissive="#ffb267"
          emissiveIntensity={0.85}
          roughness={0.9}
          normalMap={linen}
          side={THREE.DoubleSide}
          transmission={0}
        />
      </mesh>
      <pointLight ref={light} position={[0, FLOOR_Y + H + 0.3, 0]} color="#ffb977" intensity={95} decay={2} distance={0} />
      <Blob position={[0, FLOOR_Y + 0.012, 0]} size={[4.2, 4.2]} opacity={0.55} />
    </group>
  )
}

/* -------------------------------------------------------------- room */

export function Bedroom() {
  return (
    <group>
      <Shell />
      <Rug position={[-1.2, 0, 11]} size={[16, 12]} />
      <Chair position={[0.6, 0, 7.6]} rotY={-0.28} />
      <Bed position={[12.2, 0, WALL_Z]} />
      <FloorLamp position={[-9.2, 0, 3.6]} />
    </group>
  )
}
