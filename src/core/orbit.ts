import { useStore } from './store'
import { story } from './story'

/**
 * Looking around the room: a drag turns the view around what the camera looks at,
 * the wheel or a pinch moves it closer or farther. Everything is bounded (a few tens of
 * degrees, a range of distances, and the walls), eased, and drifts gently back when
 * the camera has a job to do (opening the book, reading).
 *
 * The values here are offsets applied by the CameraRig on top of its composed pose.
 */
export const orbit = {
  yaw: 0,
  pitch: 0,
  zoom: 0, // log of the distance factor (negative: closer)
  tYaw: 0,
  tPitch: 0,
  tZoom: 0,
  /** time of the last drag that moved (so a click at the end of a drag is not a tap) */
  lastDrag: 0,
}

export const ORBIT_LIMITS = {
  yaw: [-0.85, 0.85] as const,
  pitch: [-0.2, 0.32] as const,
  zoom: [-1.05, 0.28] as const,
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/** the room can be looked at: in the intro, and in the overview (the X) */
export function orbitActive() {
  const s = useStore.getState()
  if (s.phase === 'intro') return true
  return s.phase === 'reading' && s.overview && story.open.view > 0.5
}

export function resetOrbit(hard = false) {
  orbit.tYaw = orbit.tPitch = orbit.tZoom = 0
  if (hard) orbit.yaw = orbit.pitch = orbit.zoom = 0
}

function isUI(el: EventTarget | null) {
  return !!(el as HTMLElement)?.closest?.('button, input, a, .sound, .nav')
}

const pts = new Map<number, { x: number; y: number }>()
let pinch0 = 0
let zoom0 = 0
let moved = false
let downAt = { x: 0, y: 0 }

/** zooming in past the closest point "goes in": opens the book, or returns to the page */
let pushIn = 0
let onPushIn: (() => void) | null = null
export function setPushInHandler(fn: () => void) {
  onPushIn = fn
}

function addZoom(dz: number) {
  const [lo, hi] = ORBIT_LIMITS.zoom
  const want = orbit.tZoom + dz
  if (want < lo) {
    orbit.tZoom = lo
    // only count when the camera has actually arrived close
    if (orbit.zoom < lo + 0.12) {
      pushIn += lo - want
      if (pushIn > 0.6) {
        pushIn = 0
        onPushIn?.()
      }
    }
  } else {
    pushIn = Math.max(0, pushIn - Math.abs(dz) * 0.5)
    orbit.tZoom = clamp(want, lo, hi)
  }
}

function onDown(e: PointerEvent) {
  if (!orbitActive() || isUI(e.target)) return
  pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (pts.size === 1) {
    moved = false
    downAt = { x: e.clientX, y: e.clientY }
  }
  if (pts.size === 2) {
    const [a, b] = [...pts.values()]
    pinch0 = Math.hypot(a.x - b.x, a.y - b.y)
    zoom0 = orbit.tZoom
  }
}

function onMove(e: PointerEvent) {
  const p = pts.get(e.pointerId)
  if (!p) return
  if (!orbitActive()) {
    pts.clear()
    return
  }
  const dx = e.clientX - p.x
  const dy = e.clientY - p.y
  p.x = e.clientX
  p.y = e.clientY
  if (pts.size >= 2) {
    const [a, b] = [...pts.values()]
    const d = Math.hypot(a.x - b.x, a.y - b.y)
    if (pinch0 > 0) {
      const target = zoom0 - Math.log(d / pinch0) * 1.1
      addZoom(target - orbit.tZoom)
    }
    moved = true
    orbit.lastDrag = performance.now()
    return
  }
  if (!moved && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 7) return
  moved = true
  orbit.lastDrag = performance.now()
  document.documentElement.classList.add('is-orbiting')
  if (!useStore.getState().looked) useStore.getState().set({ looked: true })
  // a full drag across the screen turns about 100 degrees
  const k = 1.75 / Math.max(320, window.innerWidth)
  orbit.tYaw = clamp(orbit.tYaw - dx * k, ...ORBIT_LIMITS.yaw)
  orbit.tPitch = clamp(orbit.tPitch + dy * k * 0.8, ...ORBIT_LIMITS.pitch)
}

function onUp(e: PointerEvent) {
  if (!pts.has(e.pointerId)) return
  pts.delete(e.pointerId)
  if (pts.size < 2) pinch0 = 0
  if (pts.size === 0) document.documentElement.classList.remove('is-orbiting')
}

function onWheel(e: WheelEvent) {
  if (!orbitActive()) return
  e.preventDefault()
  e.stopImmediatePropagation()
  const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1
  // scrolling down moves forward, into the room (the same direction as reading on)
  addZoom(-e.deltaY * unit * 0.0016)
}

/** true right after a drag, so the click that ends it is not taken as a tap */
export function justDragged() {
  return moved && performance.now() - orbit.lastDrag < 350
}

export function initOrbit() {
  window.addEventListener('pointerdown', onDown)
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
  // registered before the reading handlers: in the room the wheel belongs to the camera
  window.addEventListener('wheel', onWheel, { passive: false })
}
