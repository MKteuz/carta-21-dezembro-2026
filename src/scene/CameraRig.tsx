import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { story } from '../core/story'
import { useStore } from '../core/store'
import { NB_OPEN, LEFT_TILT } from './dims'
import { ROOM } from './Bedroom'
import { orbit, orbitActive } from '../core/orbit'

/**
 * A quiet camera. The intro is an establishing shot of the whole room from the doorway
 * corner that settles, slowly, into a resting three-quarter view where the desk, the
 * bed, the window and the book read together. From there (and from the X while reading)
 * the visitor can look around within natural limits. Opening the book is a measured
 * move over the desk; while reading it holds still; at the end it steps back into the room.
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

function setPose(out: Pose, px: number, py: number, pz: number, tx: number, ty: number, tz: number, fov: number) {
  out.pos.set(px, py, pz)
  out.target.set(tx, ty, tz)
  out.fov = fov
  return out
}

const sph = new THREE.Spherical()
const off = new THREE.Vector3()
/** turn a pose around its target by the visitor's orbit, then keep the lens inside the room */
function orbitPose(p: Pose, out: Pose) {
  off.subVectors(p.pos, p.target)
  sph.setFromVector3(off)
  sph.theta += orbit.yaw
  sph.phi = THREE.MathUtils.clamp(sph.phi - orbit.pitch, 0.2, 1.45)
  sph.radius *= Math.exp(orbit.zoom)
  off.setFromSpherical(sph)
  out.target.copy(p.target)
  out.pos.copy(p.target).add(off)
  out.fov = p.fov
  keepInRoom(out.pos)
  return out
}

/** never through a wall, the ceiling, the desk or the bed */
function keepInRoom(v: THREE.Vector3) {
  const m = 0.9
  v.x = THREE.MathUtils.clamp(v.x, ROOM.x0 + m, ROOM.x1 - m)
  v.y = THREE.MathUtils.clamp(v.y, ROOM.y0 + 2.5, ROOM.y1 - m)
  v.z = THREE.MathUtils.clamp(v.z, ROOM.z0 + m, ROOM.z1 - m)
  if (v.x > -7.2 && v.x < 7.2 && v.z < 3.9) v.y = Math.max(v.y, 0.9)
  if (v.x > 6.8 && v.z < 17.5) v.y = Math.max(v.y, -0.4)
}

/** where the camera is looking, exported for depth of field */
export const focus = { point: new THREE.Vector3(0, 0.2, 0.7), distance: 6 }

export function CameraRig() {
  const { camera, size } = useThree()
  const P = useMemo(
    () => ({ introA: newPose(), rest: newPose(), read: newPose(), outro: newPose(), room: newPose(), out: newPose(), cur: newPose(), openFrom: newPose(), orb: newPose() }),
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

    // ---------- the room. Positions are in the room (1 unit = 10 cm); a wide screen sees
    // the room across, a phone held upright sees a tall slice of it and can look around.
    const far = portrait ? 1 : Math.max(1, 1.55 / aspect)
    if (portrait) {
      setPose(P.introA, 9.5, 15.0, 26.8, 1.6, -3.0, 5.0, 66)
      setPose(P.rest, 2.8, 9.4, 23.0, -0.3, -1.9, 2.0, 58)
    } else {
      setPose(P.introA, 13.8, 15.2, 26.8, 2.2, -3.4, 5.5, 56)
      setPose(P.rest, 6.8, 9.2, 22.4, 0.9, -1.9, 1.9, 46)
    }
    for (const p of [P.introA, P.rest]) p.pos.sub(p.target).multiplyScalar(far).add(p.target)
    // the X: the same resting view, looking at the open book
    P.room.pos.copy(P.rest.pos)
    P.room.target.set(0.2, -0.9, 0.9)
    P.room.fov = P.rest.fov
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

    // ---------- outro: step back into the room, a little higher, so the closing line sits over the wall
    P.outro.pos.copy(P.rest.pos).add(tmp.set(0, 1.6, 0.6))
    P.outro.target.set(0.2, -0.4, 0.6)
    P.outro.fov = P.rest.fov

    // ---------- choose
    if (phase === 'intro' && story.introStart < 0) story.introStart = now
    if (phase === 'intro' || phase === 'loading' || phase === 'replaying') {
      // a slow dolly from the doorway to the resting view
      const k = ease(Math.min(1, Math.max(0, (now - Math.max(0, story.introStart)) / 12)))
      lerpPose(P.introA, P.rest, phase === 'loading' ? 0 : k, P.out)
      // the faintest breathing, like a camera on a slider
      P.out.pos.x += Math.sin(now * 0.17) * 0.12
      P.out.pos.y += Math.sin(now * 0.13) * 0.06
      if (phase === 'intro') orbitPose(P.out, P.out)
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
      if (view > 0) lerpPose(P.out, orbitPose(P.room, P.orb), view, P.out)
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
    // the visitor's look-around, eased (and relaxing back when the room is not being explored)
    const oa = orbitActive()
    if (!oa) orbit.tYaw = orbit.tPitch = orbit.tZoom = 0
    const ol = oa ? 6 : 1.6
    orbit.yaw = THREE.MathUtils.damp(orbit.yaw, orbit.tYaw, ol, dt)
    orbit.pitch = THREE.MathUtils.damp(orbit.pitch, orbit.tPitch, ol, dt)
    orbit.zoom = THREE.MathUtils.damp(orbit.zoom, orbit.tZoom, ol * 0.8, dt)

    const lam = phase === 'opening' ? 10 : readingCalm ? 5 : oa ? 4 : 2.6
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
