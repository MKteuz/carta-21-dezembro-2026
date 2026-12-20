import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame, useThree, ThreeEvent } from '@react-three/fiber'
import { story } from '../core/story'
import { useStore } from '../core/store'
import { runtime } from '../letter/runtime'
import { usePBR, useDataTex } from '../textures/pbr'
import { createLeafGeometry, deformLeaf, makePageMaterial, LeafParams } from './pageGeometry'
import * as D from './dims'
import { Pen } from './Pen'
import { audio } from '../audio/audio'
import { resumeReading } from '../core/director'
import { justDragged } from '../core/orbit'

const { COVER_W, COVER_H, COVER_T, BLOCK_H, PAGE_W, PAGE_H, EPS, BLOCK_TOP, LEFT_TILT, ANCHOR_Y, NB_CLOSED, NB_OPEN, HINGE_OPEN_Y } = D

function roundedRectShape(w: number, h: number, r: number) {
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.lineTo(w - r, 0)
  s.quadraticCurveTo(w, 0, w, r)
  s.lineTo(w, h - r)
  s.quadraticCurveTo(w, h, w - r, h)
  s.lineTo(0, h)
  s.lineTo(0, 0)
  return s
}

/** A cover board wrapped in leather: rounded outer corners, soft bevelled edges. Lies in XZ, thickness along +Y. */
function coverGeometry() {
  const shape = roundedRectShape(COVER_W, COVER_H, 0.085)
  const bev = 0.007
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: COVER_T - bev * 2,
    bevelEnabled: true,
    bevelThickness: bev,
    bevelSize: bev,
    bevelSegments: 4,
    curveSegments: 14,
  })
  g.rotateX(Math.PI / 2)
  g.translate(0, COVER_T - bev, -COVER_H / 2)
  g.scale(1, -1, 1)
  g.translate(0, COVER_T, 0)
  const pos = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / COVER_W, pos.getZ(i) / COVER_H + 0.5)
  g.computeVertexNormals()
  return g
}

/** the rounded spine: half a tube around the page block's back (axis along z, bulging toward −x) */
function spineGeometry() {
  const g = new THREE.CylinderGeometry(0.5, 0.5, COVER_H, 24, 1, true, Math.PI, Math.PI)
  g.rotateX(Math.PI / 2)
  return g
}

function ribbonGeometry(points: THREE.Vector3[], width: number) {
  const curve = new THREE.CatmullRomCurve3(points)
  const N = 48
  const pos: number[] = []
  const idx: number[] = []
  const up = new THREE.Vector3(0, 1, 0)
  for (let i = 0; i <= N; i++) {
    const p = curve.getPoint(i / N)
    const t = curve.getTangent(i / N)
    const side = new THREE.Vector3().crossVectors(t, up).normalize().multiplyScalar(width / 2)
    pos.push(p.x - side.x, p.y - side.y, p.z - side.z, p.x + side.x, p.y + side.y, p.z + side.z)
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

export function Notebook() {
  const root = useRef<THREE.Group>(null!)
  const cover = useRef<THREE.Group>(null!)
  const band = useRef<THREE.Group>(null!)
  const spine = useRef<THREE.Mesh>(null!)
  const hover = useRef(0)
  const peel = useRef(0)
  const LEAVES = D.LEAVES
  const lastTurns = useRef<number[]>(new Array(LEAVES).fill(0))
  const gl = useThree((s) => s.gl)

  const leather = usePBR('leather', [3, 4])
  const edge = usePBR('edge', [1, 1])
  const paperN = useDataTex('paper_normal', [2.5, 3.5])
  const linenN = useDataTex('linen_normal', [1, 20])

  const mats = useMemo(() => {
    const cover = new THREE.MeshPhysicalMaterial({
      // worn black leather: visible grain, a soft warm sheen where hands have polished it
      color: '#e2dcd6',
      map: leather.map,
      normalMap: leather.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: leather.roughnessMap,
      roughness: 1.3,
      metalness: 0,
      sheen: 0.32,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color('#5c5148'),
      clearcoat: 0.06,
      clearcoatRoughness: 0.55,
    })
    // the fore-edge: many leaves of cream paper, each edge catching the light a little differently
    const blockSide = new THREE.MeshStandardMaterial({ map: edge.map, color: '#f1e6cf', normalMap: edge.normalMap, normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.95 })
    const blockTop = new THREE.MeshStandardMaterial({ color: '#efe6d2', roughness: 0.92, normalMap: paperN, normalScale: new THREE.Vector2(0.15, 0.15) })
    const elastic = new THREE.MeshStandardMaterial({ color: '#0d0d0f', roughness: 0.78, normalMap: linenN, normalScale: new THREE.Vector2(0.8, 0.8) })
    const ribbon = new THREE.MeshPhysicalMaterial({ color: '#3d0c13', roughness: 0.5, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color('#a8424f'), side: THREE.DoubleSide })
    // headbands: a bead wrapped in two threads, at head and tail of the spine
    const hc = document.createElement('canvas')
    hc.width = 8
    hc.height = 64
    const hx = hc.getContext('2d')!
    for (let i = 0; i < 16; i++) {
      hx.fillStyle = i % 2 ? '#e6dcc4' : '#141416'
      hx.fillRect(0, i * 4, 8, 4)
    }
    const ht = new THREE.CanvasTexture(hc)
    ht.colorSpace = THREE.SRGBColorSpace
    const headband = new THREE.MeshStandardMaterial({ map: ht, roughness: 0.7, normalMap: linenN, normalScale: new THREE.Vector2(0.6, 0.6) })
    return { cover, blockSide, blockTop, elastic, ribbon, headband }
  }, [leather, edge, paperN, linenN])

  const coverGeo = useMemo(() => coverGeometry(), [])
  const spineGeo = useMemo(() => spineGeometry(), [])
  const ribbonGeo = useMemo(
    () =>
      ribbonGeometry(
        [
          new THREE.Vector3(0.36, BLOCK_TOP - 0.002, 0.6),
          new THREE.Vector3(0.38, BLOCK_TOP - 0.004, PAGE_H / 2 - 0.02),
          new THREE.Vector3(0.4, BLOCK_TOP - 0.05, PAGE_H / 2 + 0.025),
          new THREE.Vector3(0.43, 0.025, PAGE_H / 2 + 0.08),
          new THREE.Vector3(0.48, 0.004, PAGE_H / 2 + 0.24),
          new THREE.Vector3(0.58, 0.003, PAGE_H / 2 + 0.38),
        ],
        0.04,
      ),
    [],
  )

  const leaves = useMemo(() => {
    const pages = runtime.pages!
    return Array.from({ length: LEAVES }, (_, i) => {
      const geo = createLeafGeometry(PAGE_W, PAGE_H)
      const mat = makePageMaterial(pages.texture(2 * i), pages.texture(2 * i + 1), paperN)
      const params: LeafParams = {
        W: PAGE_W,
        H: PAGE_H,
        anchorY: ANCHOR_Y,
        rightBase: BLOCK_TOP,
        rightOffset: (LEAVES - i) * EPS,
        hingeY: HINGE_OPEN_Y,
        leftTilt: LEFT_TILT,
        leftOffset: (i + 1) * EPS,
        lambda: 0.07,
        seed: i + 1,
      }
      deformLeaf(geo, params, 0)
      return { geo, mat, params, t: -1, lift: -1 }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paperN])

  const endpaperMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: runtime.pages!.endpaper, roughness: 0.92, normalMap: paperN, normalScale: new THREE.Vector2(0.15, 0.15) }),
    [paperN],
  )

  const tmpV = useMemo(() => new THREE.Vector3(), [])
  const prefetched = useRef(-1)

  useFrame((_, dt) => {
    // between a new layout and this notebook being rebuilt for it
    if (story.leaves !== LEAVES) return
    const st = story.state
    const phase = useStore.getState().phase
    const pages = runtime.pages!
    pages.tick()
    const o = story.open
    const reading = phase === 'reading'

    // root placement (closed on the desk → squared up for reading)
    const a = easeInOut(o.align)
    tmpV.lerpVectors(NB_CLOSED.pos, NB_OPEN.pos, a)
    root.current.position.copy(tmpV)
    root.current.rotation.y = THREE.MathUtils.lerp(NB_CLOSED.rotY, NB_OPEN.rotY, a)

    // hover in the intro: the cover lifts open a crack, as if inviting
    const hovering = useStore.getState().hoverNotebook && phase === 'intro'
    hover.current = THREE.MathUtils.damp(hover.current, hovering ? 1 : 0, 5, dt)

    // outro close: leaves lead, cover follows
    const close = st.close
    const coverClose = clamp01((close - 0.12) / 0.88)
    const coverOpen = Math.max(o.cover * (1 - easeInOut(coverClose)), hover.current * 0.04)
    const theta = coverOpen * (Math.PI + LEFT_TILT)
    cover.current.rotation.z = theta
    // once open, the cover lies under the turned leaves: it must not darken them through the
    // shadow map (their offset sample would fall below the cover's top), so it stops casting
    const coverMesh = cover.current.children[0] as THREE.Mesh
    coverMesh.castShadow = coverOpen < 0.5
    const drop = (1 - Math.cos(theta)) / (1 + Math.cos(LEFT_TILT))
    cover.current.position.y = D.HINGE_Y + (HINGE_OPEN_Y - D.HINGE_Y) * drop
    // the spine flexes flatter as the book opens
    const top = D.CLOSED_TOP + 0.002 + (HINGE_OPEN_Y + COVER_T - D.CLOSED_TOP) * drop
    spine.current.scale.set(0.05, top, 1)
    spine.current.position.set(0.008, top / 2, 0)

    // elastic band slides off the cover's edge
    const b = easeInOut(o.band)
    band.current.position.set(b * 0.36, -b * (D.CLOSED_TOP - 0.008), 0)
    band.current.rotation.z = -b * 0.02
    band.current.children.forEach((c, i) => {
      if (i > 0) c.visible = b < 0.35
    })

    // pointer peel (reading, desktop): the top page on that side lifts a few millimetres
    const settled = Math.abs(story.pos - Math.round(story.pos)) < 1e-3
    peel.current = THREE.MathUtils.damp(peel.current, reading && settled && st.close === 0 && st.pull === 0 ? story.peel : 0, 6, dt)
    const spreadNow = Math.round(st.spread)
    const peelLeaf = story.peelSide > 0 ? spreadNow : spreadNow - 1
    const canPeel = story.peelSide > 0 ? spreadNow < story.lastSpread : spreadNow > 0

    // leaves
    const center = st.turning >= 0 ? st.turning : spreadNow
    for (let i = 0; i < LEAVES; i++) {
      const L = leaves[i]
      let t = reading || phase === 'replaying' ? st.turns[i] : 0
      if (close > 0) {
        const lead = (LEAVES - i) * 0.016
        const c = clamp01((close - 0.02 - (0.16 - lead)) / 0.8)
        t = t * (1 - easeInOut(c))
      }
      // the first leaves breathe as the cover passes over them
      let fl = i < 4 ? o.flutter * (0.22 - i * 0.05) : 0
      if (canPeel && i === peelLeaf && st.turning < 0) fl += peel.current * 0.16 * story.peelSide
      if (Math.abs(t - L.t) > 1e-4 || Math.abs(fl - L.lift) > 1e-4) {
        deformLeaf(L.geo, L.params, t, fl)
        const prev = lastTurns.current[i]
        if (reading && close === 0) {
          if (prev < 0.03 && t >= 0.03) audio.pageTurn(1)
          if (prev > 0.97 && t <= 0.97) audio.pageTurn(-1)
        }
        lastTurns.current[i] = t
        L.t = t
        L.lift = fl
      }
      // textures only for leaves around the open spread; the others are hidden in the block
      const near = i >= center - 1 && i <= center + 1
      const front = near ? pages.texture(2 * i) : pages.blank.recto
      const back = near ? pages.texture(2 * i + 1) : pages.blank.verso
      if (L.mat.map !== front) L.mat.map = front
      if (L.mat.userData.uniforms.mapBack.value !== back) L.mat.userData.uniforms.mapBack.value = back
    }

    // prepare the next spread's pages ahead of time, so a turn never waits for them
    if (reading && settled && prefetched.current !== spreadNow) {
      prefetched.current = spreadNow
      const ahead = [2 * (spreadNow + 1), 2 * (spreadNow + 1) + 1, 2 * (spreadNow - 2), 2 * (spreadNow - 2) + 1]
      window.setTimeout(() => {
        for (const f of ahead) if (f >= 0) gl.initTexture(pages.texture(f) as THREE.Texture)
      }, 60)
    }
  })

  const onOver = (e: ThreeEvent<PointerEvent>) => {
    const st = useStore.getState()
    if (st.phase !== 'intro' && !(st.phase === 'reading' && st.overview)) return
    e.stopPropagation()
    useStore.getState().set({ hoverNotebook: true })
    document.body.style.cursor = 'pointer'
  }
  const onOut = () => {
    useStore.getState().set({ hoverNotebook: false })
    document.body.style.cursor = ''
  }
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    const st = useStore.getState()
    // the end of a drag around the room is not a click on the book
    if (justDragged()) return
    if (st.phase === 'reading' && st.overview) {
      e.stopPropagation()
      resumeReading()
      return
    }
    if (st.phase !== 'intro') return
    e.stopPropagation()
    document.body.style.cursor = ''
    window.dispatchEvent(new CustomEvent('book:open'))
  }

  const blockW = PAGE_W - 0.012
  return (
    <group ref={root} name="notebook">
      <group onPointerOver={onOver} onPointerOut={onOut} onClick={onClick}>
        {/* back cover */}
        <mesh geometry={coverGeo} material={mats.cover} castShadow receiveShadow />
        {/* spine */}
        <mesh ref={spine} geometry={spineGeo} material={mats.cover} castShadow receiveShadow />
        {/* page block */}
        <mesh
          position={[0.012 + blockW / 2, COVER_T + BLOCK_H / 2, 0]}
          material={[mats.blockSide, mats.blockSide, mats.blockTop, mats.blockTop, mats.blockSide, mats.blockSide]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[blockW, BLOCK_H, PAGE_H - 0.008]} />
        </mesh>
        {[-1, 1].map((sg) => (
          <mesh key={sg} position={[0.016, COVER_T + BLOCK_H / 2, sg * (PAGE_H / 2 - 0.006)]} material={mats.headband}>
            <cylinderGeometry args={[0.011, 0.011, BLOCK_H - 0.004, 10, 1]} />
          </mesh>
        ))}
        <mesh geometry={ribbonGeo} material={mats.ribbon} castShadow receiveShadow />
        {/* leaves */}
        {leaves.map((L, i) => (
          <mesh key={i} geometry={L.geo} material={L.mat} castShadow receiveShadow frustumCulled={false} />
        ))}
        {/* front cover (hinged at the spine) */}
        <group ref={cover} position={[0, D.HINGE_Y, 0]}>
          <mesh geometry={coverGeo} material={mats.cover} castShadow receiveShadow />
          <mesh position={[COVER_W / 2 - 0.006, -0.0008, 0]} rotation={[Math.PI / 2, 0, Math.PI]} material={endpaperMat} receiveShadow>
            <planeGeometry args={[COVER_W - 0.04, COVER_H - 0.04]} />
          </mesh>
        </group>
        {/* elastic closure */}
        <group ref={band}>
          <mesh position={[COVER_W - 0.16, D.CLOSED_TOP + 0.003, 0]} material={mats.elastic} castShadow>
            <boxGeometry args={[0.042, 0.005, COVER_H + 0.012]} />
          </mesh>
          <mesh position={[COVER_W - 0.16, D.CLOSED_TOP / 2, COVER_H / 2 + 0.003]} material={mats.elastic}>
            <boxGeometry args={[0.042, D.CLOSED_TOP + 0.006, 0.005]} />
          </mesh>
          <mesh position={[COVER_W - 0.16, D.CLOSED_TOP / 2, -COVER_H / 2 - 0.003]} material={mats.elastic}>
            <boxGeometry args={[0.042, D.CLOSED_TOP + 0.006, 0.005]} />
          </mesh>
        </group>
      </group>
      <Pen />
    </group>
  )
}
