import * as THREE from 'three'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useStore } from '../core/store'
import { readingFocus } from '../core/story'
import { RoundedBox } from '@react-three/drei'
import { usePBR, useDataTex } from '../textures/pbr'

type V3 = [number, number, number]

/**
 * An Agatha Christie collection in one uniform hardback binding (an original design:
 * cloth in a few deep colours, a dark title panel and gilt rules on the spine).
 * Every volume is modelled on its own: two boards, the page block set back from the
 * boards, and a rounded spine; the lettering is gilt (metallic) only where it is printed.
 */

export interface VolumeSpec {
  title: string
  color: string
  t: number // thickness
  h: number // height
  d: number // depth (spine to fore-edge)
}

const CLOTH = ['#5b1f22', '#1f3a33', '#1d2a44', '#4a2a3e', '#6b4a22', '#2a2a2c', '#3c2a1e', '#244048']

export const CHRISTIE: VolumeSpec[] = [
  'E Não Sobrou Nenhum',
  'Assassinato no Expresso do Oriente',
  'Morte no Nilo',
  'O Assassinato de Roger Ackroyd',
  'Um Corpo na Biblioteca',
  'Os Crimes ABC',
  'Cai o Pano',
  'A Casa Torta',
  'Assassinato na Casa do Pastor',
  'Os Elefantes Não Esquecem',
  'O Misterioso Caso de Styles',
  'Nêmesis',
  'A Noite das Bruxas',
  'Convite para um Homicídio',
  'Morte na Mesopotâmia',
  'O Natal de Poirot',
  'Testemunha de Acusação',
].map((title, i) => {
  const r = Math.sin(i * 91.7 + 3.1) * 0.5 + 0.5
  const r2 = Math.sin(i * 37.3 + 1.7) * 0.5 + 0.5
  return {
    title,
    color: CLOTH[(i * 3) % CLOTH.length],
    t: 0.22 + r * 0.14,
    h: 1.98 + (r2 - 0.5) * 0.06,
    d: 1.34,
  }
})

const GOLD = '#c9a457'
const PANEL = '#15110e'

function fitFont(ctx: CanvasRenderingContext2D, text: string, style: string, maxW: number, maxPx: number) {
  let px = maxPx
  ctx.font = `${style} ${px}px "Cormorant Garamond", serif`
  const w = ctx.measureText(text).width
  if (w > maxW) px = Math.floor((px * maxW) / w)
  ctx.font = `${style} ${px}px "Cormorant Garamond", serif`
  return px
}

/** albedo + a map whose green is roughness and blue metalness (gilt only where printed) */
function spineTextures(v: VolumeSpec, seed: number) {
  const W = 128
  const H = Math.min(1024, Math.round((W * v.h) / (v.t * 1.08)))
  const mk = () => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    return [c, c.getContext('2d')!] as const
  }
  const [ca, a] = mk()
  const [cm, m] = mk()
  // cloth
  a.fillStyle = v.color
  a.fillRect(0, 0, W, H)
  let s = seed * 9301 + 49297
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
  for (let i = 0; i < H * 3; i++) {
    a.fillStyle = `rgba(0,0,0,${rnd() * 0.12})`
    a.fillRect(rnd() * W, rnd() * H, 1, 2)
    a.fillStyle = `rgba(255,255,255,${rnd() * 0.045})`
    a.fillRect(rnd() * W, rnd() * H, 2, 1)
  }
  // wear along the joints and at head and tail
  const g = a.createLinearGradient(0, 0, W, 0)
  g.addColorStop(0, 'rgba(0,0,0,0.35)')
  g.addColorStop(0.14, 'rgba(0,0,0,0)')
  g.addColorStop(0.86, 'rgba(0,0,0,0)')
  g.addColorStop(1, 'rgba(0,0,0,0.35)')
  a.fillStyle = g
  a.fillRect(0, 0, W, H)
  m.fillStyle = 'rgb(0,215,0)'
  m.fillRect(0, 0, W, H)

  const both = (fn: (x: CanvasRenderingContext2D, gilt: boolean) => void) => {
    fn(a, false)
    fn(m, true)
  }
  const gilt = (x: CanvasRenderingContext2D, isMap: boolean) => (x.fillStyle = x.strokeStyle = isMap ? 'rgb(0,80,255)' : GOLD)

  // rules at head and tail
  const rule = (y: number) =>
    both((x, map) => {
      gilt(x, map)
      x.fillRect(6, y, W - 12, 3)
      x.fillRect(6, y + 8, W - 12, 1.5)
    })
  rule(H * 0.055)
  rule(H * 0.93)

  // dark title panel with a fine gilt border
  const p0 = H * 0.36
  const p1 = H * 0.86
  a.fillStyle = PANEL
  a.fillRect(10, p0, W - 20, p1 - p0)
  both((x, map) => {
    gilt(x, map)
    x.lineWidth = 2
    x.strokeRect(15, p0 + 5, W - 30, p1 - p0 - 10)
  })

  // lettering along the spine, read from head to tail
  const vertical = (text: string, from: number, to: number, style: string, maxPx: number, alpha = 1) => {
    both((x, map) => {
      x.save()
      x.translate(W / 2, (from + to) / 2)
      x.rotate(Math.PI / 2)
      const px = fitFont(x, text, style, (to - from) * 0.92, maxPx)
      x.textAlign = 'center'
      x.textBaseline = 'middle'
      gilt(x, map)
      x.globalAlpha = map ? 1 : alpha
      x.fillText(text, 0, px * 0.04)
      x.restore()
    })
  }
  vertical('AGATHA CHRISTIE', H * 0.1, H * 0.33, '500', W * 0.36)
  const words = v.title.split(' ')
  if (v.title.length > 22) {
    // two lines across the panel
    const k = Math.ceil(words.length / 2)
    const l1 = words.slice(0, k).join(' ')
    const l2 = words.slice(k).join(' ')
    both((x, map) => {
      x.save()
      x.translate(W / 2, (p0 + p1) / 2)
      x.rotate(Math.PI / 2)
      const px = Math.min(fitFont(x, l1, 'italic 500', (p1 - p0) * 0.86, W * 0.3), fitFont(x, l2, 'italic 500', (p1 - p0) * 0.86, W * 0.3))
      x.font = `italic 500 ${px}px "Cormorant Garamond", serif`
      x.textAlign = 'center'
      x.textBaseline = 'middle'
      gilt(x, map)
      x.fillText(l1, 0, -px * 0.55)
      x.fillText(l2, 0, px * 0.6)
      x.restore()
    })
  } else {
    vertical(v.title, p0 + 12, p1 - 12, 'italic 500', W * 0.42)
  }
  // a small diamond between the tail rules
  both((x, map) => {
    gilt(x, map)
    const y = H * 0.9
    x.beginPath()
    x.moveTo(W / 2, y - 7)
    x.lineTo(W / 2 + 5, y)
    x.lineTo(W / 2, y + 7)
    x.lineTo(W / 2 - 5, y)
    x.closePath()
    x.fill()
  })

  const ta = new THREE.CanvasTexture(ca)
  ta.colorSpace = THREE.SRGBColorSpace
  ta.anisotropy = 8
  const tm = new THREE.CanvasTexture(cm)
  tm.anisotropy = 8
  return { map: ta, rm: tm }
}

/** a board (cover) texture: plain cloth, with a blind frame on the front board */
function boardTexture(color: string, seed: number) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const x = c.getContext('2d')!
  x.fillStyle = color
  x.fillRect(0, 0, 256, 256)
  let s = seed * 7919 + 17
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
  for (let i = 0; i < 2600; i++) {
    x.fillStyle = `rgba(0,0,0,${rnd() * 0.12})`
    x.fillRect(rnd() * 256, rnd() * 256, 1, 2)
    x.fillStyle = `rgba(255,255,255,${rnd() * 0.045})`
    x.fillRect(rnd() * 256, rnd() * 256, 2, 1)
  }
  x.strokeStyle = 'rgba(0,0,0,0.28)'
  x.lineWidth = 2
  x.strokeRect(20, 20, 216, 216)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

const B = 0.02 // board thickness
const SQ = 0.028 // how far the boards stand proud of the pages

/** one volume standing upright, spine toward +z, resting on y = 0 */
export function ChristieVolume({ v, seed, linen }: { v: VolumeSpec; seed: number; linen: THREE.Texture }) {
  const { t, h, d } = v
  const mats = useMemo(() => {
    const st = spineTextures(v, seed)
    const spine = new THREE.MeshStandardMaterial({
      map: st.map,
      roughnessMap: st.rm,
      metalnessMap: st.rm,
      roughness: 1,
      metalness: 1,
      normalMap: linen,
      normalScale: new THREE.Vector2(0.35, 0.35),
    })
    const board = new THREE.MeshStandardMaterial({ map: boardTexture(v.color, seed), roughness: 0.84, normalMap: linen, normalScale: new THREE.Vector2(0.4, 0.4) })
    const pages = new THREE.MeshStandardMaterial({ color: '#d9ccad', roughness: 0.93 })
    return { spine, board, pages }
  }, [v, seed, linen])
  const spineGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(t / 2, t / 2, h, 24, 1, true, -Math.PI / 2, Math.PI)
    g.scale(1, 1, 0.3)
    return g
  }, [t, h])
  const zc = d / 2 - 0.03 // spine centre line
  return (
    <group>
      {[-1, 1].map((sgn) => (
        <mesh key={sgn} position={[sgn * (t / 2 - B / 2), h / 2, -0.015]} material={mats.board} castShadow receiveShadow>
          <boxGeometry args={[B, h, d - 0.03]} />
        </mesh>
      ))}
      <mesh position={[0, h / 2, -0.02 - SQ / 2]} material={mats.pages} castShadow receiveShadow>
        <boxGeometry args={[t - 2 * B, h - 2 * SQ, d - 0.06 - SQ]} />
      </mesh>
      <mesh geometry={spineGeo} position={[0, h / 2, zc]} material={mats.spine} castShadow receiveShadow />
    </group>
  )
}

/* ----------------------------------------------------------- picture light */

/** a small brass picture light over the shelf: the room's second, quieter source */
function ShelfLight({ x, y, width = 2.1, over }: { x: number; y: number; width?: number; over: [number, number, number] }) {
  const spot = useRef<THREE.SpotLight>(null!)
  const quality = useStore((s) => s.quality)
  const mats = useMemo(
    () => ({
      brass: new THREE.MeshStandardMaterial({ color: '#a47a3c', metalness: 1, roughness: 0.32 }),
      hood: new THREE.MeshStandardMaterial({ color: '#a47a3c', metalness: 1, roughness: 0.32, side: THREE.DoubleSide }),
      glow: new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffd39a', emissiveIntensity: 0.7 }),
    }),
    [],
  )
  const target = useMemo(() => new THREE.Object3D(), [])
  useEffect(() => {
    target.position.set(over[0] - x, over[1] - y, over[2])
    spot.current.target = target
  }, [target, over, x, y])
  useEffect(() => {
    const s = spot.current
    s.castShadow = quality === 'high'
    s.shadow.mapSize.set(512, 512)
    s.shadow.bias = -0.0008
    s.shadow.normalBias = 0.02
    s.shadow.map?.dispose()
    ;(s.shadow as any).map = null
  }, [quality])
  useFrame(() => {
    // the room recedes while the page is read
    spot.current.intensity = 9 * (1 - 0.55 * readingFocus())
  })
  const R = 0.075
  return (
    <group position={[x, y, 0]}>
      {/* wall plate and arm */}
      <mesh position={[0, 0, 0.02]} rotation={[Math.PI / 2, 0, 0]} material={mats.brass}>
        <cylinderGeometry args={[0.09, 0.09, 0.03, 24]} />
      </mesh>
      <mesh position={[0, 0.07, 0.42]} rotation={[Math.PI / 2 - 0.17, 0, 0]} material={mats.brass} castShadow>
        <cylinderGeometry args={[0.016, 0.016, 0.84, 10]} />
      </mesh>
      {/* the hood: a half cylinder open toward the books */}
      <group position={[0, 0.15, 0.85]}>
        <mesh rotation={[0, 0, Math.PI / 2]} material={mats.hood} castShadow>
          <cylinderGeometry args={[R, R, width, 24, 1, true, -Math.PI * 0.25, Math.PI * 1.3]} />
        </mesh>
        {[-1, 1].map((sg) => (
          <mesh key={sg} position={[(sg * width) / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.brass}>
            <cylinderGeometry args={[R, R, 0.008, 24]} />
          </mesh>
        ))}
        <mesh position={[0, -0.02, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.glow}>
          <cylinderGeometry args={[0.018, 0.018, width - 0.12, 8]} />
        </mesh>
      </group>
      <primitive object={target} />
      <spotLight ref={spot} position={[0, 0.1, 0.86]} color="#ffd29a" intensity={9} angle={1.2} penumbra={0.7} distance={5.5} decay={2} />
    </group>
  )
}

/* ----------------------------------------------------------------- shelf */

export function Bookshelf({ position, length = 5 }: { position: V3; length?: number }) {
  const wood = usePBR('wood', [length / 3.3, 0.25])
  const linen = useDataTex('linen_normal', [1, 4])
  const mats = useMemo(() => {
    const board = new THREE.MeshStandardMaterial({ map: wood.map, normalMap: wood.normalMap, roughnessMap: wood.roughnessMap, roughness: 1, color: '#bba595' })
    const iron = new THREE.MeshStandardMaterial({ color: '#26221f', metalness: 0.7, roughness: 0.5 })
    return { board, iron }
  }, [wood])
  const D = 0.82 // shelf depth
  const T = 0.1
  // the row: volumes from the left, the last one leaning on the bookend
  const row = CHRISTIE.slice(0, 12)
  const placed: { v: VolumeSpec; x: number; lean: number }[] = []
  let x = -length / 2 + 0.32
  row.forEach((v, i) => {
    const gap = 0.004 + ((i * 7) % 3) * 0.006
    placed.push({ v, x: x + v.t / 2, lean: 0 })
    x += v.t + gap
  })
  const endX = x + 0.02
  return (
    <group position={position}>
      {/* board */}
      <RoundedBox args={[length, T, D]} radius={0.025} smoothness={3} position={[0, -T / 2, D / 2]} material={mats.board} castShadow receiveShadow />
      {/* brackets: a plate on the wall and a strut under the board */}
      {[-length / 2 + 0.45, length / 2 - 0.45].map((bx) => (
        <group key={bx} position={[bx, -T, 0]}>
          <mesh position={[0, -0.32, 0.02]} material={mats.iron} castShadow>
            <boxGeometry args={[0.06, 0.64, 0.035]} />
          </mesh>
          <mesh position={[0, -0.012, D * 0.4]} material={mats.iron} castShadow>
            <boxGeometry args={[0.06, 0.024, D * 0.78]} />
          </mesh>
          <mesh position={[0, -0.25, D * 0.25]} rotation={[Math.atan2(0.5, D * 0.5), 0, 0]} material={mats.iron} castShadow>
            <boxGeometry args={[0.04, 0.024, Math.hypot(0.5, D * 0.5)]} />
          </mesh>
        </group>
      ))}
      {/* volumes, spines to the room, set a little back from the edge */}
      {placed.map((p, i) => (
        <group key={i} position={[p.x, 0, D - p.v.d / 2 - 0.06 - ((i * 5) % 3) * 0.012]}>
          <ChristieVolume v={p.v} seed={i + 1} linen={linen} />
        </group>
      ))}
      <ShelfLight x={-0.35} y={2.3} over={[-0.35, 0.6, D - 0.08]} />
      {/* bookend */}
      <group position={[endX + 0.015, 0, D / 2]}>
        <mesh position={[0, 0.55, 0]} material={mats.iron} castShadow receiveShadow>
          <boxGeometry args={[0.03, 1.1, 0.62]} />
        </mesh>
        <mesh position={[-0.22, 0.006, 0]} material={mats.iron} receiveShadow>
          <boxGeometry args={[0.44, 0.012, 0.62]} />
        </mesh>
      </group>
    </group>
  )
}

/** a few volumes of the same collection lying on the desk (centred on its position) */
export function ChristieStack({ position, rotationY = 0 }: { position: V3; rotationY?: number }) {
  const linen = useDataTex('linen_normal', [1, 4])
  const vols = [CHRISTIE[14], CHRISTIE[15], CHRISTIE[16]]
  let y = 0
  const placed = vols.map((v, i) => {
    const p = { v, y, r: [0.0, 0.07, -0.05][i] }
    y += v.t
    return p
  })
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {placed.map((p, i) => (
        // lying on its back board: thickness becomes height, the spine faces +z
        <group key={i} position={[0, p.y, 0]} rotation={[0, p.r, 0]}>
          <group rotation={[0, 0, Math.PI / 2]} position={[0, p.v.t / 2, 0]}>
            <group position={[0, -p.v.h / 2, 0]}>
              <ChristieVolume v={p.v} seed={20 + i} linen={linen} />
            </group>
          </group>
        </group>
      ))}
    </group>
  )
}

export const stackHeight = CHRISTIE[14].t + CHRISTIE[15].t + CHRISTIE[16].t
