import type { Layout } from '../letter/layout'

/**
 * The reading track. The notebook is read in "stops" (an open spread, or on a phone,
 * one page of it). Between two stops lies a segment: a leaf turning, the camera panning
 * across the spread (phones), or the closing of the book. `pos` is a continuous value
 * along that track: integers are stops, fractions are in-between states. Everything the
 * scene shows is a pure function of `pos`, so forwards, backwards and dragging all agree.
 */
export type Segment = { type: 'turn'; leaf: number } | { type: 'pan'; spread: number } | { type: 'scroll' } | { type: 'outro' }

export interface StoryState {
  turns: number[]
  turning: number // leaf currently turning, or -1
  spread: number // continuous spread index
  side: number // 0 = left page, 1 = right page (phones)
  half: number // 0 = top of the page, 1 = its foot (phones held sideways)
  pull: number
  close: number
  dedication: number
  atEnd: boolean
}

export const story = {
  layout: null as Layout | null,
  faces: 0,
  lastSpread: 0,
  leaves: 10,
  track: [] as Segment[],
  pos: 0,
  /** stop the reader is heading to */
  target: 0,
  mobileTrack: false,
  /** phone held sideways: each page is read in two halves, top then foot */
  halves: false,
  /** opening timeline values (animated by GSAP) */
  open: { camera: 0, cover: 0, pen: 0, align: 0, band: 0, dim: 0, flutter: 0, view: 0 },
  /** small lift of a page corner under the pointer: +1 right page, -1 left page */
  peel: 0,
  peelSide: 1,
  introStart: -1,
  state: {
    turns: [],
    turning: -1,
    spread: 0,
    side: 1,
    half: 0,
    pull: 0,
    close: 0,
    dedication: 0,
    atEnd: false,
  } as StoryState,
  pointer: { x: 0, y: 0 },
}

/** how much the scene is in "reading" mode: the lamp on the page, the room dimmed */
export function readingFocus() {
  return story.open.dim * (1 - story.state.pull) * (1 - story.open.view)
}

/** number of leaves the notebook needs for a layout (plus a few blank ones, like a real book) */
export function leavesFor(faces: number) {
  const lastSpread = Math.ceil((faces - 1) / 2)
  return { lastSpread, leaves: lastSpread + 3 }
}

export function setLayout(layout: Layout) {
  story.layout = layout
  story.faces = layout.faces.length
  const { lastSpread, leaves } = leavesFor(story.faces)
  story.lastSpread = lastSpread
  story.leaves = leaves
  story.state.turns = new Array(leaves).fill(0)
}

/** a phone held sideways: the page is shown large and read in two halves */
export const wantsHalves = () =>
  typeof window !== 'undefined' && window.innerWidth > window.innerHeight * 1.15 && Math.min(window.innerWidth, window.innerHeight) < 600

/** build the track for the current device; keeps the reader on the same page */
export function buildTrack(mobile: boolean, force = false) {
  const prevSpread = story.state.spread
  const halves = mobile && wantsHalves()
  const segs: Segment[] = []
  const K = story.lastSpread
  const page = () => {
    if (halves) segs.push({ type: 'scroll' })
  }
  for (let s = 0; s < K; s++) {
    if (mobile && s > 0) {
      page()
      segs.push({ type: 'pan', spread: s })
    }
    page()
    segs.push({ type: 'turn', leaf: s })
  }
  // on the last spread, only visit the right page if it has writing
  if (K > 0) page()
  if (mobile && K > 0 && 2 * K < story.faces) {
    segs.push({ type: 'pan', spread: K })
    page()
  }
  segs.push({ type: 'outro' })
  const changed = force || story.mobileTrack !== mobile || story.halves !== halves || story.track.length === 0
  story.track = segs
  story.mobileTrack = mobile
  story.halves = halves
  if (changed) {
    // land on the stop that shows the same spread
    let p = 0
    let spread = 0
    for (let i = 0; i < segs.length && spread < Math.round(prevSpread); i++) {
      p = i + 1
      if (segs[i].type === 'turn') spread++
    }
    story.pos = story.target = Math.min(p, segs.length - 1)
  }
  evaluate(story.pos)
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

export function evaluate(pos: number): StoryState {
  const s = story.state
  s.turns.fill(0)
  s.turning = -1
  s.pull = 0
  s.close = 0
  s.dedication = 0
  let spread = 0
  let side = 1
  let half = 0
  story.track.forEach((seg, i) => {
    const k = clamp01(pos - i)
    if (k <= 0) return
    if (seg.type === 'turn') {
      s.turns[seg.leaf] = k
      if (k < 1) s.turning = seg.leaf
      spread += k
      side = 1 - k
      half *= 1 - k
    } else if (seg.type === 'pan') {
      side = k
      half *= 1 - k
    } else if (seg.type === 'scroll') {
      half = k
    } else {
      s.pull = clamp01(k / 0.42)
      s.close = clamp01((k - 0.28) / 0.47)
      s.dedication = clamp01((k - 0.7) / 0.3)
    }
  })
  s.spread = spread
  s.side = side
  s.half = half
  s.atEnd = pos >= story.track.length - 1e-3
  return s
}

/** index of the first stop that is past the letter (the closed book) */
export function endStop() {
  return story.track.length
}
