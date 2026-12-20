import { LETTER, DOODLES, DoodleSpec, DoodleStyle } from '../data/letter'

/**
 * Static page layout. Every page of the letter is fully written from the start;
 * this module only decides where each word goes.
 *
 * All drawing happens in a reference page space (PW × PH), scaled to the real canvas.
 * Two typographic profiles share that page: one for large screens (two pages side by
 * side) and one for phones (one page at a time, so the hand is written larger, with
 * fewer words per line and fewer lines per page). The page itself never shrinks the type
 * to fit more text: the text is paginated to the space that is really there.
 */
export const PW = 1024
export const PH = 1456
export const FONT_FAMILY = '"Edu AU VIC WA NT Hand"'

export type ProfileName = 'desktop' | 'mobile'
interface Profile {
  TOP: number // first ruled line
  LS: number // line spacing
  NLINES: number
  GUTTER: number // margin on the spine side
  OUTER: number // margin on the fore-edge side
  INDENT: number
  FONT_SIZE: number
}
const PROFILES: Record<ProfileName, Profile> = {
  // ≈ 8.7 mm rules; at a typical laptop size the hand reads at about 20 px
  desktop: { TOP: 176, LS: 61, NLINES: 20, GUTTER: 106, OUTER: 78, INDENT: 52, FONT_SIZE: 39 },
  // wider rules, larger hand: about 18 px on a 390 px wide phone
  mobile: { TOP: 168, LS: 76, NLINES: 16, GUTTER: 78, OUTER: 60, INDENT: 42, FONT_SIZE: 47 },
}

export let PROFILE: ProfileName = 'desktop'
export let TOP = 176
export let LS = 61
export let NLINES = 20
export let GUTTER = 106
export let OUTER = 78
export let TW = PW - GUTTER - OUTER
export let INDENT = 52
export let FONT_SIZE = 39
export let FONT = `500 ${FONT_SIZE}px ${FONT_FAMILY}`

/** choose the typographic profile; call before computeLayout and before creating the page renderer */
export function setProfile(name: ProfileName) {
  const p = PROFILES[name]
  PROFILE = name
  TOP = p.TOP
  LS = p.LS
  NLINES = p.NLINES
  GUTTER = p.GUTTER
  OUTER = p.OUTER
  TW = PW - GUTTER - OUTER
  INDENT = p.INDENT
  FONT_SIZE = p.FONT_SIZE
  FONT = `500 ${FONT_SIZE}px ${FONT_FAMILY}`
}

export const ruleY = (line: number) => TOP + line * LS
/** handwriting sits a hair above the rule */
export const baseY = (line: number) => ruleY(line) - LS * 0.15

/** left text edge for a face: rectos have the spine on the left */
export const marginLeft = (face: number) => (face % 2 === 0 ? GUTTER : OUTER)

export interface Word {
  text: string
  x: number
  y: number
  rot: number
  alpha: number
  /** a different size for this word (section titles, signature) */
  font?: string
}

export interface DoodleItem {
  id: string
  style: DoodleStyle
  x: number // center
  y: number // center
  w: number
  h: number
  rot: number
}

/** a short ink stroke (the line under a section title) */
export interface Stroke {
  x0: number
  x1: number
  y: number
  seed: number
}

export interface Face {
  index: number
  words: Word[]
  doodles: DoodleItem[]
  strokes: Stroke[]
  /** ruled lines used (for checks) */
  used: number
}

export interface Layout {
  faces: Face[]
  profile: ProfileName
}

function mulberry32(a: number) {
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const DOODLE_STYLE: Record<string, DoodleStyle> = {
  button: 'sewn',
  key: 'ink',
  card: 'drawn',
  tea: 'pasted',
  plush: 'drawn',
  watch: 'pasted',
}

/* ------------------------------------------------------------------ flow */

/**
 * The letter becomes a flow of items, one per ruled line (or a group of lines for a
 * picture). Pages are cut from that flow by minimising a cost: pages that end with a
 * lot of empty paper, paragraphs broken across pages (never leaving one or two lines
 * alone on either side), a picture separated from its paragraph. Each part of the
 * letter opens a new page.
 */
type Item =
  | { t: 'line'; block: number; idx: number; of: number; text: string; indent: number; role: 'p' | 'heading' | 'signature' }
  | { t: 'gap' } // the empty ruled line between paragraphs
  | { t: 'pic'; spec: DoodleSpec; lines: number; block: number }

const PAGE_EMPTY = 700 // weight of empty lines at the foot of a page (quadratic)
const SPLIT = 34 // a paragraph continues on the next page
const PIC_AWAY = 40 // a picture lands on the page after its paragraph

const TAIL_H = 0.92 // tails are a little shorter than a line
const DROP_H = 1.75 // a drop uses the line and the gap under it

export function computeLayout(aspects: Record<string, number>): Layout {
  const cv = document.createElement('canvas')
  const ctx = cv.getContext('2d')!
  const fontOf = (role: string) =>
    role === 'heading' ? `500 ${Math.round(FONT_SIZE * 1.06)}px ${FONT_FAMILY}` : role === 'signature' ? `500 ${Math.round(FONT_SIZE * 1.04)}px ${FONT_FAMILY}` : FONT
  const measure = (s: string, role = 'p') => {
    ctx.font = fontOf(role)
    return ctx.measureText(s).width
  }

  // pictures, by the block they follow
  const picsAfter = new Map<number, DoodleSpec[]>()
  for (const spec of DOODLES) {
    const i = LETTER.findIndex((b) => b.text.includes(spec.after))
    if (i < 0) continue
    picsAfter.set(i, [...(picsAfter.get(i) ?? []), spec])
  }

  // 1) the flow
  const items: Item[] = []
  const sectionStart = new Set<number>() // item index where a part begins (forced page break)
  const tails = new Map<number, { spec: DoodleSpec; lineItem: number }[]>()
  let lastSection = -1
  LETTER.forEach((b, bi) => {
    if (b.section !== lastSection) {
      // drop a trailing gap of the previous part; the new part opens a page
      while (items.length && items[items.length - 1].t === 'gap') items.pop()
      if (items.length) sectionStart.add(items.length)
      lastSection = b.section
    }
    const role = b.kind === 'p' ? 'p' : b.kind
    // wrap (no hyphenation: words are never broken)
    const lines: { text: string; indent: number }[] = []
    if (role === 'p') {
      let cur = ''
      let indent = INDENT
      for (const w of b.text.split(' ')) {
        const test = cur ? cur + ' ' + w : w
        if (measure(test) > TW - indent && cur) {
          lines.push({ text: cur, indent })
          cur = w
          indent = 0
        } else cur = test
      }
      if (cur) lines.push({ text: cur, indent })
    } else {
      // titles and the signature are short; wrap them too, just in case
      let cur = ''
      for (const w of b.text.split(' ')) {
        const test = cur ? cur + ' ' + w : w
        if (measure(test, role) > TW && cur) {
          lines.push({ text: cur, indent: 0 })
          cur = w
        } else cur = test
      }
      if (cur) lines.push({ text: cur, indent: 0 })
      if (lines.length === 2) {
        // two lines of a title: break near the middle, never leaving one word alone
        const words = b.text.split(' ')
        let bestK = 1
        let bestD = Infinity
        for (let k = 1; k < words.length; k++) {
          const l1 = words.slice(0, k).join(' ')
          const l2 = words.slice(k).join(' ')
          const w1 = measure(l1, role)
          if (w1 > TW) break
          const d = Math.abs(w1 - measure(l2, role))
          if (d < bestD) {
            bestD = d
            bestK = k
          }
        }
        lines[0] = { text: words.slice(0, bestK).join(' '), indent: 0 }
        lines[1] = { text: words.slice(bestK).join(' '), indent: 0 }
      }
    }
    lines.forEach((l, idx) => items.push({ t: 'line', block: bi, idx, of: lines.length, text: l.text, indent: l.indent, role: role as any }))
    const lastLine = items.length - 1
    for (const spec of picsAfter.get(bi) ?? []) {
      const last = lines[lines.length - 1]
      const lw = measure(last.text, role) + last.indent
      const h = LS * (spec.kind === 'drop' ? DROP_H : TAIL_H)
      const w = h * (aspects[spec.id] ?? 1)
      if ((spec.kind === 'tail' || spec.kind === 'drop') && TW - lw > w + 90) {
        tails.set(lastLine, [...(tails.get(lastLine) ?? []), { spec, lineItem: lastLine }])
        continue
      }
      // no room on the line: the piece gets lines of its own
      items.push({ t: 'pic', spec, lines: spec.kind === 'block' ? spec.lines : 2, block: bi })
    }
    items.push({ t: 'gap' })
  })
  while (items.length && items[items.length - 1].t === 'gap') items.pop()

  const N = items.length
  const height = (it: Item) => (it.t === 'pic' ? it.lines : 1)

  /** cost of breaking the page just before item b (Infinity: not allowed) */
  const breakCost = (b: number) => {
    if (b === 0 || b === N) return 0
    const prev = items[b - 1]
    const next = items[b]
    if (prev.t === 'gap' || next.t === 'gap') {
      // between paragraphs; but never right after a title
      const before = items[b - 2]
      if (next.t === 'gap' && prev.t === 'line' && prev.role === 'heading') return Infinity
      if (prev.t === 'gap' && before?.t === 'line' && before.role === 'heading') return Infinity
      return 0
    }
    if (next.t === 'pic') return PIC_AWAY
    if (prev.t === 'pic') return 0
    if (prev.t === 'line' && next.t === 'line') {
      if (prev.block !== next.block) return 0
      if (prev.role !== 'p') return Infinity
      const head = next.idx
      const tail = next.of - next.idx
      if (head < 2 || tail < 2) return Infinity
      // the drop picture needs the line under its paragraph: keep it together
      return SPLIT + (head < 3 || tail < 3 ? 18 : 0)
    }
    return 0
  }

  /** lines used by items [a, b) once the gaps at the edges are dropped */
  const used = (a: number, b: number) => {
    while (a < b && items[a].t === 'gap') a++
    while (b > a && items[b - 1].t === 'gap') b--
    let n = 0
    for (let i = a; i < b; i++) n += height(items[i])
    return n
  }

  const isEndOfPart = (b: number) => b === N || sectionStart.has(b)
  const pageCost = (a: number, b: number) => {
    const u = used(a, b)
    if (u > NLINES) return Infinity
    const e = NLINES - u
    if (isEndOfPart(b)) {
      // the last page of a part may be shorter, but not nearly empty
      const short = Math.max(0, NLINES * 0.5 - u)
      return PAGE_EMPTY * 0.6 * (short / NLINES) ** 2
    }
    return PAGE_EMPTY * (e / NLINES) ** 2
  }

  // 2) cut pages: shortest path over break positions
  const best = new Array<number>(N + 1).fill(Infinity)
  const from = new Array<number>(N + 1).fill(-1)
  best[0] = 0
  for (let a = 0; a < N; a++) {
    if (!isFinite(best[a])) continue
    for (let b = a + 1; b <= N; b++) {
      // a page never runs across the start of a part
      if (b > a + 1 && sectionStart.has(b - 1) && b - 1 !== a) break
      const u = used(a, b)
      if (u > NLINES) break
      const bc = breakCost(b)
      if (!isFinite(bc)) continue
      const c = best[a] + pageCost(a, b) + bc
      if (c < best[b]) {
        best[b] = c
        from[b] = a
      }
    }
  }
  const cuts: number[] = []
  for (let b = N; b > 0; b = from[b]) {
    if (from[b] < 0) throw new Error('layout: the letter cannot be paginated')
    cuts.unshift(b)
  }

  // 3) place words and pictures
  const faces: Face[] = []
  const rnd = mulberry32(20261221)
  let a = 0
  for (const b of cuts) {
    const face: Face = { index: faces.length, words: [], doodles: [], strokes: [], used: used(a, b) }
    faces.push(face)
    const ml = marginLeft(face.index)
    let s = a
    let e = b
    while (s < e && items[s].t === 'gap') s++
    while (e > s && items[e - 1].t === 'gap') e--
    let line = 0
    for (let i = s; i < e; i++) {
      const it = items[i]
      if (it.t === 'gap') {
        line++
        continue
      }
      if (it.t === 'pic') {
        placePic(face, it.spec, line, it.lines, aspects, ml)
        line += it.lines
        continue
      }
      // a line of writing
      const font = it.role === 'p' ? undefined : fontOf(it.role)
      const width = measure(it.text, it.role)
      let x0 = ml + it.indent + (rnd() - 0.5) * 3
      if (it.role === 'signature') x0 = ml + TW - width - 8
      const by = baseY(line) + (rnd() - 0.5) * 1.6
      const drift = (rnd() - 0.5) * 1.6
      const space = measure(' ', it.role)
      let x = x0
      for (const w of it.text.split(' ')) {
        const ww = measure(w, it.role)
        const t = (x - x0) / TW
        face.words.push({ text: w, x, y: by + drift * t + (rnd() - 0.5) * 1.3, rot: (rnd() - 0.5) * 0.012, alpha: 0.9 + rnd() * 0.1, font })
        x += ww + space * (0.92 + rnd() * 0.16)
      }
      if (it.role === 'heading' && it.idx === it.of - 1) {
        // a short stroke under the title, as if drawn with the same pen
        face.strokes.push({ x0: ml - 2, x1: ml + Math.min(width, TW * 0.5) * 0.62, y: ruleY(line) + LS * 0.22, seed: it.block })
      }
      // pictures that sit at the end of this line
      for (const tl of tails.get(i) ?? []) {
        const spec = tl.spec
        const aspect = aspects[spec.id] ?? 1
        // a drop needs the empty line below; at the foot of a page it shrinks to a tail
        const roomBelow = line + 1 < NLINES
        const hl = spec.kind === 'drop' && roomBelow ? DROP_H : TAIL_H
        const h = LS * hl
        const w = h * aspect
        const endX = x - space
        const cx = Math.min(endX + 50 + w / 2, ml + TW - w / 2)
        const cy = hl > 1 ? baseY(line) - LS * 0.45 + h / 2 : baseY(line) - h * 0.38
        face.doodles.push({ id: spec.id, style: DOODLE_STYLE[spec.id] ?? 'pasted', x: cx, y: cy, w, h, rot: ((spec.rot ?? 0) * Math.PI) / 180 })
      }
      line++
    }
    a = b
  }

  return { faces, profile: PROFILE }
}

function placePic(face: Face, spec: DoodleSpec, line: number, lines: number, aspects: Record<string, number>, ml: number) {
  const aspect = aspects[spec.id] ?? 1
  let h = lines * LS * 0.86
  let w = h * aspect
  const maxW = TW * 0.86
  if (w > maxW) {
    w = maxW
    h = w / aspect
  }
  const top = ruleY(line) - LS * 0.55
  const y = top + (lines * LS) / 2
  face.doodles.push({ id: spec.id, style: DOODLE_STYLE[spec.id] ?? 'pasted', x: ml + TW / 2, y, w, h, rot: ((spec.rot ?? 0) * Math.PI) / 180 })
}
