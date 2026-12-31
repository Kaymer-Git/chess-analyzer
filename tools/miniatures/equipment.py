"""Helmets, crowns, weapons and shields. Helmets are modelled around the head's centre (the
skull is about 0.05 to the sides, 0.06 to front and back and 0.055 up). Weapons have their
grip at the origin and point up; shields face +z."""

import numpy as np

from mesh import *

STEEL_, BRASS = {"mat": STEEL, "color": IRON}, {"mat": GOLD, "color": GILT}
OVAL = (0.94, 1.12)


def circle(n, start=0.0):
    return np.linspace(0, 2 * np.pi, n, endpoint=False) + start


def rivets(points, size=0.0028, **kw):
    return [ball(size, 8, **{**BRASS, **kw}).moved(p) for p in points]


def around(n, radius, y, squash=OVAL, start=0.0, span=2 * np.pi):
    return [[np.sin(a) * radius * squash[0], y, np.cos(a) * radius * squash[1]] for a in np.linspace(0, span, n, endpoint=span < 6) + start]


def dome(profile, segments=48, **kw):
    """A helmet bowl with an inside, from the rim up."""
    p = np.asarray(profile, float)
    inside = np.column_stack([np.maximum(p[::-1, 0] - 0.0035, 0), p[::-1, 1] - 0.003])
    return lathe(np.vstack([inside[::1][::-1][:1], p, inside]), segments, OVAL, **{**STEEL_, **kw})


# Weapons

def sword(length=0.62, width=0.034, guard=0.13, grip=0.075, pommel=0.016, curve=0.0, straight=True):
    parts = [blade(length, width, 0.011, 0.14, straight, curve).moved([0, grip * 0.62, 0]),
             tube([[-guard / 2, grip * 0.62 + 0.004, 0], [-guard / 4, grip * 0.6, 0], [0, grip * 0.59, 0], [guard / 4, grip * 0.6, 0], [guard / 2, grip * 0.62 + 0.004, 0]], [0.0062, 0.005, 0.007, 0.005, 0.0062], 8, **BRASS)]
    turns = np.linspace(0, 1, 60)
    parts.append(rod(grip * 1.2, 0.0085, 0.0075, mat=LEATHER, color=HIDE).moved([0, -grip * 0.6, 0]))
    parts.append(tube(np.column_stack([np.sin(turns * 50) * 0.0088, -grip * 0.55 + turns * grip * 1.1, np.cos(turns * 50) * 0.0088]), 0.0011, 4, **BRASS))
    parts.append(lathe([[0, -pommel * 0.6], [pommel * 0.7, -pommel * 0.6], [pommel, 0], [pommel * 0.7, pommel * 0.6], [0, pommel * 0.6]], 20, **BRASS).moved([0, -grip * 0.72, 0], (np.pi / 2, 0, 0)))
    return parts


def gladius():
    parts = [blade(0.36, 0.044, 0.012, 0.2, False).moved([0, 0.05, 0]), ball(0.026, 16, mat=WOOD, color=TIMBER).moved([0, 0.045, 0], scale=[1.15, 0.55, 0.75]),
             ball(0.022, 16, mat=WOOD, color=TIMBER).moved([0, -0.05, 0])]
    parts.append(lathe([[0.0085, -0.042], [0.011, -0.028], [0.0085, -0.014], [0.011, 0], [0.0085, 0.014], [0.011, 0.028], [0.009, 0.04]], 14, mat=PAINT, color=WHITE))
    return parts


def katana():
    turns = np.linspace(0, 1, 90)
    return [blade(0.6, 0.026, 0.009, 0.07, False, 0.09).moved([0, 0.075, 0]), lathe([[0.008, 0.066], [0.026, 0.067], [0.028, 0.071], [0.026, 0.075], [0.008, 0.076]], 28, **BRASS),
            rod(0.17, 0.0095, 0.009, mat=LEATHER, color=DARK).moved([0, -0.105, 0], scale=[1, 1, 0.75]),
            tube(np.column_stack([np.sin(turns * 34) * 0.0102, -0.098 + turns * 0.158, np.cos(turns * 34) * 0.0082]), 0.0022, 5, flat=0.5, mat=WOOL, color=ACCENT), ball(0.0105, 10, **BRASS).moved([0, -0.106, 0], scale=[1, 0.6, 0.8])]


def khopesh():
    t = np.linspace(0, 1, 26)
    x = np.where(t < 0.35, 0, np.sin((t - 0.35) / 0.65 * np.pi) * 0.11)
    y = 0.05 + t * 0.46
    x = x - np.where(t > 0.82, (t - 0.82) * 0.05, 0)
    wide = np.where(t < 0.35, 0.011, 0.013 + 0.014 * np.sin((t - 0.35) / 0.65 * np.pi))
    v = np.concatenate([np.column_stack([x - wide, y, 0 * t]), np.column_stack([x, y, 0 * t + 0.0055]), np.column_stack([x + wide, y, 0 * t]), np.column_stack([x, y, 0 * t - 0.0055])])
    k = grid_faces(4, 26, wrap_rows=True)
    ends = np.array([[0, 26, 52, 78][::-1], [25, 51, 77, 103]])
    return [Mesh(v, [k, ends], GOLD, GILT, sharp=20), rod(0.11, 0.0095, 0.011, mat=WOOD, color=DARK).moved([0, -0.055, 0]), ball(0.013, 12, **BRASS).moved([0, -0.058, 0]), ring(0.011, 0.003, 18, **BRASS).moved([0, 0.05, 0])]


def spear(length=1.35, below=0.6, head="leaf", tassel=None, shaft=TIMBER):
    top = length - below
    parts = [rod(length, 0.0088, 0.0076, mat=WOOD, color=shaft).moved([0, -below, 0]), rod(0.05, 0.007, 0.0095, **STEEL_).moved([0, -below - 0.012, 0]), rod(0.055, 0.0112, 0.009, **STEEL_).moved([0, top - 0.02, 0])]
    if head == "leaf":
        parts.append(leaf(0.17, 0.046).moved([0, top + 0.02, 0]))
    elif head == "yari":
        parts += [blade(0.2, 0.024, 0.012, 0.16, False).moved([0, top + 0.03, 0]), ring(0.012, 0.004, 16, **BRASS).moved([0, top + 0.03, 0])]
    elif head == "ge":  # the Chinese dagger-axe
        parts += [blade(0.17, 0.026, 0.009, 0.25, False).moved([0, top + 0.03, 0]), blade(0.18, 0.036, 0.008, 0.35, False).moved([0, top + 0.0, 0], (0, 0, -1.45)), blade(0.07, 0.03, 0.008, 0.2, False).moved([0, top + 0.005, 0], (0, 0, 1.6))]
    elif head == "pilum":
        parts = [rod(0.8, 0.0088, 0.0095, mat=WOOD, color=shaft).moved([0, -below, 0]), rod(0.06, 0.0135, 0.0125, mat=WOOD, color=shaft).moved([0, 0.19, 0]), rod(0.42, 0.0052, 0.004, **STEEL_).moved([0, 0.24, 0]), leaf(0.06, 0.018).moved([0, 0.65, 0])]
    if tassel is not None:
        parts += tuft([0, top + 0.02, 0], 0.075, 22, tassel)
    return parts


def leaf(length, width, thick=0.011, **kw):
    t = np.linspace(0, 1, 14)
    wide = np.maximum(np.sin(np.minimum(1, t * 1.02) ** 0.62 * np.pi) ** 0.9, 0.02) * width / 2
    v = np.concatenate([np.column_stack([-wide, t * length, 0 * t]), np.column_stack([0 * t, t * length, thick / 2 * np.minimum(1, 1.3 - t)]), np.column_stack([wide, t * length, 0 * t]), np.column_stack([0 * t, t * length, -thick / 2 * np.minimum(1, 1.3 - t)])])
    return Mesh(v, [grid_faces(4, 14, wrap_rows=True)], sharp=20, **{**STEEL_, **kw})


def tuft(at, length, count, color, spread=0.35, mat=HAIR, radius=0.004, up=False, seed=2):
    """A bunch of hair or threads."""
    rng = np.random.default_rng(seed)
    out = []
    for a in circle(count):
        t = np.linspace(0, 1, 6)[:, None]
        way = np.array([np.sin(a), 0, np.cos(a)]) * rng.uniform(0.3, 1) * spread * length
        path = np.array(at) + np.array([np.sin(a), 0, np.cos(a)]) * 0.006 + way * np.sin(t * 1.6) + np.array([0, 1 if up else -1, 0]) * length * rng.uniform(0.8, 1.1) * t**1.2
        out.append(tube(path, radius * (1 - 0.7 * t[:, 0]), 5, mat=mat, color=color))
    return out


def lance(length=1.5):
    return [rod(length, 0.0125, 0.008, mat=WOOD, color=TIMBER).moved([0, -0.42, 0]), lathe([[0.012, 0.05], [0.045, 0.06], [0.036, 0.09], [0.014, 0.16]], 24, **STEEL_), leaf(0.13, 0.036).moved([0, length - 0.43, 0]), pennant([0, length - 0.5, 0])]


def pennant(at, length=0.26, high=0.12, color=MAIN, tails=True):
    n, m = 9, 22
    s, t = np.linspace(-0.5, 0.5, n)[:, None], np.linspace(0, 1, m)[None]
    end = 1 - (0.35 * (1 - np.abs(s) * 2) if tails else 0)
    x = t * length * end
    z = np.sin(t * 7 + s * 1.2) * 0.02 * t**0.7
    v = np.stack(np.broadcast_arrays(x, s * high * (1 - 0.25 * t) - 0.02 * t, z), -1).reshape(-1, 3) + np.array(at)
    return thicken(Mesh(v, [grid_faces(n, m)], LINEN, color), 0.003)


def crozier(shaft=GILT):
    a = np.linspace(-np.pi / 2, 2.6 * np.pi, 60)
    r = 0.062 * (1 - (a + np.pi / 2) / (3.1 * np.pi) * 0.72)
    curl = np.column_stack([np.cos(a) * r - 0.0, 0.66 + 0.062 + np.sin(a) * r, 0 * a])
    curl = np.vstack([[[0, 0.58, 0], [0, 0.63, 0]], curl])
    return [rod(1.2, 0.0082, mat=WOOD if shaft != GILT else GOLD, color=shaft).moved([0, -0.6, 0]), tube(curl, np.linspace(0.0085, 0.0045, len(curl)), 9, **BRASS),
            *[lathe([[0.008, y - 0.012], [0.015, y - 0.004], [0.017, y], [0.015, y + 0.004], [0.008, y + 0.012]], 18, **BRASS) for y in (0.2, 0.56, 0.6)], ball(0.014, 12, mat=PAINT, color=ACCENT).moved([0.005, 0.722, 0]), leaf(0.05, 0.02, **BRASS).moved([0, -0.6, 0], (np.pi, 0, 0))]


def scepter(top="fleur"):
    parts = [rod(0.42, 0.007, **BRASS).moved([0, -0.13, 0]), *[ring(0.0085, 0.003, 16, **BRASS).moved([0, y, 0]) for y in (-0.05, 0.05, 0.24)], ball(0.017, 16, **BRASS).moved([0, 0.3, 0])]
    if top == "fleur":
        parts += [leaf(0.075, 0.026, 0.014, **BRASS).moved([0, 0.31, 0]), *[tube([[0, 0.312, 0], [s * 0.018, 0.33, 0], [s * 0.03, 0.352, 0], [s * 0.036, 0.34, 0]], [0.006, 0.006, 0.005, 0.002], 7, **BRASS) for s in (-1, 1)]]
    elif top == "lotus":
        parts += [leaf(0.06, 0.02, 0.01, **BRASS).moved([np.sin(a) * 0.012, 0.305, np.cos(a) * 0.012], (0.5 * np.cos(a), 0, -0.5 * np.sin(a))) for a in circle(8)]
    else:
        parts.append(ball(0.02, 16, mat=PAINT, color=ACCENT).moved([0, 0.33, 0]))
    return parts


def ring_staff():
    """A monk's staff with jingling rings."""
    a = np.linspace(-0.45 * np.pi, 1.45 * np.pi, 30)
    return [rod(1.28, 0.0085, mat=WOOD, color=TIMBER).moved([0, -0.6, 0]), tube(np.column_stack([np.cos(a) * 0.045, 0.725 + np.sin(a) * 0.05, 0 * a]), 0.0048, 8, **BRASS), leaf(0.06, 0.018).moved([0, 0.77, 0]),
            *[ring(0.017, 0.0022, 18, **BRASS).moved([s * (0.04 + 0.005 * i), 0.7 + 0.024 * i, 0.012 * (i - 1)], (np.pi / 2, 0.6 * i, 0.3)) for s in (-1, 1) for i in range(3)]]


def knob_staff(orb=None, height=0.62):
    parts = [tube(np.column_stack([0.006 * np.sin(np.linspace(0, 5, 24)), np.linspace(-0.6, height, 24), 0.005 * np.cos(np.linspace(0, 7, 24))]), np.linspace(0.0085, 0.0105, 24), 9, mat=WOOD, color=TIMBER)]
    if orb is not None:
        parts.append(ball(0.036, 22, mat=PAINT, color=orb).moved([0, height + 0.05, 0]))
        for a in circle(4, 0.4):
            t = np.linspace(0, 1, 9)
            parts.append(tube(np.column_stack([np.sin(a) * 0.046 * np.sin(t * 2.6), height - 0.015 + t * 0.11, np.cos(a) * 0.046 * np.sin(t * 2.6)]), 0.0062 * (1.1 - t), 6, mat=WOOD, color=TIMBER))
    return parts


def ankh_staff():
    a = np.linspace(-np.pi / 2 + 0.35, 1.5 * np.pi - 0.35, 24)
    return [rod(1.2, 0.0085, mat=WOOD, color=DARK).moved([0, -0.6, 0]), tube(np.column_stack([np.cos(a) * 0.028, 0.715 + np.sin(a) * 0.04, 0 * a]), 0.0062, 8, closed=True, **BRASS), rod(0.09, 0.0065, **BRASS).moved([0, 0.59, 0]),
            rod(0.1, 0.0055, **BRASS).moved([-0.05, 0.665, 0], (0, 0, -np.pi / 2)), *[ring(0.0095, 0.003, 16, **BRASS).moved([0, y, 0]) for y in (0.2, 0.24, 0.58)]]


def lituus():
    """The curled staff of a Roman augur."""
    a = np.linspace(-np.pi / 2, 1.7 * np.pi, 40)
    r = 0.045 * (1 - (a + np.pi / 2) / (2.2 * np.pi) * 0.6)
    return [tube(np.vstack([np.column_stack([0 * np.linspace(0, 1, 14), np.linspace(-0.35, 0.3, 14), 0 * np.linspace(0, 1, 14)]), np.column_stack([np.cos(a) * r, 0.36 + np.sin(a) * r, 0 * a])]), np.r_[np.full(14, 0.008), np.linspace(0.008, 0.004, 40)], 9, **BRASS)]


def fan(color=ACCENT):
    n, m = 25, 5
    a, r = np.linspace(-1.05, 1.05, n)[None], np.linspace(0.05, 0.17, m)[:, None]
    z = np.where(np.arange(n) % 2, 0.005, -0.002)[None] * r / 0.17
    v = np.stack(np.broadcast_arrays(np.sin(a) * r, np.cos(a) * r, z), -1).reshape(-1, 3)
    ribs = [tube([[0, -0.01, 0], [np.sin(x) * 0.166, np.cos(x) * 0.166, 0.003]], [0.0035, 0.0022], 5, mat=WOOD, color=DARK) for x in np.linspace(-1.05, 1.05, 9)]
    return [thicken(Mesh(v, [grid_faces(m, n)[:, ::-1]], LINEN, color, sharp=20), 0.0015), *ribs, ball(0.006, 8, **BRASS)]


def axe(length=0.75, spikes=True):
    a = np.linspace(-0.95, 0.95, 14)
    head = np.vstack([[[0, 0.03], [0, -0.03]], [[0.05, -0.028]], np.column_stack([0.03 + np.cos(a) * 0.105, np.sin(a) * 0.125]), [[0.05, 0.028]]])
    parts = [rod(length, 0.0105, 0.0095, mat=WOOD, color=DARK).moved([0, -0.22, 0]), plate(head, 0.014, 0.45, **STEEL_).moved([0.004, length - 0.3, 0]), rod(0.09, 0.0145, **STEEL_).moved([0, length - 0.345, 0])]
    if spikes:
        parts += [lathe([[0.012, 0], [0.007, 0.05], [0, 0.1]], 10, **STEEL_).moved([0, length - 0.24, 0]), lathe([[0.012, 0], [0.007, 0.03], [0, 0.07]], 10, **STEEL_).moved([-0.006, length - 0.3, 0], (0, 0, np.pi / 2))]
    return parts


# Shields

def _shield(outline, bend, mat=WOOD, color=MAIN, rim=(STEEL, IRON), thick=0.012, back=True):
    p = np.asarray(outline, float)
    front = _sheet(p, bend, mat, color)
    parts = [thicken(front, thick)]
    if rim:
        q = np.column_stack([p, bend(p[:, 0], p[:, 1]) - thick / 2])
        parts.append(tube(q, thick * 0.62, 8, closed=True, mat=rim[0], color=rim[1]))
    return parts


def _sheet(p, bend, mat, color, rings=9):
    """Fill an outline around its middle, so that it can be bent."""
    c = p.mean(0)
    t = np.linspace(1, 0.04, rings)
    v = np.concatenate([c + (p - c) * k for k in t] + [[c]])
    n, k = len(p), np.arange(len(p))
    area = np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])
    f = grid_faces(rings, n, wrap_columns=True)
    f3 = np.column_stack([k + (rings - 1) * n, (k + 1) % n + (rings - 1) * n, np.full(n, rings * n)])
    if area < 0:
        f, f3 = f[:, ::-1], f3[:, ::-1]
    return Mesh(np.column_stack([v, bend(v[:, 0], v[:, 1])]), [f, f3], mat, color)


def _resample(points, n):
    p = np.vstack([points, points[:1]])
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    t = np.linspace(0, d[-1], n, endpoint=False)
    return np.column_stack([np.interp(t, d, p[:, i]) for i in (0, 1)])


def emblem(outline, bend, color, mat=PAINT, lift=0.0035, n=60):
    p = _resample(np.asarray(outline, float), n)
    return thicken(_sheet(p, lambda x, y: bend(x, y) + lift, mat, color, 5), 0.003)


def heater(w=0.27, h=0.33):
    t = np.linspace(0, 1, 20)
    right = np.column_stack([w / 2 * (1 - t**2.4), h * 0.3 - t * h * 0.82])
    outline = _resample(np.vstack([[[w / 2, h * 0.45]], right, (right * [-1, 1])[::-1][1:], [[-w / 2, h * 0.45]]]), 90)
    bend = lambda x, y: -(x**2) * 2.3
    cross = lambda a, b, k: [[-k, a], [k, a], [k, 0.045], [b, 0.045], [b, 0.0], [k, 0.0], [k, -h * 0.4], [-k, -h * 0.4], [-k, 0.0], [-b, 0.0], [-b, 0.045], [-k, 0.045]]
    return [*_shield(outline, bend), emblem(cross(h * 0.42, w * 0.46, 0.021), bend, ACCENT, n=100), *rivets([[x, y, bend(x, y) + 0.005] for x, y in outline[::7] * 0.9], 0.0032, **STEEL_)]


def scutum(w=0.27, h=0.43):
    outline = _resample(np.array([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]), 88)
    bend = lambda x, y: np.sqrt(np.maximum(0.17**2 - x**2, 0)) - 0.17
    boss = lathe([[0.036, 0], [0.034, 0.005], [0.026, 0.008], [0.022, 0.02], [0.012, 0.029], [0, 0.031]], 24, **BRASS).moved(turn=(np.pi / 2, 0, 0))
    plate_ = emblem([[-0.05, -0.036], [0.05, -0.036], [0.05, 0.036], [-0.05, 0.036]], bend, GILT, GOLD)
    bolt = [[0.0, 0.05], [0.014, 0.09], [0.004, 0.095], [0.018, 0.145], [0.007, 0.142], [0.012, 0.185], [-0.012, 0.185], [-0.007, 0.142], [-0.018, 0.145], [-0.004, 0.095], [-0.014, 0.09]]
    wing = [[0.055, 0.012], [0.075, 0.05], [0.108, 0.075], [0.112, 0.045], [0.098, 0.045], [0.104, 0.022], [0.088, 0.02], [0.092, 0.0], [0.092, -0.0]]
    parts = [*_shield(outline, bend, rim=(GOLD, GILT)), plate_, boss]
    for s in (1, -1):
        parts.append(emblem(np.array(bolt) * [1, s], bend, GILT, PAINT))
        for u in (1, -1):
            parts.append(emblem(np.array(wing) * [s, u], bend, GILT, PAINT, n=40))
    return parts


def round_shield(r=0.15, dish=0.03, color=MAIN, rim=(GOLD, GILT), boss=True, spokes=0, mat=WOOD):
    outline = np.column_stack([np.sin(circle(64)), np.cos(circle(64))]) * r
    bend = lambda x, y: dish * (1 - (x**2 + y**2) / r**2)
    parts = _shield(outline, bend, mat, color, rim)
    if boss:
        parts.append(lathe([[r * 0.3, 0], [r * 0.27, 0.008], [r * 0.16, 0.022], [r * 0.05, 0.03], [0, 0.031]], 24, mat=rim[0], color=rim[1]).moved([0, 0, dish * 0.93], (np.pi / 2, 0, 0)))
    parts += [emblem([[np.cos(a - 0.12) * r * 0.32, np.sin(a - 0.12) * r * 0.32], [np.cos(a) * r * 0.86, np.sin(a) * r * 0.86], [np.cos(a + 0.12) * r * 0.32, np.sin(a + 0.12) * r * 0.32]], bend, ACCENT, n=30) for a in circle(spokes)]
    parts += rivets([[np.sin(a) * r * 0.9, np.cos(a) * r * 0.9, bend(0, r * 0.9) + 0.004] for a in circle(16)], 0.003, mat=rim[0], color=rim[1])
    return parts


def hide_shield(w=0.25, h=0.4):
    a = np.linspace(0, np.pi, 24)
    outline = _resample(np.vstack([np.column_stack([np.cos(a) * w / 2, h * 0.12 + np.sin(a) * h * 0.38]), [[-w / 2 * 1.05, -h / 2]], [[w / 2 * 1.05, -h / 2]]]), 80)
    bend = lambda x, y: -(x**2) * 1.4
    rng = np.random.default_rng(4)
    patches = [emblem(np.array([x, y]) + np.column_stack([np.sin(circle(14)), np.cos(circle(14))]) * (rng.uniform(0.6, 1.3, 14) * r)[:, None], bend, DARK, COAT, 0.002, 40) for x, y, r in ((-0.05, 0.06, 0.035), (0.055, -0.02, 0.04), (-0.03, -0.11, 0.032), (0.03, 0.13, 0.022))]
    return [*_shield(outline, bend, COAT, WHITE, (LEATHER, HIDE)), *patches]


# Helmets and crowns

def kettle():
    return [dome(smooth_profile([[0.098, -0.004], [0.094, 0.003], [0.066, 0.016], [0.0595, 0.026], [0.056, 0.05], [0.036, 0.077], [0.0, 0.086]], 5)), ring(0.0975, 0.003, 60, 7, OVAL, **STEEL_).moved([0, -0.003, 0]),
            ring(0.06, 0.0035, 48, 6, OVAL, flat=0.5, **STEEL_).moved([0, 0.026, 0]), *rivets(around(14, 0.0625, 0.026)), tube([[0, 0.02 + 0.066 * np.sin(a), 0.071 * np.cos(a)] for a in np.linspace(0.05, np.pi - 0.05, 20)], 0.0035, 6, **STEEL_)]


def coif(figure, low=0.8):
    """Mail over head and neck, leaving the face free."""
    head = figure.body.sheet("body", mat=MAIL, color=IRON)
    face = lambda v: np.where(v[:, 2] > 0.05, np.hypot(v[:, 0] / 0.036, (v[:, 1] - 0.922) / 0.047) - 1, 1.0)
    hood = cut(divide(cut(head, lambda v: v[:, 1] - low, tidy=False), 1), lambda v: np.minimum.reduce([v[:, 1] - low, face(v) * 0.04, 0.115 - np.abs(v[:, 0])]))
    hood = relax(hood, 6)
    down = np.clip((0.88 - hood.v[:, 1]) / 0.07, 0, 1)
    hood.v = hood.v + normals(hood) * (0.0065 + 0.008 * down + 0.003 * noise(hood.v * 30, 2, 3) * down)[:, None]
    hood.v[:, 0] *= 1 + 0.12 * down * (1 - down) * 2
    figure.wear(thicken(hood, 0.003))
    for t in edge_trim(hood, 0.0024, LEATHER, HIDE):
        figure.wear(t)


def great_helm(crest=True):
    profile = [[0.069, -0.085], [0.07, -0.04], [0.071, 0.012], [0.066, 0.05], [0.052, 0.068], [0.0, 0.074]]
    parts = [dome(smooth_profile(profile[:4], 4).tolist() + profile[4:])]
    front = lambda x: np.sqrt(np.maximum(0, 1 - (x / 0.0668) ** 2)) * 0.0795
    x = np.linspace(-0.056, 0.056, 24)
    for y, h in ((0.012, 0.006),):
        parts.append(Mesh(np.concatenate([np.column_stack([x, np.full(24, y + d), front(x) + 0.0008]) for d in (-h, h)]), [grid_faces(2, 24)[:, ::1]], PAINT, DARK))
    parts.append(tube(np.column_stack([x, np.full(24, 0.021), front(x) + 0.002]), 0.0034, 6, **BRASS))
    parts.append(tube(np.column_stack([x, np.full(24, 0.003), front(x) + 0.002]), 0.0034, 6, **BRASS))
    parts.append(tube([[0, 0.066, 0.055], [0, 0.03, 0.079], [0, 0, 0.0815], [0, -0.05, 0.081], [0, -0.084, 0.079]], 0.0042, 6, flat=2.2, **BRASS))
    parts += [ball(0.0034, 7, mat=PAINT, color=DARK).moved([sx * (0.014 + 0.011 * i), -0.03 - 0.013 * j, front(0.014 + 0.011 * i) + 0.0005], scale=[1, 1, 0.4]) for sx in (-1, 1) for i in range(3) for j in range(3)]
    parts += [ring(0.0705, 0.003, 60, 6, OVAL, **STEEL_).moved([0, -0.084, 0]), *rivets(around(18, 0.069, 0.043), 0.0026, **STEEL_)]
    if crest:
        parts += [tube(np.column_stack([np.sin(circle(26)) * 0.056 * OVAL[0], np.full(26, 0.062), np.cos(circle(26)) * 0.056 * OVAL[1]]), 0.007 + 0.0015 * np.sin(circle(26) * 9), 8, closed=True, mat=WOOL, color=ACCENT)]
        parts += plume([0, 0.07, -0.005], 0.11, MAIN)
    return parts


def plume(at, length, color, count=26, back=0.75, seed=5):
    """A bunch of soft feathers arching backwards."""
    rng = np.random.default_rng(seed)
    out = []
    for i in range(count):
        t = np.linspace(0, 1, 9)[:, None]
        k = rng.uniform(0.7, 1.08) * length
        side = rng.normal(0, 0.16)
        path = np.array(at) + np.array([side, 0, 0]) * k * t + np.array([0, 1.0, 0]) * k * np.sin(t * 2.15) * rng.uniform(0.75, 1) - np.array([0, 0, 1.0]) * k * back * t**1.6
        out.append(tube(path, 0.0085 * np.sin(0.35 + t[:, 0] * 2.55), 6, flat=0.4, mat=HAIR, color=color))
    return out


def crown(points=8, high=0.045, y=0.032, r=0.0595, arches=False, gems=True, tall=1.0, cap=None):
    band = lathe([[r - 0.003, y - 0.012], [r + 0.0015, y - 0.012], [r + 0.0032, y - 0.009], [r + 0.001, y - 0.005], [r + 0.001, y + 0.006], [r + 0.0035, y + 0.01], [r + 0.002, y + 0.013], [r - 0.003, y + 0.013]], 64, OVAL, **BRASS)
    parts = [band]
    for i, a in enumerate(circle(points)):
        k = 1 if i % 2 == 0 else 0.62
        tip = plate(np.array([[-0.011, 0], [0.011, 0], [0.006, 0.014], [0.013, 0.024], [0.006, 0.03], [0, 0.045], [-0.006, 0.03], [-0.013, 0.024], [-0.006, 0.014]]) * [0.95, high / 0.045 * k * tall], 0.0035, 0.3, **BRASS)
        parts.append(tip.moved([np.sin(a) * r * OVAL[0] * 1.02, y + 0.011, np.cos(a) * r * OVAL[1] * 1.02], (0.12, a, 0)))
        if gems:
            parts.append(ball(0.0045, 10, mat=PAINT, color=ACCENT if i % 2 == 0 else MAIN).moved([np.sin(a) * (r + 0.002) * OVAL[0], y, np.cos(a) * (r + 0.002) * OVAL[1]]))
    if arches:
        for a in (0, np.pi / 2):
            t = np.linspace(0, np.pi, 24)
            parts.append(tube(np.column_stack([np.sin(a) * np.cos(t) * r * OVAL[0], y + 0.01 + np.sin(t) ** 0.8 * 0.062, np.cos(a) * np.cos(t) * r * OVAL[1]]), 0.0038, 7, flat=1.6, **BRASS))
        parts += [ball(0.0095, 14, **BRASS).moved([0, y + 0.078, 0]), rod(0.026, 0.0024, **BRASS).moved([0, y + 0.084, 0]), rod(0.018, 0.0024, **BRASS).moved([-0.009, y + 0.1, 0], (0, 0, -np.pi / 2))]
    if cap is not None:
        parts.append(lathe([[r - 0.004, y - 0.004], [r * 0.98, y + 0.022], [r * 0.7, y + 0.048], [0, y + 0.056]], 40, OVAL, mat=WOOL, color=cap))
    return parts


def mitre():
    n, m = 14, 48
    a, t = circle(m)[None], np.linspace(0, 1, n)[:, None]
    peak = np.abs(np.cos(a)) ** 0.8
    high = 0.018 + t * (0.05 + 0.085 * peak)
    squash = 1 - 0.55 * t**1.6
    v = np.stack(np.broadcast_arrays(np.sin(a) * 0.057 * (1 + 0.12 * np.sin(t * 2.4)) * (1 - 0.35 * t**2.2), high, np.cos(a) * 0.067 * squash), -1).reshape(-1, 3)
    body = thicken(Mesh(v, [grid_faces(n, m, wrap_columns=True)], LINEN, WHITE), 0.004)
    parts = [body, ring(0.058, 0.0052, 60, 8, (0.985, 1.17), flat=0.55, mat=GOLD, color=GILT).moved([0, 0.023, 0])]
    for s in (1, -1):
        k = np.linspace(0, 1, 12)
        parts.append(tube(np.column_stack([0 * k, 0.025 + k * 0.125, s * (0.0675 * (1 - 0.55 * k**1.6) + 0.002)]), 0.0058, 6, flat=2, **BRASS))
    parts += [ball(0.0052, 10, mat=PAINT, color=ACCENT).moved([x, 0.062, 0.064]) for x in (-0.021, 0.021)]
    parts += [thicken(Mesh(np.array([[s * 0.018 + dx, y, z] for y, z in ((0.02, -0.066), (-0.04, -0.076), (-0.13, -0.075)) for dx in (-0.011, 0.011)]), [np.array([[0, 1, 3, 2], [2, 3, 5, 4]])], LINEN, WHITE), 0.003) for s in (-1, 1)]
    return parts


def galea(crest="side", trim=(GOLD, GILT), high=0.075, mat=STEEL, color=IRON):
    """A Roman helmet with neck guard, cheek pieces and crest."""
    look = {"mat": mat, "color": color}
    parts = [dome(smooth_profile([[0.0615, -0.004], [0.062, 0.02], [0.056, 0.047], [0.034, 0.069], [0, 0.077]], 5), **look), ring(0.063, 0.0036, 60, 7, OVAL, mat=trim[0], color=trim[1]).moved([0, 0.004, 0])]
    a, t = np.linspace(-1.35, 1.35, 30)[None], np.linspace(0, 1, 6)[:, None]
    guard = np.stack(np.broadcast_arrays(np.sin(a) * (0.057 + 0.034 * t), -0.004 - 0.045 * np.minimum(1, t * 2.4) - 0.012 * t, -np.cos(a) * (0.068 + 0.042 * t**1.5)), -1)
    parts.append(thicken(Mesh(guard.reshape(-1, 3), [grid_faces(6, 30)[:, ::-1]], **look), 0.0035))
    b = np.linspace(-1.2, 1.2, 24)
    parts.append(tube(np.column_stack([np.sin(b) * 0.0615, 0.021 + 0.004 * np.cos(b * 2), np.cos(b) * 0.076]), 0.0048, 7, mat=trim[0], color=trim[1]))
    for s in (-1, 1):
        cheek = plate([[-0.016, 0], [0.02, 0], [0.026, -0.022], [0.016, -0.04], [0.024, -0.058], [0.012, -0.075], [-0.006, -0.066], [-0.014, -0.035]], 0.004, 0.3, lambda x, y: -x * x * 9, **look)
        parts.append(cheek.moved([s * 0.056, 0.0, 0.03], (0, s * 1.2, 0)) if s > 0 else replace(cheek, v=cheek.v * [-1, 1, 1], f=[f[:, ::-1] for f in cheek.f]).moved([-0.056, 0, 0.03], (0, -1.2, 0)))
        parts.append(ball(0.0055, 9, mat=trim[0], color=trim[1]).moved([s * 0.062, -0.006, 0.027]))
    if crest:
        across = crest == "across"
        k = np.linspace(0.12, np.pi - 0.2, 46)
        rng = np.random.default_rng(3)
        for i, q in enumerate(k):
            base = np.array([0, np.sin(q) * 0.079, np.cos(q) * 0.071])
            way = np.array([0, np.sin(q), np.cos(q) * 0.75])
            for side in (-1, 0, 1):
                n = np.linspace(0, 1, 5)[:, None]
                hair = base + way * n * high * rng.uniform(0.92, 1.05) + np.array([side * 0.009, 0, 0]) * n + np.array([side * 0.004, 0, 0])
                hair = hair[:, [2, 1, 0]] if across else hair
                parts.append(tube(hair, 0.0042 * (1 - 0.35 * n[:, 0]), 4, mat=HAIR, color=ACCENT))
        rail = np.column_stack([0 * k, np.sin(k) * 0.081, np.cos(k) * 0.073])
        parts.append(tube(rail[:, [2, 1, 0]] if across else rail, 0.0075, 7, mat=trim[0], color=trim[1]))
    return parts


def laurel(y=0.02):
    """A wreath of golden leaves."""
    parts = [ring(0.058, 0.0028, 50, 6, OVAL, **BRASS).moved([0, y, 0])]
    for i, a in enumerate(np.linspace(0.12, 2 * np.pi - 0.12, 34)):
        toward = 1 if a > np.pi else -1
        for lift in (-1, 1):
            parts.append(leaf(0.034, 0.013, 0.004, **BRASS).moved(turn=(0.5, 0, toward * (1.15 + 0.28 * lift))).moved([np.sin(a) * 0.06 * OVAL[0], y + lift * 0.004, np.cos(a) * 0.06 * OVAL[1]], (0, a, 0)) )
    return parts


def jingasa(r=0.125, high=0.07, mat=LEATHER, color=LINE, mark=True, y=0.018):
    """A wide conical hat."""
    parts = [dome([[r, y - 0.012], [r * 0.985, y - 0.007], [r * 0.7, y + high * 0.3], [r * 0.35, y + high * 0.72], [r * 0.1, y + high * 0.98], [0, y + high]], 48, mat=mat, color=color), ring(r, 0.0032, 60, 6, OVAL, mat=GOLD if mark else mat, color=GILT if mark else color).moved([0, y - 0.011, 0])]
    if mark:
        parts.append(lathe([[0, 0.003], [0.02, 0.0025], [0.021, 0]], 24, **BRASS).moved([0, y + high * 0.42, r * 0.67], (0.52, 0, 0)))
    for s in (-1, 1):
        parts.append(tube([[s * 0.056, y, 0.02], [s * 0.052, -0.03, 0.035], [s * 0.025, -0.066, 0.045], [0, -0.07, 0.048]], 0.0022, 5, mat=WOOL, color=ACCENT))
    return parts


def kabuto(horns=1.0, mask=True, great=False):
    parts = [dome(smooth_profile([[0.064, 0.004], [0.0645, 0.022], [0.058, 0.05], [0.034, 0.072], [0.008, 0.079]], 5), mat=STEEL, color=LINE)]
    parts += [tube([[np.sin(a) * r * OVAL[0], y, np.cos(a) * r * OVAL[1]] for r, y in ((0.065, 0.018), (0.0595, 0.05), (0.036, 0.0725), (0.01, 0.08))], 0.0019, 5, **BRASS) for a in circle(16)]
    parts += [lathe([[0, 0.094], [0.006, 0.09], [0.01, 0.081], [0.013, 0.078]], 16, **BRASS)]
    a = np.linspace(-1.2, 1.2, 26)
    brim = np.concatenate([np.column_stack([np.sin(a) * r * OVAL[0], np.full(26, y) - 0.006 * np.cos(a), np.cos(a) * r * OVAL[1]]) for r, y in ((0.064, 0.014), (0.08, 0.004), (0.088, -0.002))])
    parts.append(thicken(Mesh(brim, [grid_faces(3, 26)[:, ::-1]], STEEL, LINE), 0.003))
    # The neck guard: laced rows of lames, turned back beside the face.
    for i in range(5):
        r0, y0 = 0.066 + 0.0085 * i, 0.004 - 0.0165 * i
        b = np.linspace(-2.15, 2.15, 44) + np.pi
        rows = np.concatenate([np.column_stack([np.sin(b) * rr * OVAL[0], np.full(44, yy), np.cos(b) * rr * OVAL[1]]) for rr, yy in ((r0, y0 + 0.004), (r0 + 0.006, y0 - 0.008), (r0 + 0.0085, y0 - 0.0165))])
        parts.append(thicken(Mesh(rows, [grid_faces(3, 44)[:, ::-1]], LEATHER, MAIN), 0.0025))
        parts.append(tube(np.column_stack([np.sin(b) * (r0 + 0.009) * OVAL[0], np.full(44, y0 - 0.014), np.cos(b) * (r0 + 0.009) * OVAL[1]]), 0.0024, 5, mat=WOOL, color=ACCENT))
    for s in (-1, 1):
        parts.append(plate([[0, 0], [0.026, 0.004], [0.03, 0.028], [0.006, 0.032]], 0.004, 0.3, mat=LEATHER, color=ACCENT).moved([s * 0.064, -0.004, 0.032], (0, s * 0.9 + (np.pi if s < 0 else 0), 0)))
        t = np.linspace(0, 1, 16)
        h = np.column_stack([s * (0.008 + np.sin(t * 1.9) * 0.062 * horns), 0.03 + t**1.25 * 0.115 * horns, 0.078 + 0.014 * np.sin(t * 2)])
        parts.append(tube(h, 0.0085 * (1.05 - t), 8, flat=0.35, **BRASS))
    parts.append(lathe([[0, 0.004], [0.014, 0.003], [0.015, 0]], 20, **BRASS).moved([0, 0.034, 0.078], (np.pi / 2 - 0.2, 0, 0)))
    if great:
        parts += [leaf(0.13, 0.03, 0.006, **BRASS).moved([0, 0.035, 0.08])]
    if mask:
        c = np.linspace(-1.25, 1.25, 26)
        face = np.concatenate([np.column_stack([np.sin(c) * rx, y - 0.004 * np.cos(c), np.cos(c) * rz]) for rx, rz, y in ((0.047, 0.066, -0.014), (0.047, 0.067, -0.03), (0.043, 0.063, -0.05), (0.034, 0.056, -0.066))])
        parts.append(thicken(Mesh(face, [grid_faces(4, 26)[:, ::-1]], STEEL, LINE), 0.003))
        parts.append(tube([[x, -0.036 - 0.004 * np.cos(x * 90), 0.0685 - x * x * 12] for x in np.linspace(-0.022, 0.022, 12)], 0.0028, 6, mat=PAINT, color=ACCENT))
        parts += [tube([[s * 0.004, -0.027, 0.07], [s * 0.016, -0.03, 0.07], [s * 0.028, -0.04, 0.062]], [0.0025, 0.0032, 0.001], 5, mat=HAIR, color=WHITE) for s in (-1, 1)]
    return parts


def lamellar_helm(plume_=ACCENT, wings=False):
    """A Chinese helmet with a plume tube and a guard of small plates."""
    parts = [dome(smooth_profile([[0.0625, 0.002], [0.062, 0.022], [0.053, 0.052], [0.026, 0.078], [0.007, 0.094]], 5)), ring(0.064, 0.0042, 60, 7, OVAL, flat=0.6, **BRASS).moved([0, 0.008, 0]), rod(0.045, 0.0052, 0.0035, **BRASS).moved([0, 0.09, 0])]
    parts += tuft([0, 0.135, 0], 0.07, 24, plume_, 0.55)
    parts += [tube([[np.sin(a) * r * OVAL[0], y, np.cos(a) * r * OVAL[1]] for r, y in ((0.063, 0.018), (0.054, 0.053), (0.027, 0.079), (0.008, 0.094))], 0.0022, 5, **BRASS) for a in circle(8)]
    for row in range(4):
        for a in np.linspace(-2.05, 2.05, 21) + np.pi:
            r = 0.0645 + row * 0.0045
            parts.append(plate([[-0.009, -0.011], [0.009, -0.011], [0.009, 0.008], [0.005, 0.012], [-0.005, 0.012], [-0.009, 0.008]], 0.003, 0.35, **STEEL_).moved([np.sin(a) * r * OVAL[0], -0.006 - row * 0.0175, np.cos(a) * r * OVAL[1]], (-0.2, a, 0)))
    parts.append(plate([[-0.03, -0.004], [0.03, -0.004], [0.026, 0.012], [0, 0.022], [-0.026, 0.012]], 0.004, 0.3, lambda x, y: -x * x * 8, **BRASS).moved([0, 0.012, 0.073]))
    if wings:
        parts += [leaf(0.09, 0.03, 0.006).moved([s * 0.05, 0.03, 0.01], (0, 0, -s * 0.55)) for s in (-1, 1)]
    return parts


def beaded_crown():
    """The Chinese emperor's flat crown with strings of beads."""
    parts = [lathe([[0.055, 0.02], [0.0565, 0.022], [0.054, 0.072], [0, 0.074]], 40, OVAL, mat=LINEN, color=LINE), ring(0.057, 0.0045, 50, 6, OVAL, flat=0.6, **BRASS).moved([0, 0.026, 0]),
             plate([[-0.052, -0.1], [0.052, -0.1], [0.052, 0.105], [-0.052, 0.105]], 0.007, 0.3, mat=LINEN, color=LINE).moved([0, 0.08, 0.004], (np.pi / 2 + 0.06, 0, 0)),
             rod(0.16, 0.0032, **BRASS).moved([-0.08, 0.045, 0], (0, 0, -np.pi / 2))]
    for z in (0.104, -0.092):
        for x in np.linspace(-0.045, 0.045, 9):
            parts += [ball(0.0032, 6, mat=PAINT, color=[ACCENT, WHITE, MAIN][k % 3]).moved([x, 0.07 - k * 0.0082 - (0.006 if z > 0 else -0.004), z]) for k in range(8)]
    return parts


def scholar_cap(color=LINE):
    parts = [lathe(smooth_profile([[0.0595, 0.012], [0.061, 0.03], [0.055, 0.052], [0.044, 0.056]], 4).tolist() + [[0.044, 0.058], [0.041, 0.085], [0.03, 0.093], [0, 0.095]], 40, OVAL, mat=LINEN, color=color)]
    parts += [ball(0.007, 12, **BRASS).moved([0, 0.04, 0.0675]), rod(0.12, 0.003, **BRASS).moved([-0.06, 0.075, -0.01], (0, 0, -np.pi / 2))]
    return parts


def phoenix_crown():
    parts = crown(8, 0.04, 0.03, 0.06)
    for i, a in enumerate(np.linspace(-1.1, 1.1, 9)):
        k = 1 - abs(i - 4) * 0.09
        t = np.linspace(0, 1, 10)
        parts.append(tube(np.column_stack([np.sin(a) * 0.1 * t * k, 0.045 + np.cos(a) * 0.105 * t * k, 0.045 - 0.05 * t]), 0.0062 * np.sin(0.5 + t * 2.5), 7, flat=0.4, **BRASS))
        parts.append(ball(0.006, 9, mat=PAINT, color=ACCENT if i % 2 else MAIN).moved([np.sin(a) * 0.1 * k, 0.045 + np.cos(a) * 0.105 * k, -0.004]))
    for s in (-1, 1):
        parts += [ball(0.0032, 6, mat=PAINT, color=WHITE).moved([s * 0.066, 0.01 - k * 0.0085, 0.03]) for k in range(9)]
    return parts


def bun(pins=True, color=LOCKS):
    parts = [ball(0.034, 20, mat=HAIR, color=color).moved([0, 0.055, -0.04], scale=[1.15, 0.8, 1])]
    if pins:
        for i, a in enumerate((-0.9, -0.45, 0.45, 0.9)):
            tip = np.array([np.sin(a) * 0.105, 0.062 + np.cos(a) * 0.06, -0.035])
            parts += [tube([[0, 0.05, -0.035], tip], [0.0022, 0.0028], 6, **BRASS), ball(0.007, 10, mat=PAINT, color=ACCENT if i % 2 else MAIN).moved(tip)]
        parts += [ball(0.0075, 9, mat=PAINT, color=ACCENT).moved([0.05 + np.cos(a) * 0.011, 0.028 + np.sin(a) * 0.011, 0.026]) for a in circle(5)]
    return parts


def nemes(color=MAIN, stripe=ACCENT, cobra=True):
    """The striped headcloth of Egypt."""
    parts = []
    n, m = 30, 60
    a, t = np.linspace(-2.35, 2.35, m)[None] + np.pi, np.linspace(0, 1, n)[:, None]
    round_ = np.minimum(1, t / 0.42)
    side = np.abs(np.sin(a))
    r = np.where(t < 0.42, np.sin(round_ * np.pi / 2) * 0.062, 0.062 + step_(t, 0.42, 0.7) * (0.02 + 0.022 * side) - step_(t, 0.7, 1) * 0.018)
    y = np.where(t < 0.42, np.cos(round_ * np.pi / 2) * 0.062 + 0.012, 0.012 - (t - 0.42) / 0.58 * 0.105)
    ridges = 0.0016 * np.sin(a * 26) * np.minimum(1, t * 3)
    v = np.stack(np.broadcast_arrays(np.sin(a) * (r + ridges), y, np.cos(a) * (r + ridges) * 1.1), -1).reshape(-1, 3)
    sheet = Mesh(v, [grid_faces(n, m)[:, ::-1]], LINEN, color)
    parts.append(thicken(sheet, 0.004))
    band = np.arange(m - 1)
    f = sheet.f[0]
    parts.append(replace(compact(replace(sheet, v=v + normals(sheet) * 0.0012, f=[f[(np.tile(band, n - 1) // 3) % 2 == 0]])), color=stripe))
    for s in (-1, 1):  # the lappets on the chest
        k = np.linspace(0, 1, 14)[:, None]
        x = np.linspace(-0.5, 0.5, 9)[None]
        lap = np.stack(np.broadcast_arrays(s * (0.05 - 0.004 * k) + x * (0.036 - 0.004 * k), -0.06 - k * 0.1, 0.035 + np.sin(k * 2.2) * 0.042 + 0.0014 * np.sin(k * 60)), -1).reshape(-1, 3)
        parts.append(thicken(Mesh(lap, [grid_faces(14, 9)[:, ::-1]], LINEN, color if s else stripe), 0.004))
    b = np.linspace(-1.6, 1.6, 34)
    parts.append(tube(np.column_stack([np.sin(b) * 0.0605, 0.016 + 0.012 * np.cos(b), np.cos(b) * 0.0675]), 0.0055, 7, flat=0.5, **BRASS))
    if cobra:
        q = np.linspace(0, 1, 14)
        parts.append(tube(np.column_stack([0 * q, 0.03 + q * 0.05, 0.071 + 0.016 * np.sin(q * 5)]), 0.0052 + 0.004 * np.sin(q * 3.1) ** 2, 8, **BRASS))
    return parts


step_ = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)


def tall_cap(color=MAIN):
    """The flat-topped crown of Nefertiti."""
    parts = [lathe(smooth_profile([[0.0595, 0.004], [0.066, 0.04], [0.078, 0.095], [0.083, 0.118]], 5).tolist() + [[0.08, 0.122], [0, 0.124]], 48, OVAL, mat=LINEN, color=color)]
    parts = [p.moved(turn=(-0.32, 0, 0)).moved([0, 0.004, -0.004]) for p in [*parts, ring(0.071, 0.005, 60, 7, OVAL, flat=0.5, **BRASS).moved([0, 0.062, 0]), ring(0.0615, 0.0042, 60, 6, OVAL, flat=0.5, **BRASS).moved([0, 0.012, 0])]]
    q = np.linspace(0, 1, 12)
    return [*parts, tube(np.column_stack([0 * q, 0.03 + q * 0.045, 0.078 + 0.012 * np.sin(q * 5)]), 0.0048, 7, **BRASS)]


def anubis():
    """The jackal mask that priests wore for Anubis."""
    skull = lathe(smooth_profile([[0.0, -0.062], [0.05, -0.055], [0.0615, -0.02], [0.061, 0.02], [0.045, 0.055], [0.0, 0.066]], 5), 32, OVAL, mat=PAINT, color=DARK)
    t = np.linspace(0, 1, 12)
    snout = tube(np.column_stack([0 * t, 0.004 - 0.028 * t, 0.045 + 0.105 * t]), 0.036 - 0.021 * t**0.8, 14, mat=PAINT, color=DARK)
    parts = [skull, snout, ball(0.0095, 10, mat=PAINT, color=LINE).moved([0, -0.018, 0.153])]
    for s in (-1, 1):
        parts.append(leaf(0.125, 0.044, 0.02, mat=PAINT, color=DARK).moved([s * 0.03, 0.043, -0.005], (-0.08, s * 0.35, -s * 0.13)))
        parts.append(leaf(0.1, 0.022, 0.008, **BRASS).moved([s * 0.032, 0.05, 0.005], (-0.08, s * 0.35, -s * 0.13)))
        parts.append(ball(0.0075, 10, **BRASS).moved([s * 0.027, 0.014, 0.062], scale=[1.3, 0.7, 0.7]))
        parts.append(tube([[s * 0.017, 0.013, 0.071], [s * 0.034, 0.017, 0.062], [s * 0.052, 0.008, 0.043]], [0.001, 0.0022, 0.001], 5, **BRASS))
    return [*parts, *[p for p in nemes(LINE, ACCENT, cobra=False)[:4]]]


def horned_helm(size=1.0, crown_=False, visor=True):
    parts = [dome(smooth_profile([[0.066, -0.012], [0.067, 0.015], [0.059, 0.05], [0.034, 0.076], [0, 0.086]], 5)), ring(0.0675, 0.005, 60, 7, OVAL, flat=0.7, **BRASS).moved([0, 0.002, 0])]
    parts += [plate([[-0.006, 0.09], [0.006, 0.09], [0.009, 0.02], [0.007, -0.035], [0, -0.05], [-0.007, -0.035], [-0.009, 0.02]], 0.006, 0.35, lambda x, y: -np.maximum(0, y - 0.02) ** 2 * 12, **STEEL_).moved([0, 0, 0.077])]
    for s in (-1, 1):
        t = np.linspace(0, 1, 22)
        path = np.column_stack([s * (0.056 + 0.085 * np.sin(t * 1.9) * size), 0.03 + (t**1.7) * 0.15 * size - 0.02 * np.sin(t * 3), -0.005 - 0.03 * np.sin(t * 2.4)])
        parts.append(tube(path, (0.0175 * (1 - t) ** 0.8 + 0.0015) * (1 + 0.07 * np.sin(t * 70)) * size**0.5, 12, mat=PAINT, color=WHITE))
        parts.append(ring(0.0185 * size**0.5, 0.0042, 20, 6, **BRASS).moved([s * 0.062, 0.028, -0.006], (0, 0, s * 1.35)))
        if visor:
            parts.append(plate([[0, 0.0], [0.034, 0.006], [0.036, -0.03], [0.022, -0.062], [0.006, -0.05]], 0.004, 0.3, lambda x, y: -x * x * 10, **STEEL_).moved([s * 0.012, -0.004, 0.07], (0, s * 0.42, 0)) if s > 0 else
                         (lambda m: replace(m, v=m.v * [-1, 1, 1], f=[f[:, ::-1] for f in m.f]))(plate([[0, 0.0], [0.034, 0.006], [0.036, -0.03], [0.022, -0.062], [0.006, -0.05]], 0.004, 0.3, lambda x, y: -x * x * 10, **STEEL_).moved([0.012, -0.004, 0.07], (0, 0.42, 0))))
    if crown_:
        parts += [lathe([[0.007, 0], [0.004, 0.03], [0, 0.07 if i % 2 == 0 else 0.045]], 8, **STEEL_).moved([np.sin(a) * 0.063 * OVAL[0], 0.012, np.cos(a) * 0.063 * OVAL[1]], (0.3 * np.cos(a), 0, -0.3 * np.sin(a))) for i, a in enumerate(circle(12))]
    return parts
