import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame, ThreeEvent } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import gsap from 'gsap'
import { cutUrl } from '../letter/assets'
import { useStore } from '../core/store'
import { audio } from '../audio/audio'
import { notePaperTexture } from '../textures/procedural'
import { useDataTex } from '../textures/pbr'

type V3 = [number, number, number]

const interactive = () => useStore.getState().phase === 'intro'

export function useHoverCursor() {
  return {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      if (!interactive()) return
      e.stopPropagation()
      document.body.style.cursor = 'pointer'
    },
    onPointerOut: () => {
      document.body.style.cursor = ''
    },
  }
}

function lathe(points: [number, number][], seg = 64) {
  return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg)
}

/** shared metal materials with fingerprint/smudge roughness */
function useMetals() {
  const smudge = useDataTex('smudge', [1.5, 1.5])
  return useMemo(() => {
    const gold = new THREE.MeshPhysicalMaterial({ color: '#c99a4b', metalness: 1, roughness: 0.9, roughnessMap: smudge, clearcoat: 0.3, clearcoatRoughness: 0.35 })
    const iron = new THREE.MeshStandardMaterial({ color: '#36332f', metalness: 0.85, roughness: 1, roughnessMap: smudge })
    const steel = new THREE.MeshStandardMaterial({ color: '#1b1d22', metalness: 0.9, roughness: 0.35 })
    return { gold, iron, steel }
  }, [smudge])
}

/* ------------------------------------------------------------------ button */

/** A glossy black four-hole sewing button (the reference photo). */
export function SewingButton({ position, radius = 0.2, rotationY = 0 }: { position: V3; radius?: number; rotationY?: number }) {
  const g = useRef<THREE.Group>(null!)
  const geo = useMemo(() => {
    // one lathe for the dished body with a raised rim, holes cut by an extruded plate on top
    const body = lathe([[0, 0.02], [radius * 0.7, 0.03], [radius * 0.82, 0.05], [radius * 0.95, 0.075], [radius, 0.06], [radius * 0.98, 0.02], [radius * 0.9, 0.0], [0, 0.0]], 64)
    const s = new THREE.Shape()
    s.absarc(0, 0, radius * 0.72, 0, Math.PI * 2, false)
    const o = radius * 0.2
    for (const [x, y] of [[-o, -o], [o, -o], [-o, o], [o, o]]) {
      const h = new THREE.Path()
      h.absarc(x, y, radius * 0.1, 0, Math.PI * 2, true)
      s.holes.push(h)
    }
    const plate = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 3, curveSegments: 48 })
    plate.rotateX(-Math.PI / 2)
    plate.translate(0, 0.022, 0)
    return { body, plate }
  }, [radius])
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#0b0b0c', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 }), [])
  const hc = useHoverCursor()
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (!interactive()) return
    e.stopPropagation()
    audio.click()
    gsap.fromTo(g.current.rotation, { y: rotationY }, { y: rotationY + Math.PI * 0.5, duration: 0.9, ease: 'power3.out' })
  }
  return (
    <group ref={g} position={position} rotation={[0, rotationY, 0]} onClick={onClick} {...hc}>
      <mesh geometry={geo.body} material={mat} castShadow receiveShadow />
      <mesh geometry={geo.plate} material={mat} castShadow receiveShadow />
    </group>
  )
}

/* -------------------------------------------------------------------- key */

/** An old skeleton key whose bow is a four-hole button (as in the reference collage). */
export function ButtonKey({ position, rotationY = 0 }: { position: V3; rotationY?: number }) {
  const metals = useMetals()
  const geo = useMemo(() => {
    const R = 0.17
    const s = new THREE.Shape()
    s.absarc(0, 0, R, 0, Math.PI * 2, false)
    const o = R * 0.3
    for (const [x, y] of [[-o, -o], [o, -o], [-o, o], [o, o]]) {
      const h = new THREE.Path()
      h.absarc(x, y, R * 0.16, 0, Math.PI * 2, true)
      s.holes.push(h)
    }
    const bow = new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.01, bevelSegments: 3, curveSegments: 40 })
    bow.rotateX(-Math.PI / 2)
    const ring = new THREE.TorusGeometry(R, 0.018, 10, 48)
    ring.rotateX(Math.PI / 2)
    ring.translate(0, 0.013, 0)
    // bit: a flag with two notches
    const b = new THREE.Shape()
    b.moveTo(0, 0)
    b.lineTo(0.13, 0)
    b.lineTo(0.13, 0.05)
    b.lineTo(0.09, 0.05)
    b.lineTo(0.09, 0.08)
    b.lineTo(0.13, 0.08)
    b.lineTo(0.13, 0.13)
    b.lineTo(0, 0.13)
    b.closePath()
    const bit = new THREE.ExtrudeGeometry(b, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 })
    bit.rotateX(-Math.PI / 2)
    return { bow, ring, bit }
  }, [])
  const L = 0.62
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <group position={[0, 0.0, 0]}>
        <mesh geometry={geo.bow} material={metals.iron} position={[0, 0.008, 0]} castShadow receiveShadow />
        <mesh geometry={geo.ring} material={metals.iron} castShadow />
      </group>
      {/* shaft with two collars */}
      <mesh position={[0.17 + L / 2, 0.022, 0]} rotation={[0, 0, Math.PI / 2]} material={metals.iron} castShadow receiveShadow>
        <cylinderGeometry args={[0.02, 0.022, L, 16]} />
      </mesh>
      {[0.2, 0.26, 0.17 + L - 0.02].map((x, i) => (
        <mesh key={i} position={[x, 0.022, 0]} rotation={[0, 0, Math.PI / 2]} material={metals.iron} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 0.025, 16]} />
        </mesh>
      ))}
      <mesh geometry={geo.bit} material={metals.iron} position={[0.17 + L - 0.15, 0.004, 0.015]} castShadow receiveShadow />
    </group>
  )
}

/* ------------------------------------------------------------ pocket watch */

export function PocketWatch({ position, rotationY = 0 }: { position: V3; rotationY?: number }) {
  const dialTex = useTexture(cutUrl('watch'))
  const metals = useMetals()
  const g = useRef<THREE.Group>(null!)
  const sec = useRef<THREE.Mesh>(null!)
  const dialMat = useMemo(() => {
    dialTex.colorSpace = THREE.SRGBColorSpace
    // crop the painted dial out of the illustration (below its bow)
    const t = dialTex.clone()
    t.needsUpdate = true
    const img = dialTex.image as HTMLImageElement
    const aspect = img.width / img.height
    const r = 0.45
    t.repeat.set(r * 2, r * 2 * aspect)
    t.offset.set(0.5 - r, 0.355 - r * aspect)
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 })
  }, [dialTex])
  const geos = useMemo(() => {
    const R = 0.36
    const caseG = lathe([[0, 0.0], [R * 0.7, 0.004], [R * 0.93, 0.018], [R, 0.045], [R * 1.01, 0.07], [R * 0.99, 0.09], [R * 0.94, 0.1], [R * 0.9, 0.096], [R * 0.88, 0.088], [0, 0.088]], 72)
    const crystal = new THREE.SphereGeometry(R * 2.2, 48, 8, 0, Math.PI * 2, 0, Math.asin(0.88 / 2.2))
    crystal.translate(0, -R * 2.2 * Math.cos(Math.asin(0.88 / 2.2)), 0)
    const crown = new THREE.CylinderGeometry(0.045, 0.045, 0.07, 28)
    return { caseG, crystal, crown, R }
  }, [])
  const glass = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.02, transparent: true, opacity: 0.12, clearcoat: 1, envMapIntensity: 2.5, depthWrite: false }), [])
  const chain = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.014, -0.5),
      new THREE.Vector3(0.12, 0.014, -0.75),
      new THREE.Vector3(0.05, 0.014, -1.0),
      new THREE.Vector3(-0.18, 0.014, -1.12),
      new THREE.Vector3(-0.38, 0.014, -1.05),
    ])
    const n = 34
    return Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1)
      const p = curve.getPoint(t)
      const tan = curve.getTangent(t)
      const yaw = Math.atan2(tan.x, tan.z)
      return { p, yaw, alt: i % 2 }
    })
  }, [])
  const hc = useHoverCursor()
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (!interactive()) return
    e.stopPropagation()
    audio.tick(4)
  }
  useFrame((s) => {
    if (sec.current) sec.current.rotation.y = -Math.floor(s.clock.elapsedTime) * ((Math.PI * 2) / 60)
  })
  const R = geos.R
  const H = 0.088
  return (
    <group ref={g} position={position} rotation={[0, rotationY, 0]} onClick={onClick} {...hc}>
      <mesh geometry={geos.caseG} material={metals.gold} castShadow receiveShadow />
      <mesh position={[0, H + 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} material={dialMat} receiveShadow>
        <circleGeometry args={[R * 0.87, 64]} />
      </mesh>
      {/* hands */}
      <mesh position={[0.03, H + 0.004, -0.06]} rotation={[0, 0.5, 0]} material={metals.steel}>
        <boxGeometry args={[0.012, 0.003, 0.16]} />
      </mesh>
      <mesh position={[-0.05, H + 0.006, 0.02]} rotation={[0, -1.2, 0]} material={metals.steel}>
        <boxGeometry args={[0.009, 0.003, 0.22]} />
      </mesh>
      <group position={[0, H + 0.008, 0]}>
        <mesh ref={sec} material={metals.steel}>
          <boxGeometry args={[0.004, 0.002, 0.27]} />
        </mesh>
      </group>
      <mesh position={[0, H + 0.006, 0]} material={metals.gold}>
        <cylinderGeometry args={[0.012, 0.012, 0.012, 16]} />
      </mesh>
      <mesh geometry={geos.crystal} material={glass} position={[0, H + 0.006, 0]} />
      {/* crown + bow */}
      <mesh geometry={geos.crown} position={[0, 0.05, -R - 0.03]} rotation={[Math.PI / 2, 0, 0]} material={metals.gold} castShadow />
      <mesh position={[0, 0.05, -R - 0.07]} rotation={[Math.PI / 2, 0, 0]} material={metals.gold} castShadow>
        <cylinderGeometry args={[0.025, 0.03, 0.03, 16]} />
      </mesh>
      <mesh position={[0, 0.03, -R - 0.15]} rotation={[Math.PI / 2, 0, 0]} material={metals.gold} castShadow>
        <torusGeometry args={[0.075, 0.013, 10, 32]} />
      </mesh>
      {/* chain lying on the desk */}
      {chain.map((c, i) => (
        <mesh key={i} position={c.p} rotation={[c.alt ? Math.PI / 2 : 0, c.yaw, c.alt ? 0 : Math.PI / 2]} material={metals.gold} castShadow>
          <torusGeometry args={[0.022, 0.0055, 6, 14]} />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ teacup */

function checkerTexture() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 64
  const x = c.getContext('2d')!
  x.fillStyle = '#f5f2ea'
  x.fillRect(0, 0, 1024, 64)
  const s = 16
  x.fillStyle = '#1c1c20'
  for (let i = 0; i < 1024 / s; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2 === 0) x.fillRect(i * s, 16 + j * s, s, s)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

export function Teacup({ position, rotationY = 0 }: { position: V3; rotationY?: number }) {
  const g = useRef<THREE.Group>(null!)
  const metals = useMetals()
  const geo = useMemo(() => {
    // walls with thickness: outer profile up to the lip, inner back down
    const cup = lathe([[0, 0.0], [0.11, 0.0], [0.13, 0.012], [0.15, 0.03], [0.21, 0.09], [0.27, 0.2], [0.3, 0.29], [0.312, 0.335], [0.305, 0.345], [0.292, 0.335], [0.282, 0.29], [0.255, 0.2], [0.19, 0.1], [0.12, 0.06], [0.0, 0.055]], 72)
    const saucer = lathe([[0, 0.0], [0.17, 0.0], [0.19, 0.008], [0.24, 0.016], [0.42, 0.04], [0.49, 0.06], [0.5, 0.072], [0.488, 0.074], [0.41, 0.052], [0.24, 0.032], [0.15, 0.028], [0, 0.028]], 72)
    const handle = new THREE.TorusGeometry(0.085, 0.02, 12, 28, Math.PI * 1.3)
    const band = new THREE.CylinderGeometry(0.3015, 0.2865, 0.05, 72, 1, true)
    const rim = new THREE.TorusGeometry(0.305, 0.004, 8, 72)
    rim.rotateX(Math.PI / 2)
    return { cup, saucer, handle, band, rim }
  }, [])
  const mats = useMemo(() => {
    const porcelain = new THREE.MeshPhysicalMaterial({ color: '#f4f0e8', roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06, sheen: 0.2, side: THREE.DoubleSide })
    const tea = new THREE.MeshPhysicalMaterial({ color: '#3a1806', roughness: 0.02, clearcoat: 1, transmission: 0 })
    const band = new THREE.MeshPhysicalMaterial({ map: checkerTexture(), roughness: 0.16, clearcoat: 1, side: THREE.DoubleSide })
    return { porcelain, tea, band }
  }, [])
  const hc = useHoverCursor()
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (!interactive()) return
    e.stopPropagation()
    audio.clink()
    gsap.fromTo(g.current.rotation, { y: 0 }, { y: 0.25, duration: 0.8, ease: 'power2.out' })
  }
  return (
    <group position={position} rotation={[0, rotationY, 0]} onClick={onClick} {...hc}>
      <mesh geometry={geo.saucer} material={mats.porcelain} castShadow receiveShadow />
      <group ref={g} position={[0, 0.028, 0]}>
        <mesh geometry={geo.cup} material={mats.porcelain} castShadow receiveShadow />
        <mesh geometry={geo.band} material={mats.band} position={[0, 0.25, 0]} />
        <mesh geometry={geo.rim} material={metals.gold} position={[0, 0.343, 0]} />
        <mesh position={[0, 0.27, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.tea}>
          <circleGeometry args={[0.268, 48]} />
        </mesh>
        <mesh geometry={geo.handle} material={mats.porcelain} position={[0.3, 0.19, 0]} rotation={[0, 0, -Math.PI * 0.62]} castShadow />
      </group>
    </group>
  )
}

/* ------------------------------------------------------------- "Drink me" */

function tagTexture() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 128
  const x = c.getContext('2d')!
  x.fillStyle = '#e9dcbe'
  x.fillRect(0, 0, 256, 128)
  x.strokeStyle = 'rgba(120,90,50,0.45)'
  x.strokeRect(6, 6, 244, 116)
  x.fillStyle = '#2a1d16'
  x.font = '400 52px "Edu AU VIC WA NT Hand"'
  x.textAlign = 'center'
  x.fillText('Drink me', 128, 80)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function DrinkMeBottle({ position, rotationY = 0 }: { position: V3; rotationY?: number }) {
  const quality = useStore((s) => s.quality)
  const geo = useMemo(() => {
    const bottle = lathe([[0, 0], [0.2, 0], [0.235, 0.02], [0.245, 0.07], [0.245, 0.48], [0.225, 0.57], [0.12, 0.69], [0.07, 0.77], [0.068, 0.9], [0.085, 0.93], [0.082, 0.96], [0.06, 0.96], [0.055, 0.78], [0.1, 0.69], [0.215, 0.56], [0.228, 0.48], [0.228, 0.06], [0.0, 0.04]], 48)
    const liquid = lathe([[0, 0.045], [0.222, 0.045], [0.225, 0.07], [0.225, 0.34], [0, 0.34]], 40)
    return { bottle, liquid }
  }, [])
  const mats = useMemo(() => {
    const glass =
      quality === 'high'
        ? new THREE.MeshPhysicalMaterial({ color: '#dde9ee', roughness: 0.03, transmission: 1, thickness: 0.05, ior: 1.5, envMapIntensity: 1.5 })
        : new THREE.MeshPhysicalMaterial({ color: '#cfe3ee', roughness: 0.05, transparent: true, opacity: 0.28, clearcoat: 1, depthWrite: false })
    const liquid = new THREE.MeshPhysicalMaterial({ color: '#4a2470', roughness: 0.1, transparent: true, opacity: 0.88 })
    const cork = new THREE.MeshStandardMaterial({ color: '#a27648', roughness: 0.95 })
    const tag = new THREE.MeshStandardMaterial({ map: tagTexture(), roughness: 0.9, side: THREE.DoubleSide })
    const string = new THREE.MeshStandardMaterial({ color: '#a9897a', roughness: 0.9 })
    return { glass, liquid, cork, tag, string }
  }, [quality])
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh geometry={geo.liquid} material={mats.liquid} />
      <mesh geometry={geo.bottle} material={mats.glass} castShadow />
      <mesh position={[0, 0.99, 0]} material={mats.cork} castShadow>
        <cylinderGeometry args={[0.07, 0.058, 0.13, 20]} />
      </mesh>
      <mesh position={[0, 0.82, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.string}>
        <torusGeometry args={[0.074, 0.005, 6, 24]} />
      </mesh>
      <mesh position={[0.17, 0.6, 0.15]} rotation={[0.05, -0.7, -0.3]} material={mats.tag} castShadow>
        <planeGeometry args={[0.3, 0.15]} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------- cards */

function cardTexture(kind: 'spade' | 'heart' | 'queen', images: Record<string, HTMLImageElement | undefined>) {
  const W = 360
  const H = 504
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const x = c.getContext('2d')!
  x.fillStyle = '#f6f2e7'
  x.fillRect(0, 0, W, H)
  x.strokeStyle = 'rgba(0,0,0,0.2)'
  x.lineWidth = 2
  x.strokeRect(12, 12, W - 24, H - 24)
  const red = kind !== 'spade'
  x.fillStyle = red ? '#ad1219' : '#111'
  x.font = '600 58px "Cormorant Garamond", serif'
  x.textAlign = 'center'
  const label = kind === 'queen' ? 'Q' : 'A'
  const pip = kind === 'spade' ? images.club : images.heart
  const corner = (rot: boolean) => {
    x.save()
    if (rot) {
      x.translate(W, H)
      x.rotate(Math.PI)
    }
    x.fillText(label, 44, 70)
    if (pip) x.drawImage(pip, 24, 82, 40, 40)
    x.restore()
  }
  corner(false)
  corner(true)
  if (kind === 'queen' && images.queen) {
    const q = images.queen
    const h = 330
    const w = (h * q.width) / q.height
    x.save()
    x.beginPath()
    x.rect(60, 86, W - 120, H - 172)
    x.clip()
    x.fillStyle = '#efe3c8'
    x.fillRect(60, 86, W - 120, H - 172)
    x.drawImage(q, W / 2 - w / 2, H / 2 - h / 2 + 10, w, h)
    x.restore()
    x.strokeStyle = '#b8954a'
    x.lineWidth = 3
    x.strokeRect(60, 86, W - 120, H - 172)
  } else if (pip) {
    const s = 160
    x.drawImage(pip, W / 2 - s / 2, H / 2 - s / 2, s, s)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function backTexture() {
  const c = document.createElement('canvas')
  c.width = 180
  c.height = 252
  const x = c.getContext('2d')!
  x.fillStyle = '#6e1118'
  x.fillRect(0, 0, 180, 252)
  x.strokeStyle = 'rgba(255,220,170,0.3)'
  for (let i = -252; i < 252; i += 12) {
    x.beginPath()
    x.moveTo(i, 0)
    x.lineTo(i + 252, 252)
    x.moveTo(i + 252, 0)
    x.lineTo(i, 252)
    x.stroke()
  }
  x.strokeStyle = '#f6f2e7'
  x.lineWidth = 8
  x.strokeRect(4, 4, 172, 244)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function PlayingCards({ position, rotationY = 0 }: { position: V3; rotationY?: number }) {
  const [queen, heart, club] = useTexture([cutUrl('queen'), cutUrl('heart'), cutUrl('club')])
  const g = useRef<THREE.Group>(null!)
  const mats = useMemo(() => {
    const imgs = { queen: queen.image as HTMLImageElement, heart: heart.image as HTMLImageElement, club: club.image as HTMLImageElement }
    const back = new THREE.MeshStandardMaterial({ map: backTexture(), roughness: 0.5 })
    const edge = new THREE.MeshStandardMaterial({ color: '#ece6d8', roughness: 0.6 })
    const face = (k: 'spade' | 'heart' | 'queen') => new THREE.MeshPhysicalMaterial({ map: cardTexture(k, imgs), roughness: 0.4, clearcoat: 0.3, clearcoatRoughness: 0.4 })
    return { back, edge, faces: [face('spade'), face('heart'), face('queen')] }
  }, [queen, heart, club])
  const cards: { p: V3; r: number }[] = [
    { p: [-0.16, 0.003, 0.05], r: 0.32 },
    { p: [0.0, 0.0075, 0.0], r: 0.02 },
    { p: [0.18, 0.012, -0.02], r: -0.3 },
  ]
  const hc = useHoverCursor()
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (!interactive()) return
    e.stopPropagation()
    audio.pageTurn(1)
    const top = g.current.children[2]
    gsap.timeline()
      .to(top.position, { x: 0.3, duration: 0.45, ease: 'power2.out' })
      .to(top.position, { x: 0.18, duration: 0.6, ease: 'power2.inOut' }, 0.6)
  }
  return (
    <group ref={g} position={position} rotation={[0, rotationY, 0]} onClick={onClick} {...hc}>
      {cards.map((c, i) => (
        <mesh key={i} position={c.p} rotation={[0, c.r, 0]} material={[mats.edge, mats.edge, mats.faces[i], mats.back, mats.edge, mats.edge]} castShadow receiveShadow>
          <boxGeometry args={[0.63, 0.003, 0.88]} />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------- books */

/** A cloth-bound hardcover lying flat: boards, a rounded spine and an inset page block. */
/* -------------------------------------------------------------- photograph */

export function Polaroid({ position, rotation }: { position: V3; rotation: V3 }) {
  const photo = useTexture(cutUrl('doll_photo'))
  const mats = useMemo(() => {
    photo.colorSpace = THREE.SRGBColorSpace
    const frame = new THREE.MeshStandardMaterial({ color: '#efebe2', roughness: 0.75 })
    const pic = new THREE.MeshPhysicalMaterial({ map: photo, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.2 })
    return { frame, pic }
  }, [photo])
  const img = photo.image as HTMLImageElement
  const ph = 0.78
  const pw = (ph * img.width) / img.height
  return (
    <group position={position} rotation={rotation}>
      <mesh material={mats.frame} castShadow receiveShadow>
        <boxGeometry args={[pw + 0.1, ph + 0.26, 0.006]} />
      </mesh>
      <mesh position={[0, 0.07, 0.0035]} material={mats.pic}>
        <planeGeometry args={[pw, ph]} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------- loose notes */

export function LooseNote({ position, rotationY, seed, size = [1.3, 1.72] }: { position: V3; rotationY: number; seed: number; size?: [number, number] }) {
  const paperN = useDataTex('paper_normal', [2, 2])
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: notePaperTexture(seed, seed % 2 === 0), roughness: 0.92, normalMap: paperN, normalScale: new THREE.Vector2(0.2, 0.2) }), [seed, paperN])
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(size[0], size[1], 10, 10)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.pow(Math.abs(p.getX(i) / size[0]), 2) * 0.02 + Math.pow(Math.max(0, p.getY(i) / size[1]), 3) * 0.05)
    g.computeVertexNormals()
    g.rotateX(-Math.PI / 2)
    return g
  }, [size])
  return <mesh geometry={geo} material={mat} position={position} rotation={[0, rotationY, 0]} receiveShadow castShadow />
}
