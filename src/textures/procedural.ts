import * as THREE from 'three'

function rng(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!] as const
}

function tex(c: HTMLCanvasElement, srgb = true, repeat?: [number, number]) {
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(repeat[0], repeat[1])
  }
  return t
}

/** smooth value noise 1D (for wood grain warping) */
function makeNoise1(seed: number) {
  const r = rng(seed)
  const v = Array.from({ length: 512 }, () => r())
  return (x: number) => {
    const i = Math.floor(x)
    const f = x - i
    const a = v[((i % 512) + 512) % 512]
    const b = v[(((i + 1) % 512) + 512) % 512]
    const s = f * f * (3 - 2 * f)
    return a + (b - a) * s
  }
}

const cache: Record<string, any> = {}

/** Night through the window: deep blue sky, moon halo, stars, a garden silhouette. */
export function nightTexture() {
  if (cache.night) return cache.night
  const W = 1024
  const H = 1024
  const [c, x] = canvas(W, H)
  const r = rng(77)
  const g = x.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, '#0b1430')
  g.addColorStop(0.55, '#1b3160')
  g.addColorStop(1, '#2c4a78')
  x.fillStyle = g
  x.fillRect(0, 0, W, H)
  for (let i = 0; i < 260; i++) {
    const a = r()
    x.fillStyle = `rgba(230,235,255,${0.25 + a * 0.7})`
    x.beginPath()
    x.arc(r() * W, r() * H * 0.7, a * 1.6 + 0.3, 0, Math.PI * 2)
    x.fill()
  }
  // moon
  const mx = W * 0.68
  const my = H * 0.24
  const halo = x.createRadialGradient(mx, my, 20, mx, my, 280)
  halo.addColorStop(0, 'rgba(220,230,255,0.55)')
  halo.addColorStop(0.3, 'rgba(150,175,230,0.18)')
  halo.addColorStop(1, 'rgba(100,130,200,0)')
  x.fillStyle = halo
  x.fillRect(0, 0, W, H)
  x.fillStyle = '#eef1ff'
  x.beginPath()
  x.arc(mx, my, 56, 0, Math.PI * 2)
  x.fill()
  x.fillStyle = 'rgba(160,170,200,0.25)'
  for (const [dx, dy, rr] of [[-14, -10, 12], [18, 12, 9], [6, 24, 6], [-20, 20, 7]]) {
    x.beginPath()
    x.arc(mx + dx, my + dy, rr, 0, Math.PI * 2)
    x.fill()
  }
  // mist band
  const mist = x.createLinearGradient(0, H * 0.6, 0, H * 0.85)
  mist.addColorStop(0, 'rgba(120,150,200,0)')
  mist.addColorStop(1, 'rgba(120,150,200,0.25)')
  x.fillStyle = mist
  x.fillRect(0, 0, W, H)
  // trees & fence silhouette
  x.fillStyle = '#060a16'
  x.beginPath()
  x.moveTo(0, H)
  for (let xx = 0; xx <= W; xx += 16) {
    const hh = H * 0.78 - Math.abs(Math.sin(xx * 0.011) * 90) - r() * 30 - (xx > W * 0.15 && xx < W * 0.35 ? 160 : 0)
    x.lineTo(xx, hh)
  }
  x.lineTo(W, H)
  x.fill()
  // a bare tree
  x.strokeStyle = '#060a16'
  const branch = (bx: number, by: number, ang: number, len: number, w: number, d: number) => {
    if (d === 0) return
    const ex = bx + Math.cos(ang) * len
    const ey = by + Math.sin(ang) * len
    x.lineWidth = w
    x.beginPath()
    x.moveTo(bx, by)
    x.lineTo(ex, ey)
    x.stroke()
    branch(ex, ey, ang - 0.35 - r() * 0.3, len * 0.72, w * 0.68, d - 1)
    branch(ex, ey, ang + 0.3 + r() * 0.3, len * 0.7, w * 0.68, d - 1)
  }
  branch(W * 0.2, H * 0.9, -Math.PI / 2 - 0.05, 170, 22, 7)
  cache.night = tex(c)
  return cache.night
}

/** Generic aged paper with faint scribble lines (loose notes on the desk). */
export function notePaperTexture(seed: number, lines = true) {
  const key = 'note' + seed + lines
  if (cache[key]) return cache[key]
  const [c, x] = canvas(512, 680)
  const r = rng(seed)
  x.fillStyle = '#ebe1cb'
  x.fillRect(0, 0, 512, 680)
  const g = x.createRadialGradient(256, 340, 80, 256, 340, 480)
  g.addColorStop(0, 'rgba(255,255,255,0.08)')
  g.addColorStop(1, 'rgba(120,90,50,0.2)')
  x.fillStyle = g
  x.fillRect(0, 0, 512, 680)
  if (lines) {
    x.strokeStyle = 'rgba(110,100,90,0.25)'
    for (let y = 90; y < 660; y += 30) {
      x.beginPath()
      x.moveTo(20, y)
      x.lineTo(492, y)
      x.stroke()
    }
  }
  // illegible pencil scribbles
  x.strokeStyle = 'rgba(60,60,70,0.35)'
  x.lineWidth = 1.4
  for (let y = 84; y < 600; y += 30) {
    if (r() < 0.25) continue
    let xx = 40 + r() * 20
    const end = 120 + r() * 340
    x.beginPath()
    x.moveTo(xx, y)
    while (xx < end) {
      const step = 6 + r() * 8
      x.quadraticCurveTo(xx + step / 2, y - 6 - r() * 8, xx + step, y - r() * 3)
      xx += step
      if (r() < 0.12) xx += 10
      x.moveTo(xx, y)
    }
    x.stroke()
  }
  cache[key] = tex(c)
  return cache[key]
}

/** Old book cover cloth. */
export function clothTexture(color: string, seed: number, title = true) {
  const key = 'cloth' + color + seed
  if (cache[key]) return cache[key]
  const [c, x] = canvas(256, 256)
  const r = rng(seed)
  x.fillStyle = color
  x.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 2500; i++) {
    x.fillStyle = `rgba(0,0,0,${r() * 0.12})`
    x.fillRect(r() * 256, r() * 256, 1, 2)
    x.fillStyle = `rgba(255,255,255,${r() * 0.05})`
    x.fillRect(r() * 256, r() * 256, 2, 1)
  }
  if (title) {
    x.strokeStyle = 'rgba(210,170,90,0.6)'
    x.lineWidth = 3
    x.strokeRect(18, 18, 220, 220)
    x.lineWidth = 1
    x.strokeRect(26, 26, 204, 204)
  }
  cache[key] = tex(c)
  return cache[key]
}
