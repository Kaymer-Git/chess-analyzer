"""What stands around the board: trees, rocks, ruins and so on, each a model of its own.

`python scenery.py medieval` writes assets/scenery/medieval.glb. Sizes are in squares.
Where things stand is decided in the app, in environments/dioramas.js.
"""

import sys

import bpy  # noqa: F401  (must come first: it brings mathutils)
import numpy as np

import equipment as eq
from castles import Castle, banner, block, column, courses, roof, storey, wall
from export import Glb, pack
from build import assemble, occlusion, reduce
from figure import join
from mesh import *
from textures import OUT

LEAF, BARK = {"mat": HAIR, "sharp": 180}, {"mat": WOOD, "color": TIMBER}


def leaves(at, way, length, width, color, rng, droop=0.3):
    """Single leaves or needles: a folded diamond each. `at` and `way` are n x 3."""
    n = len(at)
    way = way / (np.linalg.norm(way, axis=1, keepdims=True) + 1e-9)
    side = np.cross(way, rng.normal(size=(n, 3)))
    side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9
    k = rng.uniform(0.7, 1.25, (n, 1)) * length
    mid = at + way * k * 0.5
    tip = at + way * k - [[0, droop, 0]] * k * 0.5
    v = np.stack([at, mid + side * width * 0.5, tip, mid - side * width * 0.5], 1).reshape(-1, 3)
    return Mesh(v, [np.arange(4 * n).reshape(-1, 4)], color=color, **LEAF)


def limb(a, b, r0, r1, rng, bend=0.08, n=7, sides=6):
    t = np.linspace(0, 1, n)[:, None]
    path = a + (b - a) * t + rng.normal(size=(1, 3)) * bend * np.linalg.norm(b - a) * np.sin(t * np.pi)
    return tube(path, (r0 + (r1 - r0) * t)[:, 0], sides, **BARK), path


def conifer(h=2.6, seed=1):
    rng = np.random.default_rng(seed)
    trunk, _ = limb(np.zeros(3), np.array([0.02, h * 0.97, 0.02]), 0.075, 0.008, rng, 0.01, 12, 8)
    parts, at, way = [trunk], [], []
    for y in np.arange(0.13, 0.975, 0.022):
        reach = (1 - y) ** 0.85 * h * 0.27 * rng.uniform(0.85, 1.15) + 0.03
        for _ in range(4):
            a = rng.uniform(0, 2 * np.pi)
            out = np.array([np.sin(a), 0, np.cos(a)])
            root = np.array([0, y * h, 0])
            end = root + out * reach + [0, -0.22 * reach * (1 - y) + 0.1 * y * reach, 0]
            t = np.linspace(0, 1, 5)[:, None]
            path = root + (end - root) * t - np.array([0, 0.1 * reach, 0]) * np.sin(t * np.pi)
            parts.append(tube(path, np.linspace(0.011, 0.002, 5) * (1.2 - y), 4, **BARK))
            m = int(26 * reach / 0.5) + 6
            s = rng.uniform(0.12, 1, m)[:, None]
            across = np.cross(out, [0, 1, 0]) * rng.choice([-1, 1], (m, 1))
            at.append(root + (end - root) * s - np.array([0, 0.1 * reach, 0]) * np.sin(s * np.pi) + rng.normal(size=(m, 3)) * 0.008)
            way.append(out * 0.6 + across * rng.uniform(0.4, 1, (m, 1)) + rng.normal(size=(m, 3)) * 0.2 + [0, -0.12, 0])
    at, way = np.concatenate(at), np.concatenate(way)
    return [*parts, leaves(at, way, 0.115, 0.034, GRASS, rng)]


def broadleaf(h=2.0, color=GRASS, seed=1, spread=0.75, leaf=(0.062, 0.05), count=7000, levels=3):
    """A trunk that forks and forks again, with leaves or blossom around the twigs."""
    rng = np.random.default_rng(seed)
    parts, tips = [], []

    def grow(a, way, length, r, level):
        b = a + way * length
        m, path = limb(a, b, r, r * 0.66, rng, 0.09, 7, 8 if level == 0 else 5)
        parts.append(m)
        if level >= levels - 1:
            tips.append(path[2:])
        if level == levels:
            return
        for i in range(3 if level else 4):
            turn = way + rng.normal(size=3) * spread + [0, 0.22, 0]
            start = path[-1 - (i % 2) * 2]
            grow(start, turn / np.linalg.norm(turn), length * rng.uniform(0.58, 0.78), r * 0.6, level + 1)

    grow(np.zeros(3), np.array([0.05, 1, 0.02]), h * 0.36, 0.036 * h, 0)
    if count:
        tips = np.concatenate(tips)
        at = tips[rng.integers(len(tips), size=count)] + rng.normal(size=(count, 3)) * 0.055 * h
        parts.append(leaves(at, rng.normal(size=(count, 3)), *leaf, color, rng))
    return parts


def cypress(h=2.8, seed=3):
    rng = np.random.default_rng(seed)
    n = 7500
    t = rng.random(n) ** 0.9
    a = rng.uniform(0, 2 * np.pi, n)
    r = 0.27 * np.sin(np.clip(t * 0.93 + 0.07, 0, 1) * np.pi) ** 0.62 * (1 - 0.35 * t) * rng.uniform(0.72, 1.05, n) * (1 + 0.12 * np.sin(a * 5 + t * 9))
    at = np.column_stack([np.sin(a) * r, 0.16 + t * (h - 0.16), np.cos(a) * r])
    way = np.column_stack([np.sin(a) * 0.5, np.full(n, 1.0), np.cos(a) * 0.5]) + rng.normal(size=(n, 3)) * 0.25
    inside = smooth([[0, 0.14], [0.15, 0.3], [0.2, h * 0.42], [0.09, h * 0.8], [0, h * 0.95]], DARK)
    return [limb(np.zeros(3), np.array([0, h * 0.5, 0]), 0.06, 0.03, rng, 0)[0], inside, leaves(at, way, 0.11, 0.04, GRASS, rng, 0)]


def smooth(profile, color, mat=PAINT):
    return lathe(smooth_profile(profile, 24), 20, mat=mat, color=color)


def palm(h=2.6, seed=4):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, 1, 46)
    path = np.column_stack([0.32 * t**1.8, t * h, 0.1 * np.sin(t * 2)])
    parts = [tube(path, (0.085 - 0.035 * t) * (1 + 0.13 * (np.arange(46) % 2)), 11, **BARK)]
    top = path[-1]
    at, way = [], []
    for i in range(26):
        a, up = i * 2.4, rng.uniform(-0.25, 1.0)
        s = np.linspace(0, 1, 40)[:, None]
        out = np.array([np.sin(a), 0, np.cos(a)])
        rib = top + out * 1.05 * s * np.cos(up * 0.5) + np.array([0, 1, 0]) * (up * 0.75 * s - 0.95 * s**2.1)
        parts.append(tube(rib[::5], np.linspace(0.012, 0.003, 8), 4, mat=PAINT, color=GRASS))
        side = np.cross(out, [0, 1, 0])
        for k in (-1, 1):
            at.append(rib[3:])
            way.append(side * k + out * 0.55 - np.array([0, 0.35, 0]) + rng.normal(size=(37, 3)) * 0.08)
    parts.append(leaves(np.concatenate(at), np.concatenate(way), 0.3, 0.032, GRASS, rng, 0.35))
    parts += [ball(0.05, 9, mat=WOOD, color=TIMBER).moved(top + [np.sin(k) * 0.07, -0.06, np.cos(k) * 0.07]) for k in (0, 1.3, 2.6, 3.9, 5.2)]
    return parts


def bamboo(h=2.5, seed=5):
    rng = np.random.default_rng(seed)
    parts, at, way = [], [], []
    for i in range(11):
        r = 0.3 * np.sqrt(rng.random())
        a = rng.uniform(0, 6.28)
        tall = h * rng.uniform(0.7, 1.1)
        lean = rng.normal(size=2) * 0.2
        t = np.linspace(0, 1, 40)
        path = np.column_stack([np.sin(a) * r + lean[0] * t**2, t * tall, np.cos(a) * r + lean[1] * t**2])
        parts.append(tube(path, (0.026 - 0.015 * t) * (1 + 0.22 * (np.arange(40) % 4 == 0)), 7, mat=PAINT, color=MAIN, sharp=70))
        for y in range(12, 40, 2):
            for _ in range(3):
                b = rng.uniform(0, 6.28)
                out = np.array([np.sin(b), 0.45, np.cos(b)]) * rng.uniform(0.15, 0.32)
                s = rng.uniform(0.2, 1, 9)[:, None]
                parts.append(tube([path[y], path[y] + out], [0.004, 0.0015], 3, mat=PAINT, color=MAIN))
                at.append(path[y] + out * s)
                way.append(out + rng.normal(size=(9, 3)) * 0.18 - [0, 0.12, 0])
    return [*parts, leaves(np.concatenate(at), np.concatenate(way), 0.15, 0.027, GRASS, rng, 0.6)]


def shrub(r=0.3, seed=6, color=GRASS, count=1500):
    rng = np.random.default_rng(seed)
    d = rng.normal(size=(count, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    d[:, 1] = np.abs(d[:, 1])
    at = d * r * [1.2, 0.85, 1.1] * rng.uniform(0.5, 1, (count, 1)) * (1 + 0.3 * noise(d * 2, 2, seed))[:, None]
    twigs = [tube([[0, 0, 0], p * 0.5 + [0, 0.02, 0], p], [0.012, 0.008, 0.003], 4, **BARK) for p in at[:26]]
    return [*twigs, leaves(at, d + rng.normal(size=(count, 3)) * 0.6, 0.075, 0.042, color, rng)]


def rock(r=0.4, seed=7, flat=0.75):
    m = ball(1, 40, mat=STONE, color=ROCK, sharp=60)
    v = m.v
    for k in range(9):  # broken faces
        n = np.random.default_rng(seed * 100 + k).normal(size=3)
        n /= np.linalg.norm(n)
        over = np.maximum(0, v @ n - (0.62 + 0.03 * k))
        v = v - n * over[:, None] * 0.92
    v = v * (1 + 0.16 * noise(v * 2.1, 4, seed) + 0.05 * noise(v * 9, 3, seed + 1))[:, None]
    return [replace(m, v=v * np.array([1, flat, 0.85]) * r + [0, r * flat * 0.45, 0])]


def ruin(rows=5, long=1.7, seed=8, color=MASONRY):
    """A broken wall of hewn stones, with fallen ones at its foot."""
    rng = np.random.default_rng(seed)
    parts, h = [], 0.15
    for r in range(rows):
        x = -long / 2 + (r % 2) * 0.13
        while x < long / 2:
            w = rng.uniform(0.2, 0.32)
            if r * h < (0.35 + 0.65 * (0.5 + 0.5 * np.sin(x * 2.3 + seed))) * rows * h * rng.uniform(0.82, 1.1):
                parts.append(block((w * 0.97, h * 0.96, 0.27), 0.007, int(rng.integers(99)), color=color).moved([x + w / 2, r * h, rng.normal() * 0.007], (0, rng.normal() * 0.03, 0)))
            x += w
    for _ in range(7):
        parts.append(block((rng.uniform(0.15, 0.28), 0.13, 0.18), 0.009, int(rng.integers(99)), color=color).moved([rng.uniform(-long / 2, long / 2), 0.0, rng.uniform(0.25, 0.55)], (rng.normal() * 0.3, rng.uniform(0, 3), rng.normal() * 0.3)))
    return [join(parts)]


def pillar(h=2.6, broken=False, color=WHITE):
    parts = [replace(p, v=p.v * 1.0) for p in column(h, 0.21, color)]
    parts.insert(0, block((0.8, 0.12, 0.8), 0.006, color=color).moved([0, -0.09, 0]))
    if broken:
        rng = np.random.default_rng(3)
        keep = cut(parts[1], lambda v: v[:, 1] - h * 0.55 - 0.12 * noise(v * 5, 2, 4))
        parts = [parts[0], parts[2], parts[3], thicken(keep, 0.03), lathe([[0.2, h * 0.5], [0, h * 0.53]], 24, mat=STONE, color=color)]
        drum = lathe([[0, -0.17], [0.19, -0.17], [0.19, 0.17], [0, 0.17]], 28, mat=STONE, color=color).moved([0.55, 0.18, 0.3], (0.05, 0.6, np.pi / 2))
        parts += [drum, block((0.5, 0.13, 0.42), 0.02, 3, color=color).moved([-0.55, 0.0, 0.35], (0.1, 0.5, 0.2))]
    return parts


def tent(color=MAIN, stripe=ACCENT):
    n, m = 22, 97
    t, a = np.linspace(0, 1, n)[:, None], np.linspace(0, 2 * np.pi, m)[None]
    r = np.where(t < 0.55, 0.05 + 0.72 * (t / 0.55) ** 1.25, 0.77 + 0.05 * (t - 0.55))
    y = np.where(t < 0.55, 1.5 - 0.72 * (t / 0.55) ** 0.85, 0.78 * (1 - (t - 0.55) / 0.45))
    fold = 0.018 * np.sin(a * 24) * np.minimum(1, t * 2) - 0.04 * np.cos(a * 8) ** 2 * np.sin(np.clip(t / 0.55, 0, 1) * np.pi)
    v = np.stack(np.broadcast_arrays(np.sin(a) * (r + fold), y, np.cos(a) * (r + fold)), -1).reshape(-1, 3)
    f = grid_faces(n, m)
    k = np.tile(np.arange(m - 1), n - 1)
    open_ = (k < 5) | (k > m - 7)
    low = np.repeat(np.arange(n - 1), m - 1) > 12
    band = (k // 12) % 2 == 0
    parts = [thicken(compact(Mesh(v, [f[band == b][(~(open_ & low))[band == b]]], LINEN, c)), 0.008) for b, c in ((True, color), (False, stripe))]
    for i in range(12):  # scallops at the eaves
        b = (i + 0.5) * np.pi / 6
        parts.append(plate([[-0.19, 0.02], [0.19, 0.02], [0.17, -0.07], [0, -0.13], [-0.17, -0.07]], 0.01, 0.3, lambda x, _: -x * x * 0.8, mat=LINEN, color=stripe if i % 2 else color).moved([np.sin(b) * 0.81, 0.79, np.cos(b) * 0.81], (0, b, 0)))
    parts += [rod(1.85, 0.022, **BARK), ball(0.04, 14, mat=GOLD, color=GILT).moved([0, 1.86, 0]), eq.pennant([0, 1.72, 0], 0.36, 0.16, stripe)]
    for i in range(8):
        b = (i + 0.5) * np.pi / 4
        end = np.array([np.sin(b) * 1.15, 0, np.cos(b) * 1.15])
        parts += [tube([[np.sin(b) * 0.79, 0.79, np.cos(b) * 0.79], end + [0, 0.05, 0]], 0.0045, 4, mat=WOOL, color=WHITE), rod(0.12, 0.012, 0.004, **BARK).moved(end + [0, -0.03, 0], (0, b, 0))]
    return parts


def standard(h=2.4, color=ACCENT, device=GILT):
    """A tall banner on a pole."""
    cloth = [replace(p, v=p.v) for p in banner([0.0, 0, 0], 0.62, 1.15, color)]
    n = 30
    v = cloth[0].v
    v[:, 2] += 0.03 * np.sin(v[:, 1] * 7 + v[:, 0] * 4)
    parts = [rod(h, 0.026, 0.018, **BARK), ball(0.045, 14, mat=GOLD, color=GILT).moved([0, h + 0.03, 0]), *[p.moved([0, h - 0.12, 0.045]) for p in cloth]]
    return parts


def torii(w=2.6, h=2.7):
    parts = []
    for x in (-1, 1):
        parts += [rod(h * 0.94, 0.12, 0.1, 24, mat=PAINT, color=ACCENT).moved([x * w * 0.38, 0.12, 0], (0, 0, x * 0.035)), lathe([[0.17, 0], [0.18, 0.18], [0.14, 0.24], [0, 0.24]], 24, mat=STONE, color=DARK).moved([x * w * 0.385, 0, 0])]
    x = np.linspace(-1, 1, 25)
    for y, reach, high, deep, color in ((h, 0.62, 0.16, 0.25, ACCENT), (h + 0.16, 0.655, 0.09, 0.33, DARK)):
        curve = 0.17 * np.abs(x) ** 2.4
        ring_ = [[-deep / 2, 0], [deep / 2, 0], [deep / 2, high], [-deep / 2, high]]
        v = np.concatenate([np.column_stack([x * w * reach, y + curve + b, np.full(25, a)]) for a, b in ring_]).reshape(4, 25, 3).transpose(1, 0, 2).reshape(-1, 3)
        faces = grid_faces(25, 4, wrap_columns=True)
        parts.append(Mesh(v, [np.vstack([faces, [[3, 2, 1, 0], [96, 97, 98, 99]]])], PAINT, color, sharp=40))
    parts += [block((w * 0.98, 0.15, 0.13), 0.002, mat=PAINT, color=ACCENT).moved([0, h * 0.76, 0]), block((0.24, 0.4, 0.09), 0.002, mat=PAINT, color=DARK).moved([0, h * 0.82, 0])]
    rope = np.linspace(-1, 1, 60)
    parts.append(tube(np.column_stack([rope * w * 0.36, h * 0.72 - 0.1 * (1 - rope**2), 0.1 + 0 * rope]), 0.028 + 0.006 * np.sin(rope * 90), 8, mat=WOOL, color=WHITE))
    for k in (-0.5, 0, 0.5):
        zig = [[0, 0], [0.09, 0], [0.09, -0.12], [0.14, -0.12], [0.14, -0.25], [0.04, -0.25], [0.04, -0.13], [0, -0.13]]
        parts.append(plate(zig, 0.006, 0.1, mat=LINEN, color=WHITE).moved([k * w * 0.6, h * 0.65, 0.11]))
    return parts


def lantern_stone():
    s = {"mat": STONE, "color": ROCK}
    return [lathe(p, k, sharp=30, **s).moved([0, y, 0]) for p, k, y in (
        ([[0, 0], [0.24, 0], [0.24, 0.07], [0.15, 0.11]], 6, 0), ([[0.085, 0], [0.075, 0.2], [0.095, 0.24], [0.075, 0.28], [0.085, 0.48]], 20, 0.1),
        ([[0.1, 0], [0.2, 0.07], [0.2, 0.12], [0, 0.12]], 6, 0.57), ([[0.13, 0], [0.13, 0.19], [0, 0.19]], 6, 0.69),
        ([[0.0, -0.01], [0.3, 0], [0.31, 0.05], [0.16, 0.12], [0.05, 0.2], [0, 0.2]], 6, 0.87), ([[0.03, 0], [0.065, 0.05], [0.05, 0.1], [0, 0.15]], 16, 1.06))
    ] + [plate([[-0.045, 0], [0.045, 0], [0.045, 0.11], [-0.045, 0.11]], 0.012, 0.1, mat=PAINT, color=GLOW).moved([np.sin(a) * 0.113, 0.73, np.cos(a) * 0.113], (0, a, 0)) for a in np.arange(6) * np.pi / 3 + np.pi / 6]


def lantern_red():
    a = np.linspace(0, 2 * np.pi, 73)
    y = np.linspace(-1, 1, 15)
    v = np.concatenate([np.column_stack([np.sin(a) * r, np.full(73, h * 0.2), np.cos(a) * r]) for h in y for r in [0.085 + (0.24 - 0.085 + 0.012 * np.abs(np.sin(a * 9))) * np.sqrt(max(0, 1 - h * h))]])
    lamp = [Mesh(v, [grid_faces(15, 73)], LINEN, ACCENT), *[lathe([[0, 0], [0.1, 0], [0.1, 0.04], [0, 0.04]], 24, mat=GOLD, color=GILT).moved([0, s, 0]) for s in (0.18, -0.22)],
            *[tube([[np.sin(k) * 0.05, -0.2, np.cos(k) * 0.05], [np.sin(k) * 0.055, -0.44, np.cos(k) * 0.055]], 0.007, 4, mat=WOOL, color=GILT) for k in np.linspace(0, 6.28, 13)]]
    return [rod(2.0, 0.045, 0.038, 16, mat=PAINT, color=SHADE), tube([[0, 1.95, 0], [0.18, 2.03, 0], [0.42, 2.0, 0]], [0.035, 0.03, 0.022], 8, mat=PAINT, color=SHADE), tube([[0.4, 2.0, 0], [0.4, 1.72, 0]], 0.006, 4, mat=PAINT, color=DARK),
            *[p.moved([0.4, 1.52, 0]) for p in lamp], block((0.3, 0.14, 0.3), 0.005, color=MASONRY)]


def great_wall(seed=2, tower=True):
    c = Castle(seed)
    wall(c, (2.2, 0.95, 0.75), (0, 0, 0), 9, 12, MASONRY, 0.1)
    for x in np.linspace(-0.95, 0.95, 7):
        for z in (-0.3, 0.3):
            c.add(block((0.19, 0.17, 0.09), 0.004, int(x * 30 + 50), color=MASONRY).moved([x, 0.94, z]))
    if tower:
        wall(c, (0.95, 1.5, 0.95), (0, 0, 0), 13, 6, MASONRY, 0.08)
        c.add([p.moved([0, 1.5, 0]) for p in storey(0.7, 0.7, 0.33, MAIN, 5, ACCENT)])
        c.add([p.moved([0, 1.82, 0]) for p in roof(1.2, 1.2, 0.42, 0.12, 14, SHADE, thick=0.025)])
    return c.parts


def obelisk(h=3.2):
    body = lathe([[0.27, 0.25], [0.185, h], [0, h + 0.26]], 4, mat=STONE, color=MASONRY, sharp=20).moved(turn=(0, np.pi / 4, 0))
    parts = [body, block((0.62, 0.14, 0.62), 0.006, color=MASONRY2), block((0.5, 0.13, 0.5), 0.006, color=MASONRY).moved([0, 0.13, 0]),
             lathe([[0.19, h], [0.186, h + 0.004], [0, h + 0.266]], 4, mat=GOLD, color=GILT, sharp=20).moved(turn=(0, np.pi / 4, 0))]
    rng = np.random.default_rng(1)
    signs = [[[-1, -1], [1, -1], [1, 1], [-1, 1]], [[-1, -0.4], [1, -0.4], [1, 0.4], [-1, 0.4]], [[0, -1], [1, 0], [0, 1], [-1, 0]], [[-0.3, -1.2], [0.3, -1.2], [0.3, 0.3], [1, 0.8], [-1, 0.8], [-0.3, 0.3]], [[-1, -0.5], [1, -0.9], [0.4, 0.9]]]
    for face in range(4):
        turn = rotation(0, face * np.pi / 2, 0)
        for y in np.arange(0.5, h - 0.15, 0.17):
            r = (0.27 + (0.185 - 0.27) * (y - 0.25) / (h - 0.25)) * np.cos(np.pi / 4)
            p = plate(np.array(signs[int(rng.integers(5))]) * 0.045, 0.01, 0.25, mat=PAINT, color=DARK).moved([rng.choice([-0.05, 0, 0.05]), y, r - 0.001], (-0.02, 0, 0))
            parts.append(replace(p, v=p.v @ turn.T))
    return parts


def crystals(seed=1):
    rng = np.random.default_rng(seed)
    parts = []
    for i in range(13):
        a, lean, h = rng.uniform(0, 6.28), rng.uniform(0, 0.55), rng.uniform(0.35, 1.25) * (1.3 if i == 0 else 0.8)
        r = 0.07 + 0.06 * h
        p = lathe([[r * 0.75, 0], [r, h * 0.72], [r * 0.25, h * 0.97], [0, h]], 6, mat=STONE, color=GLOW if i % 3 else ACCENT, sharp=10)
        p.v = p.v * (1 + 0.1 * noise(p.v * 4, 1, i))[:, None]
        parts.append(p.moved([np.sin(a) * lean * 0.45, -0.05, np.cos(a) * lean * 0.45], (lean * np.cos(a), 0, -lean * np.sin(a))))
    return [*parts, *[q.moved([np.sin(k) * 0.3, 0, np.cos(k) * 0.3]) for k in (0.5, 2.7, 4.6) for q in rock(0.22, int(k * 10))]]


def fence(seed=1):
    rng = np.random.default_rng(seed)
    parts = [rod(0.62, 0.034, 0.03, 9, **BARK).moved([x, 0, 0], (rng.normal() * 0.05, x, rng.normal() * 0.05)) for x in (-0.8, 0, 0.8)]
    for y in (0.24, 0.47):
        for s in (-1, 1):
            parts.append(tube([[s * 0.86, y + rng.normal() * 0.02, 0.035], [s * 0.4, y + rng.normal() * 0.02, 0.04], [-s * 0.04, y + rng.normal() * 0.02, 0.035]], 0.022, 7, **BARK))
    return parts


SCENERY = {
    "medieval": {"fir": lambda: conifer(2.7, 1), "fir2": lambda: conifer(2.0, 2), "oak": lambda: broadleaf(2.1, seed=3), "tent": tent, "standard": standard, "ruin": ruin, "fence": fence},
    "rome": {"cypress": cypress, "pillar": pillar, "broken": lambda: pillar(broken=True), "olive": lambda: broadleaf(1.5, seed=9, leaf=(0.06, 0.028)), "ruin": lambda: ruin(4, 1.6, 11), "standard": standard},
    "japan": {"torii": torii, "cherry": lambda: broadleaf(2.0, LOCKS, 5, 0.85, (0.05, 0.046), 9000), "cherry2": lambda: broadleaf(1.6, LOCKS, 12, 0.9, (0.05, 0.046), 7500), "lantern": lantern_stone, "pine": lambda: conifer(1.9, 8)},
    "china": {"wall": great_wall, "bamboo": bamboo, "bamboo2": lambda: bamboo(2.1, 15), "lantern": lantern_red, "pine": lambda: conifer(2.0, 9)},
    "egypt": {"palm": palm, "palm2": lambda: palm(2.0, 14), "obelisk": obelisk, "pillar": lambda: pillar(2.4, color=MASONRY), "ruin": lambda: ruin(4, 1.7, 21)},
    "fantasy": {"dead": lambda: broadleaf(2.4, seed=17, count=0, levels=4), "dead2": lambda: broadleaf(1.9, seed=23, count=0, levels=4), "crystals": crystals, "crystals2": lambda: crystals(7), "ruin": lambda: ruin(6, 1.5, 31)},
}
for _name, _set in SCENERY.items():
    _set |= {f"rock{i}": (lambda i=i, n=_name: rock(0.42, 40 + i + len(n) * 7, (0.75, 0.55, 0.95)[i - 1])) for i in (1, 2, 3)} | {"shrub": lambda: shrub()}


if __name__ == "__main__":
    name, file = sys.argv[1], Glb()
    for key, make in SCENERY[name].items():
        parts = make()
        foliage = [p for p in parts if p.sharp == 180]
        solid = [p for p in parts if p.sharp != 180]
        arrays = assemble([*reduce(solid, 9000 if not key.startswith("rock") else 2600), *foliage])
        arrays["ao"] = np.maximum(occlusion(arrays, 24, 0.9), 0.12)
        file.add_still(key, arrays)
        print(name, key, len(arrays["tris"]), flush=True)
    pack(file, OUT / f"scenery/{name}.glb")
