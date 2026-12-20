import * as THREE from 'three'
import { PW, PH, FONT, FONT_FAMILY, FONT_SIZE, ruleY, NLINES, folioY, Layout, DoodleItem } from './layout'
import { images } from './assets'

/** printing ink: a warm near-black, dense enough to read under any light in the room */
const INK = (a: number) => `rgba(30,25,22,${a.toFixed(3)})`
/** the ink of the letter itself: a deeper, almost true black, so the words lead and the paper only supports them */
const TEXT_INK = (a: number) => `rgba(14,12,11,${a.toFixed(3)})`
/**
 * Extra ink weight around each glyph, as a fraction of its font size. It thickens the thin
 * strokes of the serif so they stay solid black once the page is drawn smaller on screen,
 * without touching the advance widths: line breaks, pages and margins stay exactly as they are.
 */
const TEXT_WEIGHT = 0.032
const fontPx = (font: string) => +(/([\d.]+)px/.exec(font)?.[1] ?? FONT_SIZE)

function mulberry(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/* ------------------------------------------------------------------ paper */

let grainTile: HTMLCanvasElement | null = null
/** fine paper grain: white noise blurred a little, so it reads as fibre, not pixels */
function getGrain() {
  if (grainTile) return grainTile
  const S = 256
  const c = document.createElement('canvas')
  c.width = c.height = S
  const x = c.getContext('2d')!
  const d = x.createImageData(S, S)
  const r = mulberry(7)
  for (let i = 0; i < d.data.length; i += 4) {
    const v = 150 + r() * 105
    d.data[i] = v
    d.data[i + 1] = v * 0.985
    d.data[i + 2] = v * 0.95
    d.data[i + 3] = 255
  }
  x.putImageData(d, 0, 0)
  const c2 = document.createElement('canvas')
  c2.width = c2.height = S
  const x2 = c2.getContext('2d')!
  x2.filter = 'blur(0.6px)'
  x2.drawImage(c, 0, 0)
  grainTile = c2
  return c2
}

/** low-frequency tone variation (cloudy paper) */
function cloudy(ctx: CanvasRenderingContext2D, seed: number) {
  const r = mulberry(seed)
  for (let i = 0; i < 26; i++) {
    const x = r() * PW
    const y = r() * PH
    const rr = 120 + r() * 300
    const g = ctx.createRadialGradient(x, y, 0, x, y, rr)
    const dark = r() < 0.5
    g.addColorStop(0, dark ? `rgba(150,120,80,${0.025 + r() * 0.03})` : `rgba(255,252,240,${0.03 + r() * 0.04})`)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2)
  }
}

export type PaperKind = 'recto' | 'verso' | 'endpaper'

export function drawPaper(ctx: CanvasRenderingContext2D, kind: PaperKind, seed = 1, rules = false) {
  const r = mulberry(seed * 977 + 3)
  ctx.save()
  ctx.clearRect(0, 0, PW, PH)
  roundRect(ctx, 0, 0, PW, PH, 22)
  ctx.clip()
  // warm cream base, slightly lighter in the middle
  const g = ctx.createRadialGradient(PW * 0.52, PH * 0.46, 120, PW * 0.5, PH * 0.5, PH * 0.78)
  if (kind === 'endpaper') {
    g.addColorStop(0, '#ece3cf')
    g.addColorStop(1, '#ddd1b6')
  } else {
    // ivory, like the paper of a special edition: light enough for contrast, never white
    g.addColorStop(0, '#f7f0e0')
    g.addColorStop(1, '#efe5cf')
  }
  ctx.fillStyle = g
  ctx.fillRect(0, 0, PW, PH)
  cloudy(ctx, seed * 13 + 1)
  // grain
  ctx.globalAlpha = 0.1
  ctx.globalCompositeOperation = 'multiply'
  ctx.fillStyle = ctx.createPattern(getGrain(), 'repeat')!
  ctx.fillRect(0, 0, PW, PH)
  ctx.globalCompositeOperation = 'source-over'
  // a few long fibres
  ctx.globalAlpha = 0.045
  ctx.strokeStyle = '#7d6c52'
  ctx.lineWidth = 0.7
  for (let i = 0; i < 90; i++) {
    const x = r() * PW
    const y = r() * PH
    const a = r() * Math.PI * 2
    const l = 8 + r() * 22
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + r() * 4, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  // rules: thin, grey-blue, printed (perfectly straight, slightly uneven ink)
  if (rules && kind !== 'endpaper') {
    for (let i = 0; i < NLINES; i++) {
      const y = ruleY(i) + 0.5
      ctx.strokeStyle = `rgba(96,110,132,${0.3 + r() * 0.05})`
      ctx.lineWidth = 1.35
      ctx.beginPath()
      ctx.moveTo(36, y)
      ctx.lineTo(PW - 36, y)
      ctx.stroke()
    }
  }
  // gutter shading on the spine side and gentle ageing at the fore-edge
  const spineLeft = kind === 'recto'
  const gw = 90
  const gg = spineLeft ? ctx.createLinearGradient(0, 0, gw, 0) : ctx.createLinearGradient(PW, 0, PW - gw, 0)
  gg.addColorStop(0, 'rgba(80,60,36,0.16)')
  gg.addColorStop(0.4, 'rgba(80,60,36,0.05)')
  gg.addColorStop(1, 'rgba(80,60,36,0)')
  ctx.fillStyle = gg
  ctx.fillRect(0, 0, PW, PH)
  const edge = (x0: number, y0: number, x1: number, y1: number) => {
    const e = ctx.createLinearGradient(x0, y0, x1, y1)
    e.addColorStop(0, 'rgba(150,118,70,0.14)')
    e.addColorStop(1, 'rgba(150,118,70,0)')
    ctx.fillStyle = e
    ctx.fillRect(0, 0, PW, PH)
  }
  if (spineLeft) edge(PW, 0, PW - 30, 0)
  else edge(0, 0, 30, 0)
  edge(0, 0, 0, 22)
  edge(0, PH, 0, PH - 22)
  ctx.restore()
}

/** linen thread running along the fold between the sewing stations */
function drawStitches(ctx: CanvasRenderingContext2D, edge: number) {
  const dir = edge === 0 ? 1 : -1
  const x = edge + dir * 3.2
  const st = [0.07, 0.27, 0.5, 0.73, 0.93].map((k) => k * PH)
  ctx.save()
  ctx.lineCap = 'round'
  for (let i = 0; i < st.length - 1; i += 2) {
    const y0 = st[i]
    const y1 = st[i + 1]
    // shadow, thread, a highlight
    ctx.strokeStyle = 'rgba(70,52,30,0.28)'
    ctx.lineWidth = 4.2
    ctx.beginPath()
    ctx.moveTo(x + dir * 1.2, y0 + 2)
    ctx.lineTo(x + dir * 1.2, y1 + 2)
    ctx.stroke()
    ctx.strokeStyle = '#d8ccb2'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(x, y0)
    ctx.lineTo(x, y1)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255,250,236,0.55)'
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.moveTo(x - dir * 0.6, y0 + 3)
    ctx.lineTo(x - dir * 0.6, y1 - 3)
    ctx.stroke()
  }
  // the holes at each station
  ctx.fillStyle = 'rgba(60,44,26,0.45)'
  for (const y of st) {
    ctx.beginPath()
    ctx.arc(x, y, 2.2, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/** a daisy pressed between pages: flattened, translucent, a little yellowed. Drawn around (0,0), about 300 × 690. */
function drawPressedDaisy(ctx: CanvasRenderingContext2D) {
  // the flower left a faint stain on the paper
  const st = ctx.createRadialGradient(0, 0, 40, 0, 0, 260)
  st.addColorStop(0, 'rgba(160,140,80,0.10)')
  st.addColorStop(1, 'rgba(160,140,80,0)')
  ctx.fillStyle = st
  ctx.fillRect(-300, -300, 600, 600)
  // stem
  ctx.strokeStyle = 'rgba(104,112,66,0.85)'
  ctx.lineWidth = 6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(0, 36)
  ctx.bezierCurveTo(12, 200, -18, 340, 8, 520)
  ctx.stroke()
  // leaf
  ctx.fillStyle = 'rgba(112,120,72,0.78)'
  ctx.beginPath()
  ctx.moveTo(4, 280)
  ctx.bezierCurveTo(60, 236, 110, 248, 146, 214)
  ctx.bezierCurveTo(108, 284, 60, 298, 4, 292)
  ctx.fill()
  ctx.strokeStyle = 'rgba(80,88,50,0.45)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(8, 287)
  ctx.lineTo(138, 220)
  ctx.stroke()
  // petals: translucent, yellowed, a few creased
  const pr = mulberry(31)
  const n = 24
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + pr() * 0.12
    const len = 112 + pr() * 30
    ctx.save()
    ctx.rotate(a)
    const pg = ctx.createLinearGradient(0, 0, len, 0)
    pg.addColorStop(0, 'rgba(226,214,184,0.92)')
    pg.addColorStop(1, 'rgba(246,240,224,0.9)')
    ctx.fillStyle = pg
    ctx.beginPath()
    ctx.ellipse(len * 0.56, 0, len * 0.47, 12 + pr() * 4, (pr() - 0.5) * 0.06, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(150,128,90,0.25)'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.strokeStyle = 'rgba(150,128,90,0.14)'
    ctx.beginPath()
    ctx.moveTo(len * 0.2, 0)
    ctx.lineTo(len * 0.95, 0)
    ctx.stroke()
    ctx.restore()
  }
  // centre
  const cg = ctx.createRadialGradient(-6, -6, 4, 0, 0, 42)
  cg.addColorStop(0, '#d9a93a')
  cg.addColorStop(1, '#a87020')
  ctx.fillStyle = cg
  ctx.beginPath()
  ctx.arc(0, 0, 40, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(110,64,10,0.35)'
  for (let i = 0; i < 110; i++) {
    const a = i * 2.39996
    const rr = Math.sqrt(i / 110) * 37
    ctx.beginPath()
    ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 1.9, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** The inside of the front cover: a pressed daisy under a strip of tape, and the date in pencil. */
export function drawEndpaper(ctx: CanvasRenderingContext2D) {
  drawPaper(ctx, 'endpaper', 4, false)
  ctx.save()
  const cx = PW * 0.47
  const cy = PH * 0.47
  ctx.translate(cx, cy)
  ctx.rotate(-0.38)
  drawPressedDaisy(ctx)
  // tape across the stem
  ctx.rotate(0.85)
  tape(ctx, 60, 330, 230, 56, 0)
  ctx.restore()

  // the date, small, in pencil
  ctx.save()
  ctx.font = `italic 400 30px ${FONT_FAMILY}`
  ctx.fillStyle = 'rgba(70,64,58,0.6)'
  ctx.textAlign = 'right'
  ctx.fillText('21 dezembro 2026', PW - 96, PH - 120)
  ctx.restore()
}

/** a strip of translucent masking tape centred at (x, y) */
function tape(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rot: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.shadowColor = 'rgba(60,40,20,0.12)'
  ctx.shadowBlur = 3
  ctx.shadowOffsetY = 1
  ctx.fillStyle = 'rgba(222,208,176,0.62)'
  ctx.beginPath()
  // torn ends
  const r = mulberry(Math.round(x * 7 + y))
  ctx.moveTo(-w / 2, -h / 2)
  ctx.lineTo(w / 2, -h / 2)
  for (let i = 0; i <= 6; i++) ctx.lineTo(w / 2 + (r() - 0.5) * 6, -h / 2 + (h * i) / 6)
  ctx.lineTo(-w / 2, h / 2)
  for (let i = 6; i >= 0; i--) ctx.lineTo(-w / 2 + (r() - 0.5) * 6, -h / 2 + (h * i) / 6)
  ctx.closePath()
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.fillStyle = 'rgba(255,255,255,0.08)'
  ctx.fillRect(-w / 2, -h / 2, w, h * 0.35)
  ctx.restore()
}

/* ---------------------------------------------------------------- doodles */

const tinted: Record<string, HTMLCanvasElement> = {}
function inkVersion(key: string, color: string) {
  const id = key + color
  if (tinted[id]) return tinted[id]
  const im = images[key]
  const c = document.createElement('canvas')
  c.width = im.naturalWidth
  c.height = im.naturalHeight
  const x = c.getContext('2d')!
  x.drawImage(im, 0, 0)
  x.globalCompositeOperation = 'source-in'
  x.fillStyle = color
  x.fillRect(0, 0, c.width, c.height)
  tinted[id] = c
  return c
}

/** a printed piece glued onto the page: soft contact shadow, a little multiply so it sits in the paper */
function pasted(ctx: CanvasRenderingContext2D, im: HTMLImageElement | undefined, cx: number, cy: number, h: number, rot: number) {
  if (!im?.naturalWidth) return 0
  const w = (h * im.naturalWidth) / im.naturalHeight
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(rot)
  ctx.shadowColor = 'rgba(50,32,16,0.22)'
  ctx.shadowBlur = 5
  ctx.shadowOffsetY = 2
  ctx.drawImage(im, -w / 2, -h / 2, w, h)
  ctx.shadowColor = 'transparent'
  ctx.globalAlpha = 0.18
  ctx.globalCompositeOperation = 'multiply'
  ctx.drawImage(im, -w / 2, -h / 2, w, h)
  ctx.restore()
  return w
}

function drawPlayingCard(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.save()
  ctx.shadowColor = 'rgba(40,24,12,0.22)'
  ctx.shadowBlur = 6
  ctx.shadowOffsetY = 2
  roundRect(ctx, -w / 2, -h / 2, w, h, w * 0.07)
  ctx.fillStyle = '#f8f4ea'
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = 'rgba(30,30,30,0.35)'
  ctx.lineWidth = 1.5
  roundRect(ctx, -w / 2, -h / 2, w, h, w * 0.07)
  ctx.stroke()
  const heart = images['heart']
  ctx.fillStyle = '#a8141b'
  ctx.font = `600 ${w * 0.19}px "Cormorant Garamond", serif`
  ctx.textAlign = 'center'
  ctx.fillText('A', -w * 0.35, -h * 0.31)
  ctx.save()
  ctx.rotate(Math.PI)
  ctx.fillText('A', -w * 0.35, -h * 0.31)
  ctx.restore()
  if (heart?.naturalWidth) {
    const s = w * 0.11
    ctx.drawImage(heart, -w * 0.35 - s / 2, -h * 0.28, s, s)
    ctx.drawImage(heart, w * 0.35 - s / 2, h * 0.28 - s, s, s)
    const c = w * 0.42
    ctx.drawImage(heart, -c / 2, -c / 2, c, c * 1.05)
  }
  tape(ctx, -w * 0.05, -h / 2 + 4, w * 0.62, 34, -0.12)
}

/**
 * An original little plush (a round orange tabby) hanging from a claw,
 * sketched in ink with a light watercolour wash.
 */
function drawPlush(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const s = Math.min(w / 1.1, h)
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const bodyY = s * 0.14
  // wash first (sits under the ink)
  ctx.fillStyle = 'rgba(214,128,58,0.42)'
  ctx.beginPath()
  ctx.ellipse(s * 0.01, bodyY + s * 0.13, s * 0.31, s * 0.23, 0.05, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(-s * 0.01, bodyY - s * 0.1, s * 0.28, s * 0.22, -0.04, 0, Math.PI * 2)
  ctx.fill()
  // ink
  ctx.strokeStyle = INK(0.82)
  ctx.lineWidth = 2.6
  // claw
  ctx.beginPath()
  ctx.moveTo(-s * 0.02, -h / 2)
  ctx.lineTo(-s * 0.02, -s * 0.36)
  ctx.moveTo(-s * 0.15, -s * 0.34)
  ctx.lineTo(s * 0.11, -s * 0.34)
  ctx.moveTo(-s * 0.13, -s * 0.34)
  ctx.quadraticCurveTo(-s * 0.27, -s * 0.24, -s * 0.2, -s * 0.13)
  ctx.moveTo(s * 0.09, -s * 0.34)
  ctx.quadraticCurveTo(s * 0.23, -s * 0.24, s * 0.16, -s * 0.13)
  ctx.stroke()
  // body + head
  ctx.beginPath()
  ctx.ellipse(0, bodyY + s * 0.12, s * 0.32, s * 0.24, 0, 0.2, Math.PI - 0.2)
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(0, bodyY - s * 0.1, s * 0.28, s * 0.22, 0, 0, Math.PI * 2)
  ctx.stroke()
  // ears
  ctx.beginPath()
  ctx.moveTo(-s * 0.24, bodyY - s * 0.2)
  ctx.lineTo(-s * 0.2, bodyY - s * 0.38)
  ctx.lineTo(-s * 0.08, bodyY - s * 0.3)
  ctx.moveTo(s * 0.24, bodyY - s * 0.2)
  ctx.lineTo(s * 0.2, bodyY - s * 0.38)
  ctx.lineTo(s * 0.08, bodyY - s * 0.3)
  ctx.stroke()
  // paws
  ctx.beginPath()
  ctx.arc(-s * 0.12, bodyY + s * 0.33, s * 0.05, Math.PI * 0.1, Math.PI * 0.9)
  ctx.arc(s * 0.12, bodyY + s * 0.33, s * 0.05, Math.PI * 0.1, Math.PI * 0.9)
  ctx.stroke()
  // stripes
  ctx.strokeStyle = 'rgba(132,64,22,0.7)'
  ctx.lineWidth = 3
  for (const dx of [-0.06, 0, 0.06]) {
    ctx.beginPath()
    ctx.moveTo(s * dx, bodyY - s * 0.31)
    ctx.lineTo(s * dx * 0.8, bodyY - s * 0.24)
    ctx.stroke()
  }
  for (const sgn of [-1, 1])
    for (let i = 0; i < 3; i++) {
      ctx.beginPath()
      ctx.moveTo(sgn * s * 0.31, bodyY + s * (0.05 + i * 0.07))
      ctx.lineTo(sgn * s * 0.21, bodyY + s * (0.07 + i * 0.07))
      ctx.stroke()
    }
  // closed eyes, nose, mouth
  ctx.strokeStyle = INK(0.85)
  ctx.lineWidth = 2.6
  for (const sgn of [-1, 1]) {
    ctx.beginPath()
    ctx.arc(sgn * s * 0.1, bodyY - s * 0.11, s * 0.04, Math.PI * 1.15, Math.PI * 1.85)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.moveTo(-s * 0.035, bodyY - s * 0.01)
  ctx.quadraticCurveTo(-s * 0.017, bodyY + s * 0.018, 0, bodyY - s * 0.015)
  ctx.quadraticCurveTo(s * 0.017, bodyY + s * 0.018, s * 0.035, bodyY - s * 0.01)
  ctx.stroke()
  ctx.restore()
}

function drawTea(ctx: CanvasRenderingContext2D, w: number, h: number) {
  // Alice and Coraline sharing tea: three pieces cut from the references, glued side by side
  pasted(ctx, images['alice'], -w * 0.31, h * 0.01, h * 1.0, -0.05)
  pasted(ctx, images['teapot'], -w * 0.005, h * 0.17, h * 0.58, 0.03)
  pasted(ctx, images['doll'], w * 0.3, h * 0.02, h * 0.96, 0.05)
  tape(ctx, -w * 0.31, -h * 0.47, 110, 30, -0.2)
  tape(ctx, w * 0.31, -h * 0.45, 110, 30, 0.16)
}

function drawDoodle(ctx: CanvasRenderingContext2D, d: DoodleItem) {
  ctx.save()
  ctx.translate(d.x, d.y)
  ctx.rotate(d.rot)
  const { w, h } = d
  switch (d.style) {
    case 'sewn': {
      // a real button, sewn onto the page with red thread
      const b = images['button']
      if (b?.naturalWidth) {
        const s = h
        ctx.save()
        ctx.shadowColor = 'rgba(0,0,0,0.3)'
        ctx.shadowBlur = 5
        ctx.shadowOffsetY = 2
        ctx.drawImage(b, -s / 2, -s / 2, s, s)
        ctx.restore()
        ctx.strokeStyle = '#7d1c1c'
        ctx.lineWidth = 3
        ctx.lineCap = 'round'
        const o = s * 0.115
        ctx.beginPath()
        ctx.moveTo(-o, -o)
        ctx.lineTo(o, o)
        ctx.moveTo(o, -o)
        ctx.lineTo(-o, o)
        ctx.stroke()
      }
      break
    }
    case 'ink': {
      const im = images[d.id]
      if (!im?.naturalWidth) break
      ctx.globalAlpha = 0.86
      // the key is drawn lying on its side
      ctx.rotate(-Math.PI / 2)
      ctx.drawImage(inkVersion(d.id, '#1a2030'), -h / 2, -w / 2, h, w)
      break
    }
    case 'pasted': {
      if (d.id === 'tea') drawTea(ctx, w, h)
      else {
        pasted(ctx, images[d.id], 0, 0, h, 0)
        tape(ctx, 0, -h / 2 + 6, w * 0.5, 30, -0.1)
      }
      break
    }
    case 'drawn': {
      if (d.id === 'card') drawPlayingCard(ctx, w, h)
      else if (d.id === 'plush') {
        const custom = images.plush_custom
        if (custom?.naturalWidth) {
          pasted(ctx, custom, 0, 0, h, 0)
        } else drawPlush(ctx, w, h)
      }
      break
    }
  }
  ctx.restore()
}

/* ---------------------------------------------------------------- renderer */

interface FaceSlot {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  tex: THREE.CanvasTexture
  used: number
}

/**
 * Renders complete pages to canvases (once), keeping only a few on the GPU at a time.
 * Faces are numbered as in a real notebook: face 2k is the front (recto) of leaf k,
 * face 2k+1 its back (verso).
 */
export class PageRenderer {
  res: number
  scale: number
  layout: Layout
  slots = new Map<number, FaceSlot>()
  maxSlots: number
  blank: { recto: THREE.CanvasTexture; verso: THREE.CanvasTexture }
  endpaper: THREE.CanvasTexture
  paper: { recto: HTMLCanvasElement; verso: HTMLCanvasElement }
  frame = 0
  anisotropy = 8
  private scratch: HTMLCanvasElement | null = null

  constructor(layout: Layout, res: number, maxSlots = 6) {
    this.layout = layout
    this.res = res
    this.scale = res / PW
    this.maxSlots = maxSlots
    const mk = (kind: 'recto' | 'verso') => {
      const c = this.makeCanvas()
      drawPaper(c.getContext('2d')!, kind, kind === 'recto' ? 2 : 3)
      return c
    }
    this.paper = { recto: mk('recto'), verso: mk('verso') }
    this.blank = { recto: this.makeTex(this.paper.recto), verso: this.makeTex(this.paper.verso) }
    const ep = this.makeCanvas()
    drawEndpaper(ep.getContext('2d')!)
    this.endpaper = this.makeTex(ep)
  }

  get faceCount() {
    return this.layout.faces.length
  }

  makeCanvas() {
    const c = document.createElement('canvas')
    c.width = this.res
    c.height = Math.round((this.res * PH) / PW)
    const x = c.getContext('2d')!
    x.setTransform(this.scale, 0, 0, this.scale, 0, 0)
    return c
  }

  makeTex(c: HTMLCanvasElement) {
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = this.anisotropy
    t.minFilter = THREE.LinearMipmapLinearFilter
    t.generateMipmaps = true
    return t
  }

  setAnisotropy(a: number) {
    this.anisotropy = a
    for (const t of [this.blank.recto, this.blank.verso, this.endpaper]) t.anisotropy = a
    for (const s of this.slots.values()) s.tex.anisotropy = a
  }

  /** words + pieces of one face; mirrored and faint when it's the ink showing through from the back */
  private drawContent(ctx: CanvasRenderingContext2D, face: number, showThrough: boolean) {
    const f = this.layout.faces[face]
    if (!f) return
    ctx.save()
    if (showThrough) {
      // drawn at full strength on a scratch canvas; faded and softened once in drawFace
      ctx.translate(PW, 0)
      ctx.scale(-1, 1)
    }
    ctx.font = FONT
    ctx.textBaseline = 'alphabetic'
    for (const w of f.words) {
      ctx.save()
      if (w.font) ctx.font = w.font
      ctx.translate(w.x, w.y)
      ctx.rotate(w.rot)
      if (showThrough) {
        ctx.fillStyle = INK(1)
        ctx.fillText(w.text, 0, 0)
      } else {
        const ink = TEXT_INK(w.alpha)
        ctx.fillStyle = ink
        ctx.fillText(w.text, 0, 0)
        ctx.strokeStyle = ink
        ctx.lineJoin = 'round'
        ctx.lineWidth = fontPx(ctx.font) * TEXT_WEIGHT
        ctx.strokeText(w.text, 0, 0)
      }
      ctx.restore()
    }
    for (const st of f.strokes) {
      // a fine printed rule with a small lozenge at its centre
      ctx.fillStyle = INK(showThrough ? 1 : 0.7)
      const hw = st.w / 2
      ctx.fillRect(st.cx - hw, st.y - 0.8, hw - 14, 1.6)
      ctx.fillRect(st.cx + 14, st.y - 0.8, hw - 14, 1.6)
      ctx.beginPath()
      ctx.moveTo(st.cx, st.y - 6)
      ctx.lineTo(st.cx + 6, st.y)
      ctx.lineTo(st.cx, st.y + 6)
      ctx.lineTo(st.cx - 6, st.y)
      ctx.closePath()
      ctx.fill()
    }
    if (!showThrough && f.words.length) {
      // the page number, small and quiet, centred in the foot
      ctx.font = `400 ${Math.round(FONT_SIZE * 0.62)}px ${FONT_FAMILY}`
      ctx.fillStyle = TEXT_INK(0.62)
      ctx.textAlign = 'center'
      ctx.fillText(String(f.folio), PW / 2, folioY())
      ctx.textAlign = 'left'
    }
    if (!showThrough) for (const d of f.doodles) drawDoodle(ctx, d)
    ctx.restore()
  }

  private drawFace(ctx: CanvasRenderingContext2D, face: number) {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
    ctx.drawImage(face % 2 === 0 ? this.paper.recto : this.paper.verso, 0, 0)
    // the ink of the other side, showing through faintly (one blur for the whole page)
    if (this.hasContent(face ^ 1)) {
      if (!this.scratch) this.scratch = this.makeCanvas()
      const sc = this.scratch.getContext('2d')!
      sc.setTransform(1, 0, 0, 1, 0, 0)
      sc.clearRect(0, 0, this.scratch.width, this.scratch.height)
      sc.setTransform(this.scale, 0, 0, this.scale, 0, 0)
      this.drawContent(sc, face ^ 1, true)
      ctx.save()
      // dark printing ink shows through ivory paper only as a ghost
      ctx.globalAlpha = 0.012
      ctx.filter = 'blur(2px)'
      ctx.drawImage(this.scratch, 0, 0)
      ctx.restore()
    }
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0)
    this.drawContent(ctx, face, false)
    // the binding thread shows in the fold at the middle of each signature (8 leaves)
    const leaf = face >> 1
    if (face % 2 === 0 ? leaf % 8 === 4 : (leaf + 1) % 8 === 4) drawStitches(ctx, face % 2 === 0 ? 0 : PW)
  }

  private getSlot(face: number): FaceSlot {
    let slot = this.slots.get(face)
    if (!slot) {
      if (this.slots.size >= this.maxSlots) {
        let oldest = -1
        let oldestUsed = Infinity
        for (const [f, s] of this.slots) if (s.used < oldestUsed) ((oldest = f), (oldestUsed = s.used))
        slot = this.slots.get(oldest)!
        this.slots.delete(oldest)
      } else {
        const canvas = this.makeCanvas()
        slot = { canvas, ctx: canvas.getContext('2d')!, tex: this.makeTex(canvas), used: 0 }
      }
      this.drawFace(slot.ctx, face)
      slot.tex.needsUpdate = true
      this.slots.set(face, slot)
    }
    slot.used = this.frame
    return slot
  }

  /** true when a face has writing (or a piece) on it */
  hasContent(face: number) {
    return face >= 0 && face < this.layout.faces.length
  }

  /** texture for a face; blank paper when the face is empty */
  texture(face: number): THREE.Texture {
    // a blank face whose back has writing still shows it through
    if (!this.hasContent(face) && !this.hasContent(face ^ 1)) return face % 2 === 0 ? this.blank.recto : this.blank.verso
    return this.getSlot(face).tex
  }

  tick() {
    this.frame++
  }

  debugFace(face: number) {
    const c = this.makeCanvas()
    this.drawFace(c.getContext('2d')!, face)
    return c.toDataURL('image/jpeg', 0.85)
  }

  dispose() {
    for (const s of this.slots.values()) s.tex.dispose()
    this.blank.recto.dispose()
    this.blank.verso.dispose()
    this.endpaper.dispose()
  }
}
