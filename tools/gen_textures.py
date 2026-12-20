"""
Procedural PBR texture generator for the scene.

All textures are built from spectrally filtered noise (FFT), which makes them seamless
by construction. Run from the project root:

    python3 tools/gen_textures.py

Outputs go to public/assets/tex/ as WebP (albedo in sRGB, roughness and normal linear).
"""
import os
import numpy as np
from PIL import Image

OUT = 'public/assets/tex'
os.makedirs(OUT, exist_ok=True)
RNG = np.random.default_rng(20261221)


# ----------------------------------------------------------------- helpers

def fnoise(h, w, beta=2.0, sx=1.0, sy=1.0, fmin=0.0, fmax=None, seed=None):
    """Seamless fractal noise: white noise shaped by 1/f^beta. sx/sy stretch the
    spectrum (sx > 1 makes features longer along x). Returns values ~N(0,1)."""
    r = np.random.default_rng(seed) if seed is not None else RNG
    wn = r.standard_normal((h, w))
    F = np.fft.fft2(wn)
    fy = np.fft.fftfreq(h)[:, None] * h
    fx = np.fft.fftfreq(w)[None, :] * w
    f = np.sqrt((fx * sx) ** 2 + (fy * sy) ** 2)
    f[0, 0] = 1
    amp = 1.0 / f ** (beta / 2)
    amp[f < fmin] = 0
    if fmax is not None:
        amp *= np.exp(-(f / fmax) ** 2)
    amp[0, 0] = 0
    n = np.real(np.fft.ifft2(F * amp))
    n -= n.mean()
    n /= n.std() + 1e-9
    return n


def norm01(a):
    a = a - a.min()
    return a / (a.max() + 1e-9)


def blur(a, s):
    """Seamless gaussian blur via FFT (sigma in px)."""
    h, w = a.shape
    fy = np.fft.fftfreq(h)[:, None]
    fx = np.fft.fftfreq(w)[None, :]
    g = np.exp(-2 * (np.pi * s) ** 2 * (fx ** 2 + fy ** 2))
    return np.real(np.fft.ifft2(np.fft.fft2(a) * g))


def normal_from_height(hm, strength):
    """Tangent-space normal map (OpenGL convention, +Y up) from a seamless height map."""
    dx = (np.roll(hm, -1, 1) - np.roll(hm, 1, 1)) * 0.5
    dy = (np.roll(hm, -1, 0) - np.roll(hm, 1, 0)) * 0.5
    nx = -dx * strength
    ny = dy * strength  # image rows go down; GL +Y is up
    nz = np.ones_like(hm)
    l = np.sqrt(nx * nx + ny * ny + nz * nz)
    n = np.stack([nx / l, ny / l, nz / l], -1)
    return ((n * 0.5 + 0.5) * 255).clip(0, 255).astype(np.uint8)


def save_rgb(a, name, q=90):
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGB').save(f'{OUT}/{name}.webp', quality=q, method=6)


def save_gray(a, name, q=90):
    """grey maps are packed as RGB for broad compatibility"""
    g = (np.clip(a, 0, 1) * 255).astype(np.uint8)
    Image.fromarray(np.stack([g, g, g], -1), 'RGB').save(f'{OUT}/{name}.webp', quality=q, method=6)


def lerp(a, b, t):
    return a + (b - a) * t


def col(hexs):
    return np.array([int(hexs[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float64)


# ----------------------------------------------------------------- walnut desk

def wood(S=2048):
    """Quarter-sawn walnut boards running along x, satin varnish. 5 boards per tile."""
    H = W = S
    y = np.arange(H)[:, None].astype(np.float64)
    x = np.arange(W)[None, :].astype(np.float64)
    boards = 5
    bh = H / boards
    bi = np.floor(y / bh).astype(int) * np.ones((1, W), int)
    ly = (y - np.floor(y / bh) * bh) / bh  # 0..1 inside the board

    # flat-sawn growth rings: elongated arches around a slowly wandering centre line
    warp = fnoise(H, W, beta=3.6, sx=4.0, sy=1.0, seed=1) * 0.035
    jitter = fnoise(H, W, beta=3.0, sx=6.0, sy=1.0, seed=9)
    tone = np.zeros((H, W))
    rings = np.zeros((H, W))
    band = np.zeros((H, W))
    X = x / W
    for b in range(boards):
        m = bi == b
        r = np.random.default_rng(100 + b)
        k = int(r.integers(1, 3))
        phase = r.uniform(0, 2 * np.pi)
        c = 0.5 + r.uniform(-0.25, 0.25) + r.uniform(0.04, 0.12) * np.sin(2 * np.pi * k * X + phase) + warp
        d = np.abs(ly - c) + 0.05 * np.abs(np.sin(2 * np.pi * X * k + phase)) ** 2
        freq = r.uniform(9.0, 14.0)
        t = d * freq * (1 + 0.15 * np.sin(2 * np.pi * X + phase * 2)) + jitter * 0.35
        f = t - np.floor(t)
        ring = (np.exp(-((1 - f) / 0.09) ** 2) + np.exp(-(f / 0.04) ** 2) * 0.5) * (0.55 + 0.45 * np.clip(jitter * 0.5 + 0.5, 0, 1))
        rings = np.where(m, ring, rings)
        band = np.where(m, f ** 2.2, band)  # earlywood → latewood gradient
        tone = np.where(m, r.uniform(-0.1, 0.1), tone)

    # long fibres and open pores, strongly elongated along the board
    fib = fnoise(H, W, beta=1.6, sx=30.0, sy=1.0, seed=3)
    fib2 = fnoise(H, W, beta=0.8, sx=18.0, sy=1.0, seed=8)
    pores_n = fnoise(H, W, beta=0.0, sx=10.0, sy=1.0, seed=4)
    pores = np.clip((pores_n - 2.3) * 0.8, 0, 1)
    macro = fnoise(H, W, beta=3.0, seed=5) * 0.5 + fnoise(H, W, beta=2.2, sx=0.3, seed=6) * 0.3

    v = 0.56 + tone + macro * 0.08 + fib * 0.06 + fib2 * 0.025
    v = v - band * 0.12 - rings * 0.11 - pores * 0.3
    v = np.clip(v, 0, 1)
    light = col('#80573a')
    dark = col('#24140b')
    rgb = lerp(dark, light, v[..., None] ** 1.1)
    # walnut latewood leans slightly violet
    rgb += (rings[..., None] * np.array([3, -3, -2]))

    # board seams: a thin V groove, darker
    seam_d = np.minimum(ly, 1 - ly) * bh  # px to the nearest seam
    seam = np.exp(-(seam_d / 1.6) ** 2)
    rgb *= (1 - 0.55 * seam[..., None])

    # height: pores and latewood slightly recessed under the varnish, seams deep
    hm = -pores * 0.6 - rings * 0.12 + fib * 0.05 - blur(seam, 1.2) * 1.1
    hm = blur(hm, 0.7)
    nrm = normal_from_height(hm, 2.2)

    # satin varnish: smoother on the boards, rougher in pores, with gentle wear blotches
    wear = fnoise(H, W, beta=3.0, seed=7)
    rough = 0.36 + 0.07 * wear + pores * 0.25 + seam * 0.3 + rings * 0.03
    save_rgb(rgb, 'wood_albedo')
    save_rgb(nrm, 'wood_normal', 92)
    save_gray(rough, 'wood_rough')


# ----------------------------------------------------------------- leather

def voronoi_f(S, cells, seed, jitter=0.85):
    """Seamless F1/F2 Voronoi distances on an S×S tile with cells×cells jittered points."""
    r = np.random.default_rng(seed)
    pts = (np.arange(cells)[:, None, None] * 0, )  # unused, keep shape clarity
    jit = r.uniform(0.5 - jitter / 2, 0.5 + jitter / 2, (cells, cells, 2))
    cs = S / cells
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float64)
    ci = np.floor(yy / cs).astype(int)
    cj = np.floor(xx / cs).astype(int)
    f1 = np.full((S, S), 1e9)
    f2 = np.full((S, S), 1e9)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            ni = ci + dy
            nj = cj + dx
            jy = jit[ni % cells, nj % cells, 0]
            jx = jit[ni % cells, nj % cells, 1]
            py = (ni + jy) * cs
            px = (nj + jx) * cs
            d = np.sqrt((yy - py) ** 2 + (xx - px) ** 2)
            f2 = np.where(d < f1, f1, np.minimum(f2, d))
            f1 = np.minimum(f1, d)
    return f1 / cs, f2 / cs


def leather(S=1024):
    """Fine pebbled faux-leather (like a classic black notebook cover)."""
    f1, f2 = voronoi_f(S, 72, 11)
    edge = f2 - f1  # 0 at cell borders
    crev = np.exp(-(edge / 0.09) ** 2)
    dome = np.clip(1 - f1 * 1.3, 0, 1) ** 0.6
    fine = fnoise(S, S, beta=1.0, seed=12)
    macro = fnoise(S, S, beta=3.2, seed=13)
    hm = dome * 0.6 - crev * 0.9 + fine * 0.05
    hm = blur(hm, 0.6)
    nrm = normal_from_height(hm, 2.2)
    v = 0.5 + macro * 0.08 - crev * 0.25 + dome * 0.06
    base = col('#1b1b1e')
    rgb = base[None, None, :] * (0.75 + 0.5 * np.clip(v, 0, 1))[..., None]
    rough = 0.64 - dome * 0.05 + crev * 0.1 + macro * 0.025
    save_rgb(rgb, 'leather_albedo')
    save_rgb(nrm, 'leather_normal', 92)
    save_gray(rough, 'leather_rough')


# ----------------------------------------------------------------- paper

def paper(S=1024):
    """Height detail for the notebook pages: soft fibres and tooth."""
    tooth = fnoise(S, S, beta=0.9, seed=21)
    fib = np.zeros((S, S))
    r = np.random.default_rng(22)
    # fibres: short random strokes splatted into the height map
    for _ in range(2600):
        x0, y0 = r.uniform(0, S, 2)
        a = r.uniform(0, np.pi)
        L = r.uniform(6, 26)
        n = int(L)
        xs = (x0 + np.cos(a) * np.linspace(0, L, n)).astype(int) % S
        ys = (y0 + np.sin(a) * np.linspace(0, L, n)).astype(int) % S
        fib[ys, xs] += r.uniform(0.3, 1)
    fib = blur(fib, 0.9)
    hm = tooth * 0.25 + fib * 0.8
    nrm = normal_from_height(hm, 1.0)
    save_rgb(nrm, 'paper_normal', 90)


# ----------------------------------------------------------------- wallpaper

def wallpaper(S=1024):
    """A deep, dusky green-blue damask: the motif is printed in a slightly glossier ink,
    so it only shows where the light grazes the wall."""
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float64) / S
    # a quiet ogee trellis (curved diamond lattice) with a small bud in each cell
    def fd(a):
        return np.abs(((a + 0.5) % 1.0) - 0.5)
    u = xx * 2.0
    v = yy * 3.0
    uc = u + 0.07 * np.sin(2 * np.pi * v)
    l1 = np.exp(-(fd(uc + v) / 0.014) ** 2)
    l2 = np.exp(-(fd(uc - v) / 0.014) ** 2)
    cu = fd(u + 0.5) * 2
    cv = fd(v) * 1.2
    bud = np.exp(-((cu ** 2 + (cv * 1.6) ** 2) / 0.0035))
    m = np.maximum.reduce([l1, l2, bud * 0.9])
    m = blur(m, 1.2)
    paperish = fnoise(S, S, beta=1.4, seed=31)
    macro = fnoise(S, S, beta=3.0, seed=32)
    stripes = (np.sin(xx * np.pi * 2 * 8) * 0.5 + 0.5) ** 8
    base = col('#1e2b2c')
    ink = col('#2c3b36')
    rgb = lerp(base[None, None, :], ink[None, None, :], m[..., None] * 0.6)
    rgb *= (0.92 + 0.05 * paperish + 0.06 * macro + 0.03 * stripes)[..., None]
    hm = m * 0.6 + paperish * 0.08
    nrm = normal_from_height(blur(hm, 0.8), 2.0)
    rough = 0.86 - m * 0.12 + paperish * 0.03
    save_rgb(rgb, 'wall_albedo')
    save_rgb(nrm, 'wall_normal', 90)
    save_gray(rough, 'wall_rough')


# ----------------------------------------------------------------- linen

def linen(S=512):
    """Woven linen: warp/weft threads with slub irregularities."""
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float64)
    T = 8  # px per thread
    slub_x = fnoise(S, S, beta=2.0, sx=20.0, sy=1.0, seed=41)
    slub_y = fnoise(S, S, beta=2.0, sx=1.0, sy=20.0, seed=42)
    wx = np.sin(np.pi * (xx / T + slub_y * 0.15)) ** 2
    wy = np.sin(np.pi * (yy / T + slub_x * 0.15)) ** 2
    over = (np.floor(xx / T) + np.floor(yy / T)) % 2
    hm = np.where(over > 0, wx * 0.7 + wy * 0.3, wy * 0.7 + wx * 0.3) + slub_x * 0.08 + slub_y * 0.08
    nrm = normal_from_height(blur(hm, 0.6), 1.6)
    save_rgb(nrm, 'linen_normal', 90)
    save_gray(0.55 + 0.35 * norm01(hm) * 0 + 0.3, 'linen_rough')


# ----------------------------------------------------------------- stoneware

def stoneware(W=1024, H=512):
    """Matte off-white speckled stoneware glaze, wrapping horizontally around a lathe."""
    sp = fnoise(H, W, beta=0.0, seed=51)
    speck = np.clip((sp - 2.4) * 1.4, 0, 1)
    pool = fnoise(H, W, beta=3.0, sx=1.0, sy=0.4, seed=52)
    fine = fnoise(H, W, beta=1.2, seed=53)
    v = 0.5 + pool * 0.06 + fine * 0.02
    base = col('#d9d2c3')
    rgb = base[None, None, :] * np.clip(v + 0.45, 0, 1.2)[..., None]
    rgb = lerp(rgb, col('#5a4632')[None, None, :], speck[..., None] * 0.85)
    # a darker, glossier band where the glaze pooled near the foot (bottom rows)
    yy = np.arange(H)[:, None] / H
    band = np.clip((yy - 0.86) / 0.05, 0, 1)
    rgb = lerp(rgb, col('#8f8676')[None, None, :], band[..., None] * 0.55)
    rough = 0.42 + pool * 0.05 + speck * 0.2 - band * 0.12
    hm = fine * 0.15 - speck * 0.4 + pool * 0.2
    nrm = normal_from_height(blur(hm, 0.8), 1.2)
    save_rgb(rgb, 'ceramic_albedo')
    save_rgb(nrm, 'ceramic_normal', 90)
    save_gray(rough, 'ceramic_rough')


# ----------------------------------------------------------------- metal wear

def smudge(S=512):
    """Roughness variation for metals: fingerprints, polishing swirls, dust."""
    a = fnoise(S, S, beta=2.6, seed=61)
    b = fnoise(S, S, beta=1.0, seed=62)
    swirls = np.sin(fnoise(S, S, beta=3.4, seed=63) * 6) * 0.5 + 0.5
    rough = 0.5 + a * 0.12 + b * 0.03 + swirls * 0.08
    save_gray(norm01(rough) * 0.6 + 0.2, 'smudge')


def macro(S=512):
    """Large-scale grey variation used to break up tiling."""
    m = fnoise(S, S, beta=3.4, seed=71) * 0.7 + fnoise(S, S, beta=2.2, seed=72) * 0.3
    save_gray(norm01(m), 'macro')


def edges(W=64, H=1024):
    """Fore-edge of the page block: hundreds of slightly uneven sheets."""
    y = np.arange(H)[:, None].astype(np.float64)
    r = np.random.default_rng(81)
    sheets = np.zeros((H, W))
    pos = 0.0
    lines = []
    while pos < H:
        pos += r.uniform(2.2, 3.4)
        lines.append(pos)
    lines = np.array(lines)
    d = np.min(np.abs(y - lines[None, :]), axis=1)[:, None] * np.ones((1, W))
    sheets = np.exp(-(d / 0.7) ** 2)
    wav = fnoise(H, W, beta=2.0, sx=1.0, sy=5.0, seed=82)
    v = 0.92 - sheets * 0.16 + wav * 0.02
    base = col('#efe6d1')
    rgb = base[None, None, :] * v[..., None]
    nrm = normal_from_height(blur(-sheets, 0.5), 1.5)
    save_rgb(rgb, 'edge_albedo')
    save_rgb(nrm, 'edge_normal', 90)


if __name__ == '__main__':
    import sys
    which = sys.argv[1:] or ['wood', 'leather', 'paper', 'wallpaper', 'linen', 'stoneware', 'smudge', 'macro', 'edges']
    for w in which:
        print('·', w)
        globals()[w]()
    print('done →', OUT)
