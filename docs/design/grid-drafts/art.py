"""Draws the draft textures from scratch: shapes -> height map -> lit metal / stone. No game art, no source images.
Run with numpy, scipy and pillow: python art.py"""
import math, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ni

OUT = Path(__file__).parent / "art"
rng = np.random.default_rng(7)
g = ni.gaussian_filter


def fbm(h, w, base=160, octaves=6, seed=0, stretch=1.0):
    r = np.random.default_rng(seed)
    out = np.zeros((h, w)); amp = 1.0; s = base
    for _ in range(octaves):
        gh, gw = int(h / s) + 4, int(w / s / stretch) + 4
        n = ni.zoom(r.standard_normal((gh, gw)), (h / (gh - 3), w / (gw - 3)), order=3)[:h, :w]
        out += n * amp; amp *= 0.52; s = max(1.5, s / 2)
    return out / out.std()


def cracks(h, w, seed, n=14):
    im = Image.new("L", (w, h)); d = ImageDraw.Draw(im); r = np.random.default_rng(seed)
    for _ in range(n):
        x, y, a = r.uniform(0, w), r.uniform(0, h), r.uniform(0, 6.28)
        for _ in range(int(r.uniform(20, 90))):
            a += r.normal(0, 0.35); nx, ny = x + math.cos(a) * 9, y + math.sin(a) * 9
            d.line([x, y, nx, ny], fill=255, width=int(r.choice([1, 1, 2]))); x, y = nx, ny
    return g(np.asarray(im) / 255.0, 0.7)


SS = 3  # every shape is drawn three times larger and scaled down, so curves stay smooth


class Pen:
    """Shapes in panel units, rasterised at scale k."""
    def __init__(s, w, h, k):
        s.out = (int(w * k), int(h * k)); s.k = k * SS
        s.im = Image.new("L", (s.out[0] * SS, s.out[1] * SS)); s.d = ImageDraw.Draw(s.im)
    def poly(s, pts, v=255): s.d.polygon([(x * s.k, y * s.k) for x, y in pts], fill=v)
    def dot(s, x, y, r, v=255): k = s.k; s.d.ellipse([(x - r) * k, (y - r) * k, (x + r) * k, (y + r) * k], fill=v)
    def ring(s, x, y, r, w, v=255): s.dot(x, y, r + w / 2, v); s.dot(x, y, r - w / 2, 0)
    def stroke(s, pts, w0, w1=None, v=255):
        w1 = w0 if w1 is None else w1; n = len(pts)
        for i, (x, y) in enumerate(pts): s.dot(x, y, (w0 + (w1 - w0) * i / max(1, n - 1)) / 2, v)
    def rect(s, x0, y0, x1, y1, v=255): k = s.k; s.d.rectangle([x0 * k, y0 * k, x1 * k, y1 * k], fill=v)
    @property
    def a(s): return np.asarray(s.im.resize(s.out, Image.BOX)) / 255.0


def bevel(mask, r, round_=True):
    """Height that rises from the edge of a mask over r pixels."""
    d = np.clip(ni.distance_transform_edt(mask > 0.5) / r, 0, 1)
    return np.sqrt(1 - (1 - d) ** 2) * r if round_ else d * r


def light(H, z=1.0, rough=24.0, L=(-0.35, -0.8, 0.62)):
    gy, gx = np.gradient(H)
    n = np.stack([-gx, -gy, np.full_like(H, z)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    L = np.array(L) / np.linalg.norm(L); hv = L + np.array([0, 0, 1]); hv /= np.linalg.norm(hv)
    return np.clip(n @ L, 0, 1), np.clip(n @ hv, 0, 1) ** rough, n


def ramp(t, stops):
    t = np.clip(t, 0, 1); xs = [s[0] for s in stops]
    return np.stack([np.interp(t, xs, [int(s[1][i:i + 2], 16) / 255 for s in stops]) for i in (1, 3, 5)], -1)


def save(name, rgb, a=None, q=86):
    rgb = np.clip(rgb, 0, 1)
    arr = rgb if a is None else np.dstack([rgb, np.clip(a, 0, 1)])
    im = Image.fromarray((arr * 255 + 0.5).astype(np.uint8))
    im.save(OUT / f"{name}.webp", quality=q, method=6); print(name, im.size, (OUT / f"{name}.webp").stat().st_size // 1024, "KB")


BRONZE = [(0, "#070503"), (0.28, "#241a0f"), (0.5, "#5a4325"), (0.72, "#9c7a44"), (0.9, "#dcb872"), (1, "#fff0c4")]
IRON = [(0, "#040506"), (0.3, "#14181c"), (0.52, "#39424a"), (0.74, "#7d8b96"), (0.92, "#c6d2da"), (1, "#f6fbff")]
GOLD = [(0, "#1d1204"), (0.3, "#5e430f"), (0.55, "#a87f2b"), (0.8, "#e6c264"), (1, "#fff3bf")]


def metal(H, tones, seed=1, z=1.0, rough=18, wear=0.16):
    h, w = H.shape
    nz = fbm(h, w, 40, 5, seed)
    di, sp, n = light(H + nz * 0.10, z, rough)
    refl = 0.5 + 0.5 * np.sin(n[..., 1] * 5.2 + n[..., 0] * 2.0 + 0.6)  # a banded room reflected in the metal
    ao = np.clip(1 + (H - g(H, 5)) * 0.10, 0.35, 1.25)
    t = (0.10 + 0.50 * di + 0.20 * refl * di + 0.55 * sp) * ao + nz * wear * 0.25
    return ramp(t, tones)


def tendril(p, x, y, a, L, turns, pw, w0, w1, eye=True):
    """A flourish whose curvature grows along its length (a clothoid), ending in a round eye."""
    pts, ds, T = [], 0.6, turns * 2 * math.pi
    for i in range(int(L / ds)):
        u = i * ds / L; th = a + T * u ** (pw + 1); x += math.cos(th) * ds; y += math.sin(th) * ds; pts.append((x, y, th))
    p.stroke([q[:2] for q in pts], w0, w1)
    if eye: p.dot(x, y, w1 * 0.85)
    return pts


# ---------------------------------------------------------------- A: carved stone + bronze
W, H_ = 1263, 967


def stone(h, w, seed, lo="#0d0e0e", hi="#6b6a64"):
    n = fbm(h, w, 320, 8, seed); m = fbm(h, w, 700, 3, seed + 1)
    return n, m


def hooded(p, cx, top, s, face=1):
    """A veiled augur: pointed hood, hollow face, mantle with falling folds."""
    def q(pts): return [(cx + face * x * s, top + y * s) for x, y in pts]
    def curve(a, b, c, n=60): return [((1 - t) ** 2 * a[0] + 2 * t * (1 - t) * b[0] + t * t * c[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * b[1] + t * t * c[1]) for t in np.linspace(0, 1, n)]
    body = curve((0, 0), (-26, 8), (-25, 46)) + curve((-25, 46), (-34, 62), (-58, 76)) + curve((-58, 76), (-74, 120), (-70, 250)) + [(-84, 420), (88, 420)] + curve((74, 250), (76, 120), (54, 74)) + curve((54, 74), (34, 62), (26, 44)) + curve((26, 44), (24, 8), (0, 0))
    p.poly(q(body))
    return q, curve


def panel_a():
    k = 1.5; w, h = int(W * k), int(H_ * k)
    n, m = stone(h, w, 3)
    Hm = n * 0.9 + m * 1.2 - cracks(h, w, 5, 26) * 3.2
    gold = np.zeros((h, w))
    figs = []
    for cx, face, top, s in ((420, 1, 46, 1.12), (846, -1, 40, 1.12)):
        # halo: rim, inner rim and rays
        p = Pen(W, H_, k); hy = top + 30
        for i in range(36):
            a = i * math.pi / 18; r1 = 88 if i % 2 else 74
            p.stroke([(cx + math.cos(a) * r, hy + math.sin(a) * r) for r in np.linspace(58, r1, 40)], 3.4, 0.8)
        rays = p.a
        p2 = Pen(W, H_, k); p2.dot(cx, hy, 56); disc = p2.a
        p3 = Pen(W, H_, k); p3.ring(cx, hy, 55, 5); p3r = p3.a
        p4 = Pen(W, H_, k); p4.ring(cx, hy, 47, 1.6); rim2 = p4.a
        Hm += bevel(rays, 3) * 1.3 + bevel(disc, 10) * 0.5 + bevel(p3r, 4) * 1.6 + bevel(rim2, 1.5) * 1.5
        gold = np.maximum(gold, np.maximum(disc * 0.95, np.maximum(rays * 0.75, p3r)))
        p = Pen(W, H_, k); q, curve = hooded(p, cx, top, s, face); bod = p.a
        sink = np.clip((top + 400 * s - np.mgrid[0:h, 0:w][0] / k) / (230 * s), 0, 1) ** 0.8  # the robe dissolves into the rock
        Hm = Hm * (1 - g(bod, 1.2) * 0.55 * sink) + bevel(bod, 30) * 1.3 * sink
        gold *= 1 - bod
        f = Pen(W, H_, k)  # hollow of the hood
        f.poly(q(curve((4, 13), (-13, 20), (-12, 44)) + curve((-12, 44), (0, 60), (16, 44)) + curve((17, 44), (19, 20), (4, 13)))); hol = f.a
        Hm -= bevel(hol, 12) * 2.1
        f = Pen(W, H_, k)  # folds
        for a_, b_, c_ in (((-21, 54), (-2, 100), (-6, 420)), ((23, 54), (8, 92), (20, 420)), ((-42, 80), (-22, 170), (-44, 420)), ((42, 78), (28, 150), (52, 420)), ((-60, 100), (-52, 220), (-70, 420)), ((58, 98), (54, 200), (74, 420)), ((-30, 74), (-8, 150), (-26, 420)), ((-16, 150), (22, 190), (34, 420)), ((-12, 96), (14, 118), (40, 92)), ((-18, 118), (12, 146), (48, 112)), ((-24, 148), (6, 182), (50, 140))):
            f.stroke(q(curve(a_, b_, c_, 420)), 2.0, 5.2)
        Hm -= g(f.a, 2.4) * 8.5 * sink
        figs.append(bod)
    wax = np.zeros((h, w))
    # candles in the lower corners
    for cx, dirs in ((128, 1), (1135, -1)):
        for dx, top, r in ((-74, 742, 15), (-40, 676, 18), (2, 612, 21), (46, 690, 17), (82, 764, 14)):
            x = cx + dirs * dx
            p = Pen(W, H_, k); p.rect(x - r, top, x + r, H_ + 10); p.dot(x, top, r)
            for u, l in ((-0.7, 40), (-0.1, 74), (0.55, 52)): p.stroke([(x + u * r, yy) for yy in np.linspace(top, top + l, 60)], r * 0.72, r * 0.42)
            c = p.a; wax = np.maximum(wax, c); Hm = Hm * (1 - g(c, 1) * 0.5) + bevel(c, r * k * 0.95) * 0.95; gold *= 1 - c
            fl = Pen(W, H_, k); fy = top - r - 6
            fl.stroke([(x + math.sin(t * 2.4) * 2.4, fy - t * r * 2.5) for t in np.linspace(0, 1, 60)], r * 0.95, 0.6)
            fm = fl.a; Hm += bevel(fm, 6) * 0.8; gold = np.maximum(gold, fm)
            figs.append(g(fm, 26 * k / 1.5) * 1.2)
    # scrolls between the gloves / boots and the candles
    p = Pen(W, H_, k)
    for sx, d in ((24, 1), (1239, -1)):
        a0 = 0 if d > 0 else math.pi
        tendril(p, sx, 520, a0 - d * 0.5, 330, d * 1.9, 2, 3, 8); tendril(p, sx, 520, a0 - d * 0.9, 210, -d * 1.5, 1.8, 3, 7)
    Hm += bevel(p.a, 6) * 1.5
    # border moulding of the slab
    yy, xx = np.mgrid[0:h, 0:w]; e = np.minimum(np.minimum(xx, w - xx), np.minimum(yy, h - yy)) / k
    Hm += np.where(e < 10, np.sqrt(np.clip(1 - ((e - 5) / 5) ** 2, 0, 1)) * 6, 0)
    di, sp, _ = light(Hm, 2.2, 10)
    ao = np.clip(1 + (Hm - g(Hm, 14)) * 0.035, 0.35, 1.3)
    pits = fbm(h, w, 9, 3, 77)
    tone = (0.10 + 0.62 * di) * ao * (1 + n * 0.07 + m * 0.07 + pits * 0.035)
    rgb = ramp(tone, [(0, "#060606"), (0.25, "#201f1d"), (0.5, "#514e49"), (0.75, "#8b867c"), (1, "#cfc9ba")])
    rgb = rgb * (1 - wax[..., None] * np.array([0.0, 0.12, 0.34]))
    flake = np.clip(0.72 + 0.35 * fbm(h, w, 26, 5, 21), 0, 1)  # gold leaf, partly flaked off
    gm = np.clip(gold * np.where(flake > 0.5, 1, 0.25), 0, 1); gm = g(gm, 0.8)[..., None]
    rgb = rgb * (1 - gm) + ramp(0.15 + di * 0.62 * ao + sp * 0.35, GOLD) * gm
    glow = sum(f for f in figs if f.max() < 0.999); rgb += glow[..., None] * np.array([0.34, 0.19, 0.05])
    # settle it into the dark: the slots and captions carry the light, not the wall
    cx = np.abs(xx / w - 0.5) * 2; cy = yy / h
    v = 0.98 - 0.22 * np.clip(1 - cx * 1.5, 0, 1) - 0.30 * cx ** 4 - 0.22 * cy
    rgb = rgb * v[..., None] * np.array([1.0, 0.985, 0.95]) * 0.86
    save("a-wall", rgb, q=80)


def frame_a(size=192, band=30):
    """9-slice bronze frame: outer fillet, row of beads, inner fillet, a rosette on each corner."""
    S = size * 2; b = band * 2; yy, xx = np.mgrid[0:S, 0:S]
    e = np.minimum(np.minimum(xx, S - 1 - xx), np.minimum(yy, S - 1 - yy)).astype(float)
    def cord(c, r): return np.sqrt(np.clip(1 - ((e - c) / r) ** 2, 0, 1)) * r
    Hm = cord(7, 6) * 1.2 + cord(b - 8, 5) * 1.3 + np.where((e > 13) & (e < b - 13), 1.2, 0)
    p = Pen(S, S, 1); step = 12.0; c = b / 2
    mid = np.arange(b + step / 2, S - b, step)
    for t in mid:
        for x, y in ((t, c), (t, S - c), (c, t), (S - c, t)): p.dot(x, y, 4.6)
    Hm += bevel(p.a, 5) * 1.35
    m = e < b - 3
    cor = Pen(S, S, 1)
    for x, y in ((c + 3, c + 3), (S - c - 3, c + 3), (c + 3, S - c - 3), (S - c - 3, S - c - 3)): cor.dot(x, y, 31)
    cm = cor.a; Hm = np.where(cm > 0.5, bevel(cm, 9) * 1.0, Hm)
    pet = Pen(S, S, 1); eye = Pen(S, S, 1)
    for x, y in ((c + 3, c + 3), (S - c - 3, c + 3), (c + 3, S - c - 3), (S - c - 3, S - c - 3)):
        for i in range(8):
            a = i * math.pi / 4; pet.stroke([(x + math.cos(a) * r, y + math.sin(a) * r) for r in np.linspace(9, 21, 30)], 5, 9)
        eye.dot(x, y, 7)
    Hm += bevel(pet.a, 5) * 1.2 + bevel(eye.a, 7) * 1.7
    a = np.maximum(m * 1.0, cm); a = g(a.astype(float), 0.6)
    rgb = metal(Hm, BRONZE, 4, 1.1, 16, 0.3)
    im = np.dstack([np.clip(rgb * 0.92, 0, 1), a])
    out = Image.fromarray((im * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS); out.save(OUT / "a-frame.webp", quality=92, method=6); print("a-frame", size)


# ---------------------------------------------------------------- B: black iron tracery + silver filigree
def arch_pts(cx, base, half, spring, n=90):
    """Pointed (equilateral) arch: two arcs struck from the opposite springing points."""
    R = half * 2; l = [(cx - half, base)]
    L = [(cx + half - R * math.cos(t), spring - R * math.sin(t)) for t in np.linspace(0, math.pi / 3, n)]
    Rr = [(cx - half + R * math.cos(t), spring - R * math.sin(t)) for t in np.linspace(math.pi / 3, 0, n)]
    return l + L + Rr + [(cx + half, base)]


def dense(pts, step=0.8):
    out = []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = max(1, int(math.hypot(x1 - x0, y1 - y0) / step)); out += [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n) for i in range(n)]
    return out + [pts[-1]]


def foil(p, cx, cy, r, w, lobes=4, rot=math.pi / 4):
    off = r * 0.52; lr = r * 0.5
    pts = []
    for i in range(lobes):
        a = rot + i * 2 * math.pi / lobes
        for t in np.linspace(-math.pi * 0.62, math.pi * 0.62, 70): pts.append((cx + off * math.cos(a) + lr * math.cos(a + t), cy + off * math.sin(a) + lr * math.sin(a + t)))
    p.stroke(pts, w)


def panel_b():
    k = 1.5; w, h = int(W * k), int(H_ * k)
    p = Pen(W, H_, k); q = Pen(W, H_, k)
    # three great windows: nave in the middle, an aisle on each side
    for cx, half, spring in ((631.5, 252, 455), (212, 160, 300), (1051, 160, 300)):
        p.stroke(dense(arch_pts(cx, H_, half, spring)), 11)
        p.stroke(dense(arch_pts(cx, H_, half - 14, spring + 2)), 4)
        sub = half / 2 - 6
        for s in (-1, 1): q.stroke(dense(arch_pts(cx + s * half / 2, H_, sub, spring + half * 0.42)), 5)
        ry = spring - half * 0.78; rr = half * 0.36
        q.ring(cx, ry, rr, 5)
        foil(q, cx, ry, rr * 0.86, 4.2, 6 if half > 200 else 4, math.pi / 2)
    for x in (22, 400, 863, 1241): p.stroke([(x, y) for y in np.arange(150, H_, 0.8)], 7)
    r = Pen(W, H_, k)
    for x in np.arange(34, W, 46): foil(r, x, 948, 15, 2.4)
    n = fbm(h, w, 200, 8, 11)
    Hm = n * 0.55 + bevel(p.a, 7) * 1.7 + bevel(q.a, 4) * 1.5 + bevel(r.a, 2) * 1.5 - cracks(h, w, 9, 12) * 1.6
    di, sp, _ = light(Hm, 1.9, 14)
    ao = np.clip(1 + (Hm - g(Hm, 12)) * 0.05, 0.3, 1.3)
    rgb = ramp((0.07 + 0.52 * di + 0.22 * sp) * ao * (1 + n * 0.04), [(0, "#030405"), (0.3, "#0f1215"), (0.55, "#262c31"), (0.8, "#56606a"), (1, "#a9b6c0")])
    yy, xx = np.mgrid[0:h, 0:w]
    v = 0.95 - 0.45 * (yy / h) ** 1.4 - 0.25 * (np.abs(xx / w - 0.5) * 2) ** 3
    # moonlight falling through the middle window
    beam = np.exp(-((xx / w - 0.5) / 0.20) ** 2) * np.exp(-(yy / h) * 1.7)
    rgb = rgb * v[..., None] + beam[..., None] * np.array([0.035, 0.055, 0.075])
    save("b-wall", rgb * 0.9, q=82)


def frame_b(size=240, corner=84):
    """Silver filigree: a thin double rail whose corners break into scrollwork."""
    S = size * 3; c = corner * 3
    rail = Pen(S, S, 1); e0 = 12
    for a, w in ((e0, 7), (e0 + 15, 3)):
        for pts in ([(t, a) for t in np.arange(a, S - a, 0.8)], [(t, S - a) for t in np.arange(a, S - a, 0.8)], [(a, t) for t in np.arange(a, S - a, 0.8)], [(S - a, t) for t in np.arange(a, S - a, 0.8)]): rail.stroke(pts, w)
    n = c + 60
    tmp = Pen(n, n, 1)
    # scrolls grow out of the rail, each from the tail of the one before; mirrored across the diagonal
    main = tendril(tmp, 306, 26, math.pi, 560, -1.75, 1.15, 3, 10)
    for f, L, t, w in ((0.16, 130, 1.25, 5), (0.30, 190, 1.35, 7), (0.46, 150, 1.25, 6)):
        x, y, a = main[int(len(main) * f)]; tendril(tmp, x, y, a - 0.25, L, t * 0.9, 1.6, 4, w)
    for f, L in ((0.28, 46), (0.44, 60), (0.60, 58), (0.70, 44)):  # leaf buds on the outer side
        x, y, a = main[int(len(main) * f)]; tendril(tmp, x, y, a - 0.5, L, -0.22, 1, 11, 1.5, False)
    cr = np.maximum(tmp.a, tmp.a.T); dia = Pen(n, n, 1); dia.poly([(20, 44), (44, 20), (68, 44), (44, 68)]); cr = np.maximum(cr, dia.a)
    M = np.zeros((S, S)); M[:n, :n] = cr; M = np.maximum(M, M[:, ::-1]); M = np.maximum(M, M[::-1])
    Hm = bevel(rail.a, 4) * 1.4 + bevel(M, 6) * 1.9
    a = g(np.maximum(rail.a, M), 0.9)
    rgb = metal(Hm, IRON, 6, 1.0, 14, 0.25)
    sh = np.clip(g(np.maximum(rail.a, M), 5) * 0.9, 0, 0.75)  # soft contact shadow
    A = np.maximum(a, sh); rgb = rgb * (a / np.maximum(A, 1e-3))[..., None]
    out = Image.fromarray((np.clip(np.dstack([rgb, A]), 0, 1) * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS)
    out.save(OUT / "b-frame.webp", quality=92, method=6); print("b-frame", size)


def cell_b(size=96):
    S = size * 3; p = Pen(S, S, 1)
    foil(p, S / 2, S / 2, S * 0.40, 8); foil(p, S / 2, S / 2, S * 0.30, 3)
    for x in (0, S):
        for y in (0, S): p.ring(x, y, S * 0.15, 6)
    Hm = bevel(p.a, 5) * 1.2; di, sp, _ = light(Hm, 1.4, 12)
    rgb = ramp(0.02 + di * 0.46 + sp * 0.12, [(0, "#020203"), (0.25, "#07080a"), (0.5, "#171b20"), (1, "#56626d")])
    Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS).save(OUT / "b-cell.webp", quality=90, method=6); print("b-cell")


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    jobs = {"a": [panel_a], "af": [frame_a], "b": [panel_b], "bf": [frame_b, cell_b]}
    for j in sys.argv[1:] or jobs:
        for f in jobs[j]: f()
