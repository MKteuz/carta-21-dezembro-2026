import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { story } from '../core/story'
import { useStore } from '../core/store'
import { NB_OPEN, LEFT_TILT } from './dims'

/**
 * A quiet camera: a slow approach in the intro, a measured move over the notebook,
 * then it holds still while reading (only the faintest response to the pointer),
 * and steps back to reveal the room at the end.
 */
interface Pose {
  pos: THREE.Vector3
  target: THREE.Vector3
  fov: number
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const smooth = (t: number) => t * t * (3 - 2 * t)

function fitDistance(w: number, h: number, fov: number, aspect: number) {
  const t = Math.tan(THREE.MathUtils.degToRad(fov) / 2)
  return Math.max(h / 2 / t, w / 2 / (t * aspect))
}

function makePose(target: THREE.Vector3, dir: THREE.Vector3, dist: number, fov: number, out: Pose) {
  out.target.copy(target)
  out.pos.copy(dir).normalize().multiplyScalar(dist).add(target)
  out.fov = fov
  return out
}

function lerpPose(a: Pose, b: Pose, k: number, out: Pose) {
  out.pos.lerpVectors(a.pos, b.pos, k)
  out.target.lerpVectors(a.target, b.target, k)
  out.fov = a.fov + (b.fov - a.fov) * k
  return out
}

const newPose = (): Pose => ({ pos: new THREE.Vector3(), target: new THREE.Vector3(), fov: 36 })

/** where the camera is looking, exported for depth of field */
export const focus = { point: new THREE.Vector3(0, 0.2, 0.7), distance: 6 }

export function CameraRig() {
  const { camera, size } = useThree()
  const P = useMemo(
    () => ({ introA: newPose(), introB: newPose(), read: newPose(), outro: newPose(), room: newPose(), out: newPose(), cur: newPose(), openFrom: newPose() }),
    [],
  )
  const init = useRef(false)
  const capturedOpen = useRef(false)
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const dir = useMemo(() => new THREE.Vector3(), [])

  useFrame((state, dt) => {
    const aspect = size.width / size.height
    const portrait = aspect < 0.95
    const st = story.state
    const phase = useStore.getState().phase
    const now = state.clock.elapsedTime

    // ---------- intro: from the room toward the desk
    const fovI = portrait ? 46 : 32
    const wideW = portrait ? 5.0 : 8.6
    const dB = fitDistance(wideW, 4.2, fovI, aspect)
    makePose(tmp.set(portrait ? -0.2 : -0.25, 0.7, -0.15), dir.set(0.06, 0.52, 1), dB, fovI, P.introB)
    makePose(tmp.set(-0.6, 2.2, -1.2), dir.set(0.1, 0.32, 1), dB * 1.6, fovI, P.introA)

    // ---------- reading: the spread (or one page on a phone), seen from just in front
    const fovR = portrait ? 38 : 30
    const readW = portrait ? 1.53 : 3.24
    const readH = portrait ? 2.24 : 2.34
    const dR = fitDistance(readW, readH, fovR, aspect)
    const leftC = -0.74 * Math.cos(LEFT_TILT)
    const rightC = 0.74
    let x = NB_OPEN.pos.x
    if (story.mobileTrack) x += leftC + (rightC - leftC) * smooth(st.side)
    if (story.halves) {
      // a phone held sideways: the page large, half of it at a time (with an overlap)
      const hView = 1.3
      const dH = fitDistance(0.5, hView, fovR, aspect)
      const zc = NB_OPEN.pos.z + 0.02 + (smooth(st.half) - 0.5) * 0.84
      makePose(tmp.set(x, 0.1, zc), dir.set(0, 0.94, 0.3), dH, fovR, P.read)
    } else makePose(tmp.set(x, 0.1, NB_OPEN.pos.z + 0.02), dir.set(0, 0.94, portrait ? 0.26 : 0.36), dR, fovR, P.read)

    // ---------- outro: step back, the room returns
    makePose(tmp.set(0.0, portrait ? 0.35 : 0.55, portrait ? 0.35 : 0.05), dir.set(-0.05, portrait ? 0.9 : 0.62, 1), dB * 1.02, fovI, P.outro)

    // ---------- the X: step back to see the room (shelf, prints, the open book on the desk)
    // (framing solved so the whole shelf top and the whole open book stay in view)
    const fovRoom = portrait ? 44 : 34
    const dRoom = portrait ? fitDistance(4.22, 9.13, fovRoom, aspect) : fitDistance(9.1, 5.7, fovRoom, aspect)
    if (portrait) makePose(tmp.set(0.3, 2.5, -0.9), dir.set(0, 0.675, 1), dRoom, fovRoom, P.room)
    else makePose(tmp.set(0.5, 1.4, -0.9), dir.set(0, 0.15, 1), dRoom, fovRoom, P.room)

    // ---------- choose
    if (phase === 'intro' && story.introStart < 0) story.introStart = now
    if (phase === 'intro' || phase === 'loading' || phase === 'replaying') {
      const k = ease(Math.min(1, Math.max(0, (now - Math.max(0, story.introStart)) / 11)))
      lerpPose(P.introA, P.introB, phase === 'loading' ? 0 : k, P.out)
      // the faintest breathing, like a camera on a slider
      P.out.pos.x += Math.sin(now * 0.17) * 0.045
      P.out.pos.y += Math.sin(now * 0.13) * 0.025
      capturedOpen.current = false
    } else if (phase === 'opening') {
      if (!capturedOpen.current) {
        P.openFrom.pos.copy(P.cur.pos)
        P.openFrom.target.copy(P.cur.target)
        P.openFrom.fov = P.cur.fov
        capturedOpen.current = true
      }
      const k = story.open.camera
      lerpPose(P.openFrom, P.read, k, P.out)
      P.out.pos.y += Math.sin(k * Math.PI) * 0.35
    } else {
      const pull = smooth(st.pull)
      lerpPose(P.read, P.outro, pull, P.out)
      // the X steps back into the room; the book stays open on the page being read
      const view = smooth(story.open.view)
      if (view > 0) lerpPose(P.out, P.room, view, P.out)
      if (st.dedication > 0) {
        const d = smooth(st.dedication)
        P.out.pos.y += d * 0.35
        P.out.pos.z += d * 0.6
        P.out.target.y += d * 0.2
      }
    }

    // inspection hook for automated close-up checks (never set by the experience itself)
    const ov = (window as any).__camOverride
    if (ov) {
      P.out.pos.set(ov.pos[0], ov.pos[1], ov.pos[2])
      P.out.target.set(ov.target[0], ov.target[1], ov.target[2])
      P.out.fov = ov.fov ?? P.out.fov
    }

    // pointer parallax: a hint of depth in the room, almost none while reading
    const readingCalm = phase === 'reading' && st.pull < 0.5 && story.open.view < 0.5
    const par = readingCalm ? 0.015 : 0.12
    P.out.pos.x += story.pointer.x * par
    P.out.pos.y += story.pointer.y * par * 0.5

    if (!init.current) {
      P.cur.pos.copy(P.out.pos)
      P.cur.target.copy(P.out.target)
      P.cur.fov = P.out.fov
      init.current = true
    }
    const lam = phase === 'opening' ? 10 : readingCalm ? 5 : 2.6
    P.cur.pos.x = THREE.MathUtils.damp(P.cur.pos.x, P.out.pos.x, lam, dt)
    P.cur.pos.y = THREE.MathUtils.damp(P.cur.pos.y, P.out.pos.y, lam, dt)
    P.cur.pos.z = THREE.MathUtils.damp(P.cur.pos.z, P.out.pos.z, lam, dt)
    P.cur.target.x = THREE.MathUtils.damp(P.cur.target.x, P.out.target.x, lam, dt)
    P.cur.target.y = THREE.MathUtils.damp(P.cur.target.y, P.out.target.y, lam, dt)
    P.cur.target.z = THREE.MathUtils.damp(P.cur.target.z, P.out.target.z, lam, dt)
    P.cur.fov = THREE.MathUtils.damp(P.cur.fov, P.out.fov, lam, dt)

    const cam = camera as THREE.PerspectiveCamera
    cam.position.copy(P.cur.pos)
    cam.lookAt(P.cur.target)
    if (Math.abs(cam.fov - P.cur.fov) > 0.01) {
      cam.fov = P.cur.fov
      cam.updateProjectionMatrix()
    }
    focus.point.copy(P.cur.target)
    focus.distance = P.cur.pos.distanceTo(P.cur.target)
  })
  return null
}
