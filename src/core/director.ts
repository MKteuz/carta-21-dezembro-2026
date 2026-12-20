import gsap from 'gsap'
import { story, evaluate, buildTrack, endStop, wantsHalves } from './story'
import { useStore, isMobile } from './store'
import { audio } from '../audio/audio'
import { initOrbit, setPushInHandler, resetOrbit, justDragged } from './orbit'

/**
 * Directs the experience: intro timers, the opening of the notebook, and reading
 * (turning pages with the wheel, keys, a drag or a tap). Nothing turns by itself.
 */

let introTimers: number[] = []
let tween: gsap.core.Tween | null = null

const DUR = { turn: 1.35, pan: 0.75, scroll: 0.7, outro: 6.2, outroBack: 3.2 }

function segDuration(i: number, forward: boolean) {
  const seg = story.track[i]
  if (!seg) return 0
  if (seg.type === 'turn') return DUR.turn
  if (seg.type === 'pan') return DUR.pan
  if (seg.type === 'scroll') return DUR.scroll
  return forward ? DUR.outro : DUR.outroBack
}

function syncStore() {
  const s = useStore.getState()
  const st = story.state
  const ded = Math.round(st.dedication * 40) / 40
  const finished = st.dedication > 0.97
  const stop = Math.round(story.pos)
  const patch: any = {}
  if (ded !== s.dedication) patch.dedication = ded
  if (finished !== s.finished) patch.finished = finished
  if (stop !== s.stop) patch.stop = stop
  if (story.track.length !== s.stops) patch.stops = story.track.length
  if (Object.keys(patch).length) s.set(patch)
}

/** called every frame before the scene updates */
export function tickStory() {
  if (useStore.getState().phase !== 'reading') return
  evaluate(story.pos)
  syncStore()
}

/** move to a stop, animating through every segment in between */
export function goTo(stop: number, opts: { fromDrag?: boolean } = {}) {
  const max = endStop()
  stop = Math.max(0, Math.min(max, stop))
  const from = story.pos
  if (Math.abs(stop - from) < 1e-4) return
  story.target = stop
  if (!useStore.getState().interacted) useStore.getState().set({ interacted: true })
  const forward = stop > from
  // duration: the remaining part of each segment crossed
  let d = 0
  const a = Math.min(from, stop)
  const b = Math.max(from, stop)
  for (let i = Math.floor(a); i < Math.ceil(b); i++) {
    const lo = Math.max(a, i)
    const hi = Math.min(b, i + 1)
    d += (hi - lo) * segDuration(i, forward)
  }
  // when several pages are skipped, don't take forever
  d = Math.min(d, 1.1 + Math.abs(stop - from) * 0.55)
  if (b - a > 1.5) d = Math.max(d * 0.7, 0.9)
  tween?.kill()
  const outro = story.track[Math.floor(a)]?.type === 'outro'
  tween = gsap.to(story, {
    pos: stop,
    duration: Math.max(0.25, d),
    ease: opts.fromDrag ? 'power2.out' : outro ? 'sine.inOut' : 'sine.inOut',
    onComplete: () => {
      tween = null
    },
  })
}

export function next() {
  const base = tween ? story.target : Math.round(story.pos)
  goTo(base + 1)
}

export function prev() {
  const base = tween ? story.target : Math.round(story.pos)
  goTo(base - 1)
}

/* ------------------------------------------------------------------ input */

let wheelAcc = 0
let wheelArmed = true
let lastWheel = 0
let lastFlip = 0

function canRead() {
  const s = useStore.getState()
  return s.phase === 'reading' && !s.overview
}

/* --------------------------------------------------- overview (the X) */

let viewTween: gsap.core.Tween | null = null

/** X while reading: step back from the page and see the room, the book stays open where it was */
export function closeReading() {
  const s = useStore.getState()
  if (s.phase !== 'reading' || s.overview) return
  if (story.state.pull > 0.02) return
  tween?.kill()
  tween = null
  story.pos = story.target = Math.round(story.pos)
  s.set({ overview: true, interacted: true })
  resetOrbit(true)
  viewTween?.kill()
  viewTween = gsap.to(story.open, { view: 1, duration: 2.2, ease: 'power3.inOut' })
}

/** back to the page from the overview */
export function resumeReading() {
  const s = useStore.getState()
  if (!s.overview) return
  s.set({ overview: false })
  resetOrbit()
  viewTween?.kill()
  viewTween = gsap.to(story.open, { view: 0, duration: 1.9, ease: 'power3.inOut' })
}

function onOverviewKey(e: KeyboardEvent) {
  const s = useStore.getState()
  if (s.phase !== 'reading') return
  if (s.overview) {
    if (['ArrowDown', 'ArrowRight', 'Enter', ' ', 'PageDown', 'Escape'].includes(e.key)) {
      const t = e.target as HTMLElement
      if (t?.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return
      e.preventDefault()
      e.stopImmediatePropagation()
      resumeReading()
    }
  } else if (e.key === 'Escape') {
    closeReading()
  }
}

/** in the overview, a tap anywhere (outside the controls) goes back to the page */
const ovTap = { id: -1, x: 0, y: 0, t: 0 }
function onOverviewDown(e: PointerEvent) {
  const s = useStore.getState()
  if (s.phase !== 'reading' || !s.overview || isUI(e.target)) return
  Object.assign(ovTap, { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() })
}
function onOverviewUp(e: PointerEvent) {
  if (e.pointerId !== ovTap.id) return
  ovTap.id = -1
  const s = useStore.getState()
  if (s.phase !== 'reading' || !s.overview || story.open.view < 0.6) return
  if (justDragged()) return
  if (performance.now() - ovTap.t < 500 && Math.hypot(e.clientX - ovTap.x, e.clientY - ovTap.y) < 12) resumeReading()
}

let overviewWheel = 0
function onOverviewWheel(e: WheelEvent) {
  const s = useStore.getState()
  if (s.phase !== 'reading' || !s.overview) return
  e.preventDefault()
  e.stopImmediatePropagation()
  if (performance.now() - overviewWheel < 600) return
  if (e.deltaY > 30) {
    overviewWheel = performance.now()
    resumeReading()
  }
}

function onWheel(e: WheelEvent) {
  if (!canRead()) return
  e.preventDefault()
  const now = performance.now()
  const gap = now - lastWheel
  lastWheel = now
  if (gap > 220) {
    wheelAcc = 0
    wheelArmed = true
  }
  if (!wheelArmed && now - lastFlip > 950) wheelArmed = true
  if (!wheelArmed) return
  const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1
  wheelAcc += (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * unit
  if (Math.abs(wheelAcc) > 36) {
    if (wheelAcc > 0) next()
    else prev()
    wheelAcc = 0
    wheelArmed = false
    lastFlip = now
  }
}

function onKey(e: KeyboardEvent) {
  if (!canRead()) return
  const t = e.target as HTMLElement
  if (t && (t.tagName === 'INPUT' || t.tagName === 'BUTTON')) {
    if (e.key === ' ' || e.key === 'Enter') return
  }
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) {
    e.preventDefault()
    next()
  } else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) {
    e.preventDefault()
    prev()
  } else if (e.key === 'Home') goTo(0)
  else if (e.key === 'End') goTo(endStop() - 1)
}

/** dragging a page: the leaf follows the hand, then settles */
const drag = {
  id: -1,
  x0: 0,
  y0: 0,
  t0: 0,
  base: 0,
  dir: 0, // +1 forward, -1 back, 0 undecided
  scrub: false,
  samples: [] as { x: number; t: number }[],
}

function isUI(el: EventTarget | null) {
  return !!(el as HTMLElement)?.closest?.('button, input, a, .sound, .nav')
}

function onDown(e: PointerEvent) {
  if (!canRead() || isUI(e.target) || drag.id !== -1) return
  if (e.pointerType === 'mouse' && e.button !== 0) return
  drag.id = e.pointerId
  drag.x0 = e.clientX
  drag.y0 = e.clientY
  drag.t0 = performance.now()
  drag.base = tween ? story.target : Math.round(story.pos)
  drag.dir = 0
  drag.scrub = false
  drag.samples = [{ x: e.clientX, t: drag.t0 }]
}

function pageWidthPx() {
  // a page spans about 45% of the width on desktop and most of it on phones
  return window.innerWidth * (story.mobileTrack ? 0.8 : 0.42)
}

function onMove(e: PointerEvent) {
  if (e.pointerId !== drag.id) return
  const dx = e.clientX - drag.x0
  const dy = e.clientY - drag.y0
  const now = performance.now()
  drag.samples.push({ x: e.clientX, t: now })
  if (drag.samples.length > 6) drag.samples.shift()
  if (!drag.dir) {
    if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.2) return
    drag.dir = dx < 0 ? 1 : -1
    const segIdx = drag.dir > 0 ? drag.base : drag.base - 1
    const seg = story.track[segIdx]
    drag.scrub = !!seg && seg.type === 'turn'
    if (drag.scrub) {
      if (!useStore.getState().interacted) useStore.getState().set({ interacted: true })
      tween?.kill()
      tween = null
      story.pos = drag.base
    }
    document.documentElement.classList.add('is-dragging')
  }
  if (drag.scrub) {
    const p = Math.min(1, Math.max(0, (-dx * drag.dir) / (pageWidthPx() * 1.15)))
    // a little resistance at the start, like lifting paper
    const k = p < 0.08 ? p * 0.8 : p
    story.pos = drag.base + drag.dir * k
    story.target = story.pos
  }
}

function onUp(e: PointerEvent) {
  if (e.pointerId !== drag.id) return
  drag.id = -1
  document.documentElement.classList.remove('is-dragging')
  const dx = e.clientX - drag.x0
  const dt = performance.now() - drag.t0
  if (!drag.dir) {
    const dy = e.clientY - drag.y0
    // a tap: right side forward, left side back
    if (dt < 450 && Math.abs(dx) < 10 && Math.abs(dy) < 10) {
      if (e.clientX > window.innerWidth * 0.5) next()
      else prev()
    } else if (e.pointerType !== 'mouse' && dt < 700 && Math.abs(dy) > 44 && Math.abs(dy) > Math.abs(dx) * 1.2) {
      // a vertical swipe on a touch screen: up reads on, down goes back
      if (dy < 0) next()
      else prev()
    }
    return
  }
  const s = drag.samples
  const a = s[0]
  const b = s[s.length - 1]
  const v = (b.x - a.x) / Math.max(1, b.t - a.t) // px per ms
  const flick = -v * drag.dir > 0.45
  if (drag.scrub) {
    const progress = Math.abs(story.pos - drag.base)
    const back = -v * drag.dir < -0.3
    if ((progress > 0.33 || flick) && !back) goTo(drag.base + drag.dir, { fromDrag: true })
    else goTo(drag.base, { fromDrag: true })
  } else if (Math.abs(dx) > 40 || flick) {
    goTo(drag.base + drag.dir)
  }
}

/** the corner of the page under the pointer lifts a little, inviting a turn */
function onHover(e: PointerEvent) {
  if (!canRead() || e.pointerType !== 'mouse' || drag.id !== -1) {
    story.peel = 0
    return
  }
  const x = e.clientX / window.innerWidth
  const y = e.clientY / window.innerHeight
  if (story.mobileTrack) {
    story.peel = 0
    return
  }
  const nearRight = x > 0.74 && x < 0.97 && y > 0.25
  const nearLeft = x < 0.26 && x > 0.03 && y > 0.25
  story.peel = nearRight || nearLeft ? 1 : 0
  story.peelSide = nearLeft ? -1 : 1
  document.body.style.cursor = nearRight || nearLeft ? 'grab' : ''
}

export function initInput() {
  // the room camera first: in the room, drags and the wheel move the view
  initOrbit()
  setPushInHandler(() => {
    const s = useStore.getState()
    if (s.phase === 'intro') openNotebook()
    else if (s.overview) resumeReading()
  })
  // the music begins with the first touch, click or key (never before):
  // a drag around the room during the intro already brings it in
  const firstGesture = () => {
    const s = useStore.getState()
    if (s.phase === 'loading' || !s.audioOn) return
    audio.start()
    audio.setMuted(false)
    audio.setVolume(s.volume)
    ;['pointerup', 'touchend', 'keydown'].forEach((t) => window.removeEventListener(t, firstGesture, true))
  }
  ;['pointerup', 'touchend', 'keydown'].forEach((t) => window.addEventListener(t, firstGesture, true))
  window.addEventListener('wheel', onOverviewWheel, { passive: false })
  window.addEventListener('keydown', onOverviewKey)
  window.addEventListener('pointerdown', onOverviewDown)
  window.addEventListener('pointerup', onOverviewUp)
  window.addEventListener('wheel', onWheel, { passive: false })
  window.addEventListener('keydown', onKey)
  window.addEventListener('pointerdown', onDown)
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointermove', onHover, { passive: true })
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
  let lastMobile = isMobile()
  let lastHalves = wantsHalves()
  window.addEventListener('resize', () => {
    const m = isMobile()
    const h = wantsHalves()
    if (m !== lastMobile || h !== lastHalves) {
      lastMobile = m
      lastHalves = h
      tween?.kill()
      tween = null
      buildTrack(m)
    }
  })
}

/* ------------------------------------------------------------ intro/open */

export function startIntro() {
  const s = useStore.getState()
  s.set({ phase: 'intro', introStep: 0 })
  story.introStart = -1
  introTimers.forEach(clearTimeout)
  introTimers = [
    window.setTimeout(() => useStore.getState().set({ introStep: 1 }), 1800),
    window.setTimeout(() => useStore.getState().set({ introStep: 2 }), 7000),
    window.setTimeout(() => useStore.getState().set({ introStep: 3 }), 10800),
  ]
}

export function openNotebook() {
  const s = useStore.getState()
  if (s.phase !== 'intro') return
  introTimers.forEach(clearTimeout)
  audio.start()
  audio.setMuted(!s.audioOn)
  audio.setVolume(s.volume)
  s.set({ phase: 'opening', introStep: 4, hoverNotebook: false })
  resetOrbit()
  document.body.style.cursor = ''
  const o = story.open
  Object.assign(o, { camera: 0, cover: 0, pen: 0, align: 0, band: 0, dim: 0, flutter: 0, view: 0 })
  story.pos = story.target = 0
  evaluate(0)
  const tl = gsap.timeline({
    onComplete: () => {
      useStore.getState().set({ phase: 'reading' })
    },
  })
  tl.to(o, { pen: 1, duration: 1.5, ease: 'power2.inOut' }, 0)
    .to(o, { camera: 1, duration: 4.4, ease: 'power3.inOut' }, 0.15)
    .to(o, { align: 1, duration: 1.8, ease: 'power2.inOut' }, 0.4)
    .to(o, { band: 1, duration: 0.8, ease: 'power2.inOut' }, 1.0)
    .add(() => audio.coverOpen(), 1.55)
    .to(o, { cover: 1, duration: 2.1, ease: 'power2.inOut' }, 1.6)
    .to(o, { flutter: 1, duration: 0.7, ease: 'sine.out' }, 2.3)
    .to(o, { flutter: 0, duration: 1.2, ease: 'sine.inOut' }, 3.0)
    .to(o, { dim: 1, duration: 2.8, ease: 'sine.inOut' }, 1.6)
}

export function replay() {
  const s = useStore.getState()
  if (s.phase === 'replaying' || s.phase === 'loading') return
  introTimers.forEach(clearTimeout)
  s.set({ phase: 'replaying' })
  document.documentElement.classList.add('veil-on')
  window.setTimeout(() => {
    tween?.kill()
    tween = null
    story.pos = story.target = 0
    viewTween?.kill()
    viewTween = null
    Object.assign(story.open, { camera: 0, cover: 0, pen: 0, align: 0, band: 0, dim: 0, flutter: 0, view: 0 })
    resetOrbit(true)
    evaluate(0)
    useStore.getState().set({ dedication: 0, finished: false, stop: 0, interacted: false, overview: false })
    startIntro()
    window.setTimeout(() => document.documentElement.classList.remove('veil-on'), 250)
  }, 1100)
}
