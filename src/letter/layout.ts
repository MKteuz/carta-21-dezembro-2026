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
export const FONT_FAMILY = '"Lora", Georgia, serif'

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
  // a book page: ~46 characters a line, leading 1.7, a deeper foot than head.
  // At the reading distance on a laptop the body reads at about 18-19 px.
  desktop: { TOP: 196, LS: 62, NLINES: 19, GUTTER: 120, OUTER: 96, INDENT: 46, FONT_SIZE: 36 },
  // one page at a time on phones: larger type, ~40 characters a line (≈ 17 px on a 390 px phone)
  mobile: { TOP: 184, LS: 74, NLINES: 16, GUTTER: 86, OUTER: 72, INDENT: 40, FONT_SIZE: 44 },
}

export let PROFILE: ProfileName = 'desktop'
export let TOP = 196
export let LS = 62
export let NLINES = 19
export let GUTTER = 120
export let OUTER = 96
export let TW = PW - GUTTER - OUTER
export let INDENT = 46
export let FONT_SIZE = 36
export let FONT = `400 ${FONT_SIZE}px ${FONT_FAMILY}`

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
  FONT = `400 ${FONT_SIZE}px ${FONT_FAMILY}`
}

export const ruleY = (line: number) => TOP + line * LS
/** the baseline of a line of type (there are no printed rules any more) */
export const baseY = (line: number) => ruleY(line) - LS * 0.15
/** the page number, centred in the foot margin */
export const folioY = () => PH - 118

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

/** the small ornament under a section title: a fine rule with a lozenge, centred on cx */
export interface Stroke {
  cx: number
  w: number
  y: number
  seed: number
}

export interface Face {
  index: number
  words: Word[]
  doodles: DoodleItem[]
  strokes: Stroke[]
  /** lines used (for checks) */
  used: number
  /** page number printed at the foot */
  folio: number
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
  | { t: 'gap'; h: number } // the space between paragraphs (a fraction of a line)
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
    role === 'heading' ? `italic 500 ${Math.round(FONT_SIZE * 1.2)}px ${FONT_FAMILY}` : role === 'signature' ? `italic 400 ${Math.round(FONT_SIZE * 1.12)}px ${FONT_FAMILY}` : FONT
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
      // balanced ragged-right: choose the line breaks that keep the right edge even
      // (minimum sum of squared slack; the last line is free but should not be a lone word)
      const words = b.text.split(' ')
      const ww = words.map((w) => measure(w))
      const sp = measure(' ')
      const n = words.length
      const cost = new Array<number>(n + 1).fill(Infinity)
      const brk = new Array<number>(n + 1).fill(0)
      cost[0] = 0
      for (let i = 0; i < n; i++) {
        if (!isFinite(cost[i])) continue
        const avail = TW - (i === 0 ? INDENT : 0)
        let w = -sp
        for (let j = i + 1; j <= n; j++) {
          w += sp + ww[j - 1]
          if (w > avail && j > i + 1) break
          const slack = avail - w
          let c: number
          if (j === n) c = j - i === 1 && n > 1 ? 4000 : 0
          else c = (slack / sp) ** 2 * 10
          if (cost[i] + c < cost[j]) {
            cost[j] = cost[i] + c
            brk[j] = i
          }
        }
      }
      const cuts: number[] = []
      for (let j = n; j > 0; j = brk[j]) cuts.unshift(j)
      let i0 = 0
      for (const j of cuts) {
        lines.push({ text: words.slice(i0, j).join(' '), indent: i0 === 0 ? INDENT : 0 })
        i0 = j
      }
    } else {
      // titles and the signature are short; wrap them too, just in case
      let cur = ''
      for (const w of b.text.split(' ')) {
        const test = cur ? cur + ' ' + w : w
        if (measure(test, role) > TW * 0.86 && cur) {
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
          if (w1 > TW * 0.86) break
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
    // paragraphs are set apart by half a line; a title gets a full line under its ornament
    items.push({ t: 'gap', h: role === 'heading' ? 1.1 : 0.5 })
  })
  while (items.length && items[items.length - 1].t === 'gap') items.pop()

  const N = items.length
  const height = (it: Item) => (it.t === 'pic' ? it.lines : it.t === 'gap' ? it.h : 1)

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
    if (u > NLINES + 1e-6) return Infinity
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
      if (u > NLINES + 1e-6) break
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
  let a = 0
  for (const b of cuts) {
    const face: Face = { index: faces.length, words: [], doodles: [], strokes: [], used: used(a, b), folio: faces.length + 1 }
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
        line += it.h
        continue
      }
      if (it.t === 'pic') {
        placePic(face, it.spec, line, it.lines, aspects, ml)
        line += it.lines
        continue
      }
      // a line of type: body justified (except a paragraph's last line), titles centred,
      // the signature set to the right. Words are never stretched or squeezed, only the spaces.
      const font = it.role === 'p' ? undefined : fontOf(it.role)
      const width = measure(it.text, it.role)
      const space = measure(' ', it.role)
      const words = it.text.split(' ')
      const widths = words.map((w) => measure(w, it.role))
      let x0 = ml + it.indent
      const gapW = space
      if (it.role === 'heading') x0 = ml + (TW - width) / 2
      else if (it.role === 'signature') x0 = ml + TW - width
      const by = baseY(line)
      let x = x0
      words.forEach((w, k) => {
        face.words.push({ text: w, x, y: by, rot: 0, alpha: 1, font })
        x += widths[k] + gapW
      })
      if (it.role === 'heading' && it.idx === it.of - 1) {
        face.strokes.push({ cx: ml + TW / 2, w: Math.min(TW * 0.22, 180), y: ruleY(line) + LS * 0.42, seed: it.block })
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
        const endX = x - gapW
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
