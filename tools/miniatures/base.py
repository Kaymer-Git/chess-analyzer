"""The stand under every piece: a turned plinth with a patch of battlefield on top."""

import numpy as np

from mesh import *

RADIUS, TOP = 0.36, 0.07


def base(ground="grass", seed=0, footprint=(), fine=True):
    """In the app's units (a square is 1 wide). `footprint` are [x, z] that stay clear."""
    rng = np.random.default_rng(seed)
    around, rows = (72, 14) if fine else (36, 4)
    outline = [[0, 0], [RADIUS, 0], [RADIUS + 0.004, 0.004], [RADIUS + 0.004, 0.014], [RADIUS - 0.004, 0.019], [RADIUS - 0.012, 0.026],
               [RADIUS - 0.013, 0.037], [RADIUS - 0.006, 0.044], [RADIUS - 0.004, 0.053], [RADIUS - 0.01, 0.059], [RADIUS - 0.022, 0.061]]
    parts = [lathe(outline if fine else [outline[k] for k in (1, 3, 5, 6, 8, 10)], around, mat=WOOD, color=LINE)]
    if fine:
        parts.append(ring(RADIUS - 0.013, 0.0035, 72, 6, mat=GOLD, color=MAIN).moved([0, 0.0315, 0]))
    a = np.linspace(0, 2 * np.pi, around, endpoint=False)
    p = np.concatenate([[[0, 0, 0]], *[np.column_stack([np.sin(a) * r, 0 * a, np.cos(a) * r]) * (RADIUS - 0.02) for r in np.linspace(0, 1, rows + 1)[1:]]])
    edge = np.hypot(p[:, 0], p[:, 2]) / (RADIUS - 0.02)
    p[:, 1] = TOP + (noise(p * 7, 3, seed + 1) * 0.013 + noise(p * 30, 2, seed + 2) * 0.004) * (1 - edge**6) - 0.012 * edge**8
    k = np.arange(around)
    paved = ground == "paving"
    parts.append(Mesh(p, [np.column_stack([np.zeros(around, int), k + 1, (k + 1) % around + 1]), grid_faces(rows, around, wrap_columns=True)[:, ::-1] + 1], STONE if paved else SOIL, ROCK if paved else EARTH))
    height = lambda x, z: p[np.argmin((p[:, 0] - x) ** 2 + (p[:, 2] - z) ** 2), 1]
    clear = lambda x, z: all((x - u) ** 2 + (z - w) ** 2 > 0.036**2 for u, w in footprint)
    for _ in range(16):
        r, t = RADIUS * 0.9 * np.sqrt(rng.random()), rng.uniform(0, 2 * np.pi)
        x, z = np.sin(t) * r, np.cos(t) * r
        if not clear(x, z):
            continue
        s = rng.uniform(0.008, 0.026) * (1.5 if ground == "rock" else 1)
        stone = ball(1, 8 if fine else 4, mat=STONE, color=ROCK)
        stone.v = stone.v * (1 + 0.35 * noise(stone.v * 1.7, 2, int(rng.integers(99))))[:, None]
        parts.append(stone.moved([x, height(x, z) + s * 0.2, z], rng.uniform(0, 6, 3), s * rng.uniform(0.6, 1.1, 3)))
    if ground == "grass":
        parts.append(grass([(np.sin(t) * r, np.cos(t) * r) for r, t in zip(RADIUS * 0.93 * np.sqrt(rng.random(130)), rng.uniform(0, 6.28, 130))], height, clear, rng))
    elif ground in ("dry", "sand"):
        parts.append(grass([(np.sin(t) * r, np.cos(t) * r) for r, t in zip(RADIUS * 0.9 * np.sqrt(rng.random(16)), rng.uniform(0, 6.28, 16))], height, clear, rng, 0.06))
    return parts


def grass(places, height, clear, rng, tall=0.055):
    """Tufts of single blades."""
    v, f = [], []
    for x, z in places:
        if not clear(x, z):
            continue
        y = height(x, z)
        for _ in range(int(rng.integers(7, 13))):
            a, h = rng.uniform(0, 2 * np.pi), tall * rng.uniform(0.45, 1.15)
            lean, wide = rng.uniform(0.1, 0.75) * h, rng.uniform(0.0016, 0.003)
            root = np.array([x, y - 0.004, z]) + np.array([np.sin(a), 0, np.cos(a)]) * rng.uniform(0, 0.012)
            way, side = np.array([np.sin(a), 0, np.cos(a)]), np.array([np.cos(a), 0, -np.sin(a)]) * wide
            n = len(v)
            mid = root + way * lean * 0.35 + [0, h * 0.62, 0]
            v += [root - side, root + side, mid - side * 0.75, mid + side * 0.75, root + way * lean + [0, h, 0]]
            f += [[n, n + 1, n + 3], [n, n + 3, n + 2], [n + 2, n + 3, n + 4]]
    return Mesh(np.array(v), [np.array(f)], HAIR, GRASS, sharp=180)
