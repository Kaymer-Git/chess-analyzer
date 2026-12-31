"""The rooks: a fortress for each army, built stone by stone."""

import numpy as np

from equipment import BRASS, circle, pennant
from mesh import *

BLACK = {"mat": PAINT, "color": DARK}


class Castle:
    body = None
    shift = np.zeros(3)

    def __init__(self, seed=1):
        self.parts = []
        self.rng = np.random.default_rng(seed)

    def add(self, *meshes):
        for m in meshes:
            for part in m if isinstance(m, list) else [m]:
                self.parts.append(replace(part, bone="spine"))
        return self


def block(size, chip=0.0, seed=0, **kw):
    """A hewn stone with worn edges, standing on y = 0."""
    w, h, d = size
    t = np.array([-0.5, -0.42, 0, 0.42, 0.5])
    b = 0.08 * min(size)
    x = np.array([-w / 2, -w / 2 + b, 0, w / 2 - b, w / 2])
    y = np.array([-h / 2, -h / 2 + b, 0, h / 2 - b, h / 2])
    z = np.array([-d / 2, -d / 2 + b, 0, d / 2 - b, d / 2])
    v, f = [], []
    for axis in range(3):
        for s in (0, 4):
            a, c = [(1, 2), (2, 0), (0, 1)][axis]
            n = len(v)
            for i in range(5):
                for j in range(5):
                    k = [0, 0, 0]
                    k[axis], k[a], k[c] = s, i, j
                    p = np.array([x[k[0]], y[k[1]], z[k[2]]])
                    rim = sum(q in (0, 4) for q in k)
                    if rim >= 2:
                        p = p * (1 - np.array([k[0] in (0, 4), k[1] in (0, 4), k[2] in (0, 4)]) * b * 0.45 / np.array([w / 2, h / 2, d / 2]))
                    v.append(p)
            g = grid_faces(5, 5) + n
            f.append(g[:, ::-1] if s else g)
    v = np.array(v)
    if chip:
        v = v + chip * np.column_stack([noise(v * 22 + seed * 3.7, 2, s) for s in (1, 2, 3)])
    return Mesh(v + [0, h / 2, 0], [np.vstack(f)], **{"mat": STONE, "color": MASONRY, "sharp": 50, **kw})


def courses(c, radius, low, high, rows, count, color=MASONRY, taper=0.0, depth=0.05, vary=0.25, skip=None):
    """Rows of stones around a round tower."""
    from figure import join
    h = (high - low) / rows
    stones = []
    for r in range(rows):
        rad = radius - taper * r / max(1, rows - 1)
        for i, a in enumerate(circle(count, (r % 2) * np.pi / count)):
            y = low + r * h
            if skip and skip(a, y + h / 2):
                continue
            wide = 2 * rad * np.sin(np.pi / count) * 0.965
            out = rad - depth / 2 + c.rng.uniform(-1, 1) * 0.0022
            stones.append(block((wide, h * 0.94, depth), 0.0016, r * 31 + i, color=color).moved([np.sin(a) * out, y, np.cos(a) * out], (0, a, 0)))
    c.add(join(stones), lathe([[radius - depth * 0.55, low], [radius - taper - depth * 0.55, high]], 32, mat=STONE, color=LINE))


def wall(c, size, at, rows, columns, color=MASONRY, batter=0.0, turn=0.0, skip=None):
    """A rectangular tower. `batter` is how much narrower it is at the top."""
    from figure import join
    w, h, d = size
    step_ = h / rows
    stones = []
    for r in range(rows):
        k = 1 - batter * (r + 0.5) / rows
        for face in range(4):
            long, deep = ((w, d) if face % 2 == 0 else (d, w))
            n = max(2, round(columns * long / max(w, d)))
            edges = np.linspace(-0.5, 0.5, n + 1)
            if r % 2:
                edges = np.r_[-0.5, (edges[:-1] + edges[1:]) / 2, 0.5]
            for i, (a, b) in enumerate(zip(edges, edges[1:])):
                mid = (a + b) / 2 * long * k
                p = rotation(0, face * np.pi / 2, 0) @ np.array([mid, 0, deep * k / 2 - 0.016 + c.rng.uniform(-1, 1) * 0.0018])
                if skip and skip(p[0], r * step_ + step_ / 2, face):
                    continue
                stones.append(block(((b - a) * long * k * 0.975, step_ * 0.95, 0.034), 0.0014, r * 97 + face * 13 + i, color=color).moved([p[0], r * step_, p[2]], (0, face * np.pi / 2, 0)))
    c.add(join(stones).moved(at, (0, turn, 0)))
    core = lathe([[0.5 * 2**0.5, 0], [0.5 * 2**0.5 * (1 - batter), h]], 4, mat=STONE, color=LINE, sharp=20).moved(turn=(0, np.pi / 4, 0), scale=1.0)
    core.v = core.v * [w - 0.045, 1, d - 0.045]
    c.add(core.moved(at, (0, turn, 0)))


def door(width, height, color=TIMBER, planks=5, frame_=None):
    """An arched door facing +z with its foot at the origin."""
    a = np.linspace(0, np.pi, 14)
    arch = np.vstack([[[-width / 2, 0], [width / 2, 0]], np.column_stack([np.cos(a) * width / 2, height - width / 2 + np.sin(a) * width / 2])])
    parts = [plate(arch, 0.012, 0.2, mat=WOOD, color=color)]
    for x in np.linspace(-0.5, 0.5, planks + 1)[1:-1]:
        parts.append(tube([[x * width, 0.004, 0.007], [x * width, height - 0.02 - abs(x) * width * 0.6, 0.007]], 0.0016, 4, mat=PAINT, color=DARK))
    for y in (0.25, 0.62):
        parts.append(tube([[-width * 0.46, height * y, 0.008], [width * 0.46, height * y, 0.008]], 0.0038, 5, flat=0.6, mat=STEEL, color=IRON))
    if frame_:
        for i, t in enumerate(np.linspace(0, np.pi, 10)):
            parts.append(block((0.024, 0.026, 0.03), 0.001, i, color=frame_).moved([0, 0, 0], (0, 0, 0)).moved([np.cos(t) * (width / 2 + 0.012), height - width / 2 + np.sin(t) * (width / 2 + 0.012), 0], (0, 0, t - np.pi / 2)))
    return parts


def roof(w, d, height, lift=0.05, tiles=14, color=SHADE, top=0.12, sag=1.5, ridge=True, thick=0.012):
    """A hipped roof with upturned corners, as in East Asia. Stands on y = 0 at its eaves."""
    parts = []
    for face in range(4):
        long, deep = (w, d) if face % 2 == 0 else (d, w)
        n, m = 9, tiles * 6 + 1
        v, u = np.linspace(0, 1, n)[:, None], np.linspace(-1, 1, m)[None]
        end = max(0.0, (long - deep) / 2) if long > deep else 0.0
        half = long / 2 * (1 - v) + (end + top * 0.0) * v
        out = deep / 2 * (1 - v)
        y = height * v**sag + lift * np.abs(u) ** 5 * (1 - v) ** 2
        ribs = np.abs(np.sin(u * np.pi * tiles / 2)) ** 0.6 * 0.0075
        p = np.stack(np.broadcast_arrays(u * half, y + ribs, out + 0 * u), -1).reshape(-1, 3) @ rotation(0, face * np.pi / 2, 0).T
        parts.append(thicken(Mesh(p, [grid_faces(n, m)], STONE, color, sharp=60), thick))
    corner = [[sx * w / 2, lift, sz * d / 2] for sx in (-1, 1) for sz in (-1, 1)]
    run = max(0.0, (w - d) / 2)
    for x, y, z in corner if ridge else []:
        t = np.linspace(0, 1, 12)[:, None]
        px = x + (np.sign(x) * run - x) * t
        pz = z * (1 - t)
        py = height * t**sag + lift * (1 - t) ** 2 + 0.01
        parts += [tube(np.column_stack([px, py, pz]), 0.0095, 7, mat=STONE, color=color), ball(0.013, 10, **BRASS).moved([x, y + 0.016, z])]
    if ridge and run:
        parts.append(tube([[-run - 0.01, height + 0.012, 0], [0, height + 0.006, 0], [run + 0.01, height + 0.012, 0]], 0.0125, 8, mat=STONE, color=color))
        parts += [tube([[s * run, height + 0.01, 0], [s * (run + 0.015), height + 0.035, 0], [s * (run - 0.004), height + 0.055, 0]], [0.011, 0.009, 0.003], 7, **BRASS) for s in (-1, 1)]
    return parts


def slit(high=0.05, wide=0.011):
    return plate([[-wide / 2, 0], [wide / 2, 0], [wide / 2, high], [0, high + wide / 2], [-wide / 2, high]], 0.01, 0.1, **BLACK)


def keep():
    c = Castle(1)
    gate = lambda a, y: abs(np.arctan2(np.sin(a), np.cos(a))) < 0.27 and y < 0.2
    courses(c, 0.3, 0, 0.09, 2, 22, MASONRY2, 0.012, 0.06, skip=gate)
    courses(c, 0.272, 0.09, 0.62, 11, 20, MASONRY, 0.022, 0.05, skip=gate)
    c.add([p.moved([0, 0, 0.252]) for p in door(0.11, 0.18, frame_=MASONRY2)])
    for a in circle(20):  # corbels under the parapet
        c.add(block((0.03, 0.045, 0.06), 0.001, int(a * 9), color=MASONRY2).moved([np.sin(a) * 0.262, 0.6, np.cos(a) * 0.262], (0, a, 0)))
    courses(c, 0.3, 0.642, 0.725, 2, 24, MASONRY, 0, 0.045)
    for a in circle(9, 0.2):
        for s in (-1, 1):
            c.add(block((0.054, 0.085, 0.044), 0.0016, int(a * 50 + s), color=MASONRY).moved([np.sin(a + s * 0.095) * 0.277, 0.726, np.cos(a + s * 0.095) * 0.277], (0, a + s * 0.095, 0)))
    c.add(lathe([[0.27, 0.69], [0, 0.692]], 32, mat=WOOD, color=TIMBER))
    for a, y in ((0.9, 0.3), (-1.0, 0.42), (2.4, 0.33), (-2.3, 0.28), (0.1, 0.42)):
        c.add(slit().moved([np.sin(a) * 0.262, y, np.cos(a) * 0.262], (0, a, 0)))
    c.add(rod(0.42, 0.0085, 0.006, mat=WOOD, color=TIMBER).moved([0, 0.69, 0]), ball(0.013, 12, **BRASS).moved([0, 1.115, 0]), pennant([0, 1.02, 0], 0.24, 0.13, ACCENT))
    c.add(shield_plate().moved([0, 0.46, 0.262]))
    return c


def shield_plate():
    return plate([[-0.036, 0.045], [0.036, 0.045], [0.034, 0.0], [0.0, -0.05], [-0.034, 0.0]], 0.01, 0.35, mat=PAINT, color=ACCENT)


def column(height, radius=0.024, color=WHITE):
    r = radius
    base, capital = 1.55 * r, height - 1.8 * r
    a = circle(48)
    flute = r * (1 - 0.07 * np.abs(np.sin(a * 8)))
    v = []
    for y in np.linspace(base, capital, 6):
        width = flute * (1 - 0.14 * (y / height) ** 1.6)
        v.append(np.column_stack([np.sin(a) * width, np.full(48, y), np.cos(a) * width]))
    foot = [[1.35, 0.58], [1.42, 0.72], [1.38, 0.86], [1.12, 0.98], [1.1, 1.1], [1.24, 1.24], [1.18, 1.4], [1, 1.55]]
    top = [[0.86, -1.85], [0.93, -1.75], [0.88, -1.62], [0.9, -1.3], [1.08, -1.02], [1.36, -0.8], [1.48, -0.6]]
    return [Mesh(np.concatenate(v), [grid_faces(6, 48, wrap_columns=True)], STONE, color), block((r * 3, 0.58 * r, r * 3), 0.035 * r, color=color),
            lathe(np.multiply(foot, r), 32, mat=STONE, color=color), lathe(np.multiply(top, r) + [0, height], 32, mat=STONE, color=color),
            block((r * 3.2, 0.6 * r, r * 3.2), 0.035 * r, color=color).moved([0, height - 0.6 * r, 0])]


def arch():
    c = Castle(2)
    c.add(block((0.6, 0.045, 0.46), 0.002, color=MASONRY2), block((0.55, 0.035, 0.41), 0.002, color=MASONRY2).moved([0, 0.044, 0]))
    opening = lambda x, y, face: face % 2 == 0 and abs(x) < 0.078 and y < 0.3
    wall(c, (0.48, 0.48, 0.3), (0, 0.078, 0), 11, 9, skip=opening)
    for s in (1, -1):
        turn = 0 if s > 0 else np.pi
        for p in door(0.14, 0.29, TIMBER, 6, MASONRY2):
            c.add(p.moved([0, 0.08, s * 0.138], (0, turn, 0)))
        for x in (-0.19, -0.115, 0.115, 0.19):
            c.add([p.moved([x, 0.078, s * 0.178]) for p in column(0.4)])
        c.add(plate([[-0.03, 0], [0.03, 0], [0.024, 0.045], [-0.024, 0.045]], 0.012, 0.3, **BRASS).moved([0, 0.5, s * 0.168], (0, turn, 0)))
    c.add(block((0.55, 0.036, 0.43), 0.0015, color=MASONRY2).moved([0, 0.478, 0]), block((0.6, 0.026, 0.47), 0.0015, color=MASONRY).moved([0, 0.513, 0]))
    wall(c, (0.46, 0.15, 0.3), (0, 0.538, 0), 3, 7)
    c.add(plate([[-0.13, -0.04], [0.13, -0.04], [0.13, 0.04], [-0.13, 0.04]], 0.012, 0.3, mat=STONE, color=WHITE).moved([0, 0.613, 0.156]))
    c.add(block((0.52, 0.026, 0.36), 0.0015, color=MASONRY2).moved([0, 0.687, 0]))
    for x in np.linspace(-0.215, 0.215, 5):
        for z in (-0.145, 0.145):
            c.add(block((0.056, 0.062, 0.05), 0.0015, int(x * 99), color=MASONRY).moved([x, 0.712, z]))
    c.add(rod(0.34, 0.0085, mat=WOOD, color=TIMBER).moved([0, 0.71, 0]), *eagle([0, 1.045, 0]), banner([0, 0.99, 0.012]))
    return c


def eagle(at):
    parts = [ball(0.021, 14, **BRASS).moved([0, 0.02, 0], scale=[0.75, 1.2, 0.8]), ball(0.0115, 12, **BRASS).moved([0, 0.05, 0.007]), rod(0.013, 0.0042, 0.0008, **BRASS).moved([0, 0.05, 0.015], (np.pi / 2, 0, 0))]
    for s in (-1, 1):
        for i in range(6):
            parts.append(tube([[s * 0.008, 0.032, 0], [s * (0.035 + i * 0.006), 0.062 - i * 0.004, -0.004], [s * (0.05 + i * 0.004), 0.09 - i * 0.016, -0.008]], [0.006, 0.0062, 0.0025], 6, flat=0.4, **BRASS))
    return [p.moved(at) for p in parts]


def banner(at, w=0.13, h=0.13, color=ACCENT):
    n, m = 10, 12
    s, t = np.linspace(0, 1, n)[:, None], np.linspace(-0.5, 0.5, m)[None]
    v = np.stack(np.broadcast_arrays(t * w, -s * h, 0.006 * np.sin(t * 13 + s * 3) * s + 0.004), -1).reshape(-1, 3) + np.array(at)
    return [thicken(Mesh(v, [grid_faces(n, m)[:, ::-1]], LINEN, color), 0.003), rod(w * 1.15, 0.0045, **BRASS).moved(np.array(at) + [-w * 0.575, 0, 0], (0, 0, -np.pi / 2)), *[tube([np.array(at) + [x * w, -h, 0.005], np.array(at) + [x * w, -h - 0.016, 0.005]], 0.0022, 4, mat=WOOL, color=GILT) for x in np.linspace(-0.45, 0.45, 9)]]


def storey(w, d, h, color=WHITE, posts=5, post=TIMBER, windows=True):
    """A timber-framed wall."""
    parts = [block((w, h, d), 0.0, color=color, mat=PAINT)]
    for face in range(4):
        long, deep = (w, d) if face % 2 == 0 else (d, w)
        r = rotation(0, face * np.pi / 2, 0)
        def put(m, x, y):
            parts.append(replace(m, v=(m.v + [x, y, deep / 2]) @ r.T))
        for x in np.linspace(-0.5, 0.5, posts):
            put(block((0.0125, h, 0.012), 0.0, mat=WOOD, color=post), x * (long - 0.012), 0)
        for y in (0.0, h * 0.86):
            put(block((long, 0.011, 0.014), 0.0, mat=WOOD, color=post), 0, y)
        if windows:
            for x in (np.linspace(-0.5, 0.5, posts)[1:] + np.linspace(-0.5, 0.5, posts)[:-1])[1:-1] / 2:
                put(block((long / posts * 0.62, h * 0.4, 0.008), 0.0, **BLACK), x * long, h * 0.33)
                for k in (-0.22, 0, 0.22):
                    put(block((0.0035, h * 0.4, 0.014), 0.0, mat=WOOD, color=post), (x + k / posts) * long, h * 0.33)
    return parts


def pagoda():
    c = Castle(3)
    wall(c, (0.52, 0.2, 0.46), (0, 0, 0), 5, 7, ROCK, 0.13)
    y, w, d = 0.2, 0.4, 0.34
    c.add([p.moved([0, 0.2, d / 2]) for p in door(0.075, 0.1)])
    for i, (h, k) in enumerate(((0.13, 1), (0.105, 0.78), (0.09, 0.56))):
        c.add([p.moved([0, y, 0]) for p in storey(w * k, d * k, h, MAIN if i else WHITE, 6 - i)])
        y += h
        last = i == 2
        c.add([p.moved([0, y - 0.012, 0]) for p in roof(w * k + 0.15, d * k + 0.15, 0.115 if last else 0.075, 0.034, 12 - 2 * i, SHADE)])
        y += 0.035
    return c


def gatehouse():
    c = Castle(4)
    opening = lambda x, yy, face: face % 2 == 0 and abs(x) < 0.07 and yy < 0.2
    wall(c, (0.58, 0.34, 0.42), (0, 0, 0), 11, 13, ROCK, 0.1, skip=opening)
    c.add([p.moved([0, 0, 0.192]) for p in door(0.125, 0.2, ACCENT, 4, ROCK)])
    c.add([ball(0.0045, 8, **BRASS).moved([x, yy, 0.2]) for x in (-0.045, -0.022, 0.022, 0.045) for yy in (0.03, 0.06, 0.09, 0.12)])
    for x in np.linspace(-0.23, 0.23, 7):
        for z in (-0.175, 0.175):
            c.add(block((0.042, 0.042, 0.026), 0.0012, int(x * 77), color=ROCK).moved([x, 0.338, z]))
    y = 0.34
    for k, h, up in ((1, 0.13, 0.085), (0.7, 0.1, 0.13)):
        w, d = 0.38 * k, 0.25 * k
        c.add([p.moved([0, y, 0]) for p in storey(w * 0.86, d * 0.8, h, MAIN, 5, ACCENT)])
        for x in np.linspace(-0.5, 0.5, 5):
            for z in (-0.5, 0.5):
                c.add(rod(h, 0.0085, mat=PAINT, color=ACCENT).moved([x * w, y, z * d]))
        c.add([p.moved([0, y + h - 0.008, 0]) for p in roof(w + 0.15, d + 0.15, up, 0.045, 14, GILT if k < 1 else SHADE)])
        y += h + up * 0.45
    return c


def pylon():
    c = Castle(5)
    for s in (-1, 1):
        wall(c, (0.23, 0.6, 0.26), (s * 0.168, 0, 0), 13, 5, MASONRY, 0.24)
        top = np.array([s * 0.168, 0.6, 0])
        c.add(tube([top + [x * 0.09, 0, z * 0.1] for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 0.0105, 8, closed=True, mat=STONE, color=ACCENT))
        rim = lathe([[0.5, 0.0], [0.52, 0.016], [0.6, 0.04], [0.6, 0.05], [0, 0.05]], 4, mat=STONE, color=MASONRY2, sharp=20).moved(turn=(0, np.pi / 4, 0))
        c.add(replace(rim, v=rim.v * [0.262, 1, 0.292] + top))
        # A giant in sunk relief, and signs above him.
        x0, z = s * 0.168, lambda yy: 0.131 * (1 - 0.24 * yy / 0.6)
        def mark(outline, dx, dy, color):
            c.add(plate(outline, 0.007, 0.35, mat=PAINT, color=color).moved([x0 + dx, dy, z(dy) - 0.001], (-0.052, 0, 0)))
        mark([[-0.014, 0], [-0.004, 0], [0.0, 0.07], [0.012, 0], [0.024, 0], [0.012, 0.09], [0.02, 0.135], [-0.02, 0.135], [-0.012, 0.09]], 0, 0.1, ACCENT)
        mark([[-0.02, 0], [0.05, 0.03], [0.05, 0.022], [0.0, -0.006]], 0, 0.215, SKIN)
        mark([[-0.012, 0], [0.012, 0], [0.016, 0.03], [0.004, 0.055], [-0.012, 0.03]], 0, 0.24, GILT)
        for i in range(4):
            mark([[-0.01, 0], [0.01, 0], [0.01, 0.016], [-0.01, 0.016]] if i % 2 else [[-0.012, 0.006], [0, 0], [0.012, 0.006], [0, 0.016]], -0.045 + i * 0.03, 0.4 + 0.03 * (i % 2), [ACCENT, GILT, MASONRY2, GILT][i])
        c.add(rod(0.86, 0.008, 0.005, mat=WOOD, color=TIMBER).moved([s * 0.07, 0, 0.155]), pennant([s * 0.07, 0.8, 0.155], 0.15, 0.06, ACCENT, False))
    wall(c, (0.13, 0.34, 0.2), (0, 0, 0), 7, 3, MASONRY)
    c.add([p.moved([0, 0, 0.097]) for p in door(0.085, 0.22, DARK, 2)])
    disc = [ball(0.017, 14, mat=PAINT, color=ACCENT).moved([0, 0.3, 0.103], scale=[1, 1, 0.5])]
    for s in (-1, 1):
        disc += [tube([[s * 0.015, 0.3 + i * 0.003, 0.103], [s * 0.055, 0.306 + i * 0.006 - 0.008, 0.103]], [0.0045, 0.0022], 5, flat=0.5, **BRASS) for i in range(4)]
    c.add(disc, block((0.17, 0.03, 0.23), 0.001, color=MASONRY2).moved([0, 0.338, 0]))
    return c


def spire():
    c = Castle(6)
    courses(c, 0.29, 0, 0.1, 2, 15, MASONRY2, 0.02, 0.06)
    courses(c, 0.25, 0.1, 0.66, 10, 13, MASONRY, 0.07, 0.05)
    courses(c, 0.235, 0.66, 0.74, 2, 15, MASONRY2, -0.02, 0.05)
    for i, a in enumerate(circle(8, 0.2)):
        t = np.linspace(0, 1, 14)
        big = 1 if i % 2 == 0 else 0.62
        r = 0.235 + 0.075 * np.sin(t * 2.6) - 0.09 * t**2
        c.add(tube(np.column_stack([np.sin(a) * r, 0.68 + t * 0.4 * big, np.cos(a) * r]), 0.026 * (1 - t) ** 0.8 + 0.0016, 7, mat=STONE, color=MASONRY2, sharp=25))
        c.add(tube(np.column_stack([np.sin(a) * (0.29 + 0.05 * np.sin(t * 3)), t * 0.3 * big, np.cos(a) * (0.29 + 0.05 * np.sin(t * 3))]), 0.02 * (1 - t) + 0.0016, 7, mat=STONE, color=MASONRY2, sharp=25))
    for a, y in ((0.0, 0.34), (1.3, 0.46), (-1.2, 0.27), (2.6, 0.38), (-2.4, 0.5), (0.45, 0.55)):
        r = 0.252 - 0.07 * (y - 0.1) / 0.56
        c.add(plate([[-0.014, 0], [0.014, 0], [0.014, 0.045], [0, 0.07], [-0.014, 0.045]], 0.01, 0.2, mat=PAINT, color=GLOW).moved([np.sin(a) * (r - 0.001), y, np.cos(a) * (r - 0.001)], (0, a, 0)))
    c.add([p.moved([0, 0, 0.27]) for p in door(0.1, 0.2, DARK, 4, LINE)])
    c.add(lathe([[0.2, 0.735], [0.12, 0.8], [0.06, 0.93], [0.02, 1.06], [0, 1.14]], 9, mat=STONE, color=MASONRY2, sharp=20), ball(0.045, 20, mat=PAINT, color=GLOW).moved([0, 0.77, 0.16]))
    return c


CASTLES = {"medieval": keep, "rome": arch, "japan": pagoda, "china": gatehouse, "egypt": pylon, "fantasy": spire}
