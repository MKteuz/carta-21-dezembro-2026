import * as THREE from 'three'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, PerformanceMonitor, AdaptiveDpr } from '@react-three/drei'
import { useStore } from '../core/store'
import { story, readingFocus } from '../core/story'
import { runtime } from '../letter/runtime'
import { Room, WINDOW } from './Room'
import { Bedroom } from './Bedroom'
import { Notebook } from './Notebook'
import { Lamp } from './Lamp'
import { Daisies } from './Daisies'
import { CameraRig } from './CameraRig'
import { Effects } from './Effects'
import { PocketWatch, Teacup, ButtonKey, DrinkMeBottle, PlayingCards, Polaroid } from './Props'
import { ChristieStack } from './Bookshelf'
import { NB_CLOSED } from './dims'

/**
 * Lighting plan (one shadow-casting source, so shadows never disagree):
 *  - key: the desk lamp (spot, shadows) — lives in <Lamp/>
 *  - moonlight: cool directional from the window, no shadow, low; gives the cool/warm split
 *  - bounce: a warm, wide point light where the lamp's pool would reflect off the desk and wall
 *  - sky/ground hemisphere: a whisper of ambient so blacks are not dead
 *  - ceiling fill + the floor lamp (in <Bedroom/>): the room stays legible around the desk
 *  - IBL: soft Lightformer environment for reflections on varnish, glass, metal and leather
 */
function Lights() {
  const hemi = useRef<THREE.HemisphereLight>(null!)
  const moon = useRef<THREE.DirectionalLight>(null!)
  const bounce = useRef<THREE.PointLight>(null!)
  const fill = useRef<THREE.PointLight>(null!)
  const scene = useThree((s) => s.scene)
  const cx = (WINDOW.x0 + WINDOW.x1) / 2
  const cy = (WINDOW.y0 + WINDOW.y1) / 2
  useFrame(() => {
    // while reading, the room recedes a little and the lamp carries the page
    const dim = readingFocus()
    const k = 1 - 0.45 * dim
    hemi.current.intensity = 2.0 * k
    moon.current.intensity = 0.8 * k
    bounce.current.intensity = 2.4 * (1 - 0.25 * dim)
    fill.current.intensity = 70 * (1 - 0.5 * dim)
    ;(scene as any).environmentIntensity = 0.6 * (1 - 0.3 * dim)
  })
  return (
    <>
      <hemisphereLight ref={hemi} args={['#7d86a0', '#4a3020', 0.5]} />
      <directionalLight ref={moon} position={[cx, cy, -3.2]} target-position={[0.5, 0, 1]} color="#9cb4e8" intensity={0.55} />
      <pointLight ref={bounce} position={[-0.8, 1.2, -0.6]} color="#ffc694" intensity={2.4} decay={2} distance={9} />
      {/* the light of both lamps bouncing off the ceiling: a soft, warm fill so the room never goes black */}
      <pointLight ref={fill} position={[2.5, 15.5, 11]} color="#ffd2a6" intensity={70} decay={2} distance={0} />
    </>
  )
}

function DeskObjects() {
  return (
    <group>
      <Lamp base={[-3.6, 0, -1.9]} aim={[0.1, 0, 0.6]} />
      <Daisies position={[2.55, 0, -0.9]} />
      <Teacup position={[2.75, 0, 1.7]} rotationY={-0.6} />
      <PocketWatch position={[-2.45, 0, 0.45]} rotationY={0.5} />
      <PlayingCards position={[-2.6, 0, 1.85]} rotationY={-0.35} />
      <ButtonKey position={[-1.55, 0, 2.3]} rotationY={-1.15} />
      <DrinkMeBottle position={[-2.75, 0, -1.25]} rotationY={0.4} />
      <ChristieStack position={[4.4, 0, -1.8]} rotationY={-0.22} />
      <Polaroid position={[3.75, 0.5, -0.9]} rotation={[-0.32, -0.42, 0.04]} />
    </group>
  )
}

function Scene() {
  // the notebook is rebuilt when the letter is laid out again for another screen
  const layoutVersion = useStore((s) => s.layoutVersion)
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    runtime.pages?.setAnisotropy(gl.capabilities.getMaxAnisotropy())
  }, [gl])
  return (
    <>
      <color attach="background" args={['#08090d']} />
      <fog attach="fog" args={['#0a0b10', 45, 110]} />
      <Lights />
      <Environment resolution={128} frames={1}>
        {/* what a varnished desk, a leather cover or a glass would actually reflect in this room:
            the lamp (small and hot), the window (tall and cool), and almost nothing else */}
        <Lightformer form="circle" intensity={6} color="#ffd8a8" position={[-1.75, 3.85, -0.95]} scale={0.5} target={[0, 0, 0.6]} />
        <Lightformer form="rect" intensity={0.45} color="#8798c8" position={[-6, 4.6, -3.3]} scale={[3.3, 7, 1]} />
        <Lightformer form="rect" intensity={0.06} color="#ffe6cc" position={[0, 7, 0]} rotation-x={Math.PI / 2} scale={[14, 10, 1]} />
        <Lightformer form="rect" intensity={0.05} color="#ffd9b0" position={[3, 2.5, 7]} scale={[10, 4, 1]} />
      </Environment>
      <Room />
      <Bedroom />
      <DeskObjects />
      <Notebook key={layoutVersion} />
      <CameraRig />
      <Effects />
    </>
  )
}

function Compiler() {
  const { gl, scene, camera } = useThree()
  const done = useRef(false)
  useFrame(() => {
    if (done.current) return
    done.current = true
    gl.compile(scene, camera)
    requestAnimationFrame(() => requestAnimationFrame(() => useStore.getState().set({ ready: true })))
  })
  return null
}

function PointerTracker() {
  useEffect(() => {
    const on = (e: PointerEvent) => {
      story.pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      story.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('pointermove', on, { passive: true })
    return () => window.removeEventListener('pointermove', on)
  }, [])
  return null
}

/** Projects the notebook's position to screen space for the in-world hint. */
function HintProjector() {
  const { camera, size } = useThree()
  const v = useMemo(() => new THREE.Vector3(), [])
  const last = useRef({ x: 0, y: 0 })
  useFrame(() => {
    const s = useStore.getState()
    if (s.phase !== 'intro') return
    // just beyond the far edge of the closed notebook: the ↓ points down at it
    v.set(NB_CLOSED.pos.x + 0.76, 0.16, NB_CLOSED.pos.z - 1.12).project(camera)
    const x = (v.x * 0.5 + 0.5) * size.width
    const y = (-v.y * 0.5 + 0.5) * size.height
    if (Math.abs(x - last.current.x) > 0.5 || Math.abs(y - last.current.y) > 0.5) {
      last.current = { x, y }
      s.set({ hintPos: { x, y, visible: true } })
    }
  })
  return null
}

export function Experience() {
  const quality = useStore((s) => s.quality)
  const setQuality = useStore((s) => s.setQuality)
  const dpr: [number, number] = quality === 'high' ? [1, 2] : quality === 'medium' ? [1, 1.5] : [0.75, 1]
  return (
    <div className="canvas-wrap">
      <Canvas
        shadows={{ type: THREE.PCFSoftShadowMap }}
        dpr={dpr}
        gl={{ antialias: quality === 'low', powerPreference: 'high-performance', alpha: false, stencil: false }}
        camera={{ fov: 34, near: 0.05, far: 80, position: [2, 6, 18] }}
        onCreated={({ gl }) => {
          // with the composer the tone mapping happens in the last effect pass
          gl.toneMapping = quality === 'low' ? THREE.AgXToneMapping : THREE.NoToneMapping
          gl.toneMappingExposure = 1
        }}
      >
        <PerformanceMonitor
          flipflops={2}
          onDecline={() => {
            const q = useStore.getState().quality
            if (q === 'high') setQuality('medium')
            else if (q === 'medium') setQuality('low')
          }}
        />
        <AdaptiveDpr pixelated={false} />
        <PointerTracker />
        <Suspense fallback={null}>
          <Scene />
          <Compiler />
          <HintProjector />
        </Suspense>
      </Canvas>
    </div>
  )
}
