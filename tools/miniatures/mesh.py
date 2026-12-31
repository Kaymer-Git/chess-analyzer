"""Meshes as plain arrays, and the shapes and changes everything is modelled with.

Coordinates: y is up and figures face +z, as in the app. A standing person is 1 high.
"""

from dataclasses import dataclass, field, replace

import numpy as np

# Surface materials: layers of the texture array, see textures.py.
PAINT, WOOL, LINEN, LEATHER, STEEL, GOLD, MAIL, WOOD, HAIR, COAT, STONE, SOIL = range(12)
# Colours are chosen in the app, from the palette of the side that plays the piece.
MAIN, SHADE, ACCENT, LINE, SKIN, IRON, GILT, HIDE, TIMBER, LOCKS, WHITE, DARK, HORSE, ROCK, EARTH, GLOW, GRASS, MASONRY, MASONRY2 = range(19)


@dataclass
class Mesh:
    v: np.ndarray  # n x 3
    f: list  # arrays of faces, by number of corners: n x 3 and n x 4
    mat: int = PAINT
    color: int = MAIN
    w: np.ndarray | None = None  # n x bones, for parts that bend with the body
    bone: str | None = None  # for rigid parts
    sharp: float = 40  # edges steeper than this (degrees) stay sharp
    ao: bool = True
    extra: dict = field(default_factory=dict)

    def quads(self):
        return next((f for f in self.f if f.shape[1] == 4), np.zeros((0, 4), int))

    def tris(self):
        parts = [f if f.shape[1] == 3 else np.vstack([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]) for f in self.f if len(f)]
        return np.vstack(parts) if parts else np.zeros((0, 3), int)

    def moved(self, at=(0, 0, 0), turn=(0, 0, 0), scale=1.0):
        m = rotation(*turn) * np.asarray(scale, float)
        return replace(self, v=self.v @ m.T + np.asarray(at, float))

    def by(self, matrix):
        return replace(self, v=self.v @ matrix[:3, :3].T + matrix[:3, 3])

    def on(self, bone):
        return replace(self, bone=bone)


def rotation(x=0.0, y=0.0, z=0.0):
    cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return ry @ rx @ rz


def arc(a, b):
    """The shortest rotation from direction a to direction b."""
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    axis, c = np.cross(a, b), float(a @ b)
    if c < -0.9999:
        return rotation(np.pi, 0, 0)
    k = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
    return np.eye(3) + k + k @ k / (1 + c)


def about(axis, angle):
    axis = np.asarray(axis, float) / np.linalg.norm(axis)
    k = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
    return np.eye(3) + np.sin(angle) * k + (1 - np.cos(angle)) * k @ k


def frame(origin, up, forward=(0, 0, 1)):
    """A 4 x 4 matrix that puts y along `up` and z towards `forward`."""
    y = np.asarray(up, float) / np.linalg.norm(up)
    x = np.cross(y, forward)
    x /= np.linalg.norm(x)
    m = np.eye(4)
    m[:3, :3] = np.column_stack([x, y, np.cross(x, y)])
    m[:3, 3] = origin
    return m


# Noise

def _hash(i):
    n = (i[..., 0] * 374761393 + i[..., 1] * 668265263 + i[..., 2] * 2147483647) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535


def noise(p, octaves=3, seed=0):
    """Smooth noise from -1 to 1."""
    p = np.asarray(p, float) + seed * 17.31 + 1000
    total, size, norm = 0, 1.0, 0
    for _ in range(octaves):
        i = np.floor(p).astype(np.int64)
        t = p - i
        t = t * t * (3 - 2 * t)
        value = 0
        for corner in np.ndindex(2, 2, 2):
            c = np.array(corner)
            value = value + _hash(i + c) * np.prod(np.where(c, t, 1 - t), axis=-1)
        total, norm = total + size * (value * 2 - 1), norm + size
        p, size = p * 2.03 + 5.7, size * 0.5
    return total / norm


# Shapes

def grid_faces(rows, columns, wrap_columns=False, wrap_rows=False):
    r, c = np.arange(rows - (not wrap_rows)), np.arange(columns - (not wrap_columns))
    r, c = (a.ravel() for a in np.meshgrid(r, c, indexing="ij"))
    r1, c1 = (r + 1) % rows, (c + 1) % columns
    return np.column_stack([r * columns + c, r * columns + c1, r1 * columns + c1, r1 * columns + c])


def lathe(profile, segments=32, squash=(1, 1), **kw):
    """A shape turned on a lathe, from [radius, height] points, bottom to top."""
    p = np.asarray(profile, float)
    a = np.linspace(0, 2 * np.pi, segments, endpoint=False)
    v = np.stack([p[:, None, 0] * np.sin(a) * squash[0], np.broadcast_to(p[:, None, 1], (len(p), segments)), p[:, None, 0] * np.cos(a) * squash[1]], -1)
    return Mesh(v.reshape(-1, 3), [grid_faces(len(p), segments, wrap_columns=True)], **kw)


def smooth_profile(points, steps=6):
    """A curve through the points (Catmull-Rom)."""
    p = np.asarray(points, float)
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    t = np.linspace(0, 1, steps, endpoint=False)[:, None]
    out = [0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3)
           for a, b, c, d in zip(q, q[1:], q[2:], q[3:])]
    return np.vstack([*out, p[-1:]])


def ball(radius=1.0, segments=20, **kw):
    a = np.linspace(-np.pi / 2, np.pi / 2, segments // 2 + 1)
    return lathe(np.column_stack([np.cos(a) * radius, np.sin(a) * radius]), segments, **kw)


def rod(length, radius=0.01, top=None, segments=12, cap=0.3, **kw):
    """A round bar along y from 0, with softened ends."""
    top = radius if top is None else top
    c = cap * min(radius, max(top, 0.002))
    return lathe([[0, 0], [radius - c, 0], [radius, c], [top, length - c], [max(top - c, 0), length], [0, length]], segments, **kw)


def ring(radius, thickness, segments=40, sides=8, squash=(1, 1), flat=1.0, **kw):
    """`flat` below 1 makes a band that is higher than it is thick, above 1 the reverse."""
    a = np.linspace(0, 2 * np.pi, segments, endpoint=False)
    b = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    r = radius + np.cos(b)[None] * thickness * min(1, flat)
    y = np.broadcast_to(np.sin(b)[None] * thickness / max(0.2, flat), (segments, sides))
    v = np.stack([r * np.sin(a)[:, None] * squash[0], y, r * np.cos(a)[:, None] * squash[1]], -1)
    return Mesh(v.reshape(-1, 3), [grid_faces(segments, sides, True, True)[:, ::-1]], **kw)


def tube(path, radius, sides=8, closed=False, flat=None, **kw):
    """A round (or, with `flat`, flattened) bar along a path. The radius may vary."""
    p = np.asarray(path, float)
    n = len(p)
    r = np.broadcast_to(np.asarray(radius, float), (n,))
    t = np.gradient(p, axis=0) if not closed else np.roll(p, -1, 0) - np.roll(p, 1, 0)
    t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-12
    side = np.cross(t[0], [0, 0, 1.0] if abs(t[0][2]) < 0.9 else [1.0, 0, 0])
    rows = []
    b = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    for i in range(n):
        side = side - t[i] * (side @ t[i])
        side /= np.linalg.norm(side)
        other = np.cross(t[i], side)
        k = 1 if flat is None else flat
        rows.append(p[i] + r[i] * (np.cos(b)[:, None] * side + np.sin(b)[:, None] * other * k))
    v, f = np.vstack(rows), [grid_faces(n, sides, True, closed)]
    if not closed:
        v = np.vstack([v, p[:1], p[-1:]])
        k = np.arange(sides)
        k1 = (k + 1) % sides
        f.append(np.vstack([np.column_stack([k1, k, np.full(sides, n * sides)]),
                            np.column_stack([k + (n - 1) * sides, k1 + (n - 1) * sides, np.full(sides, n * sides + 1)])]))
    return Mesh(v, f, **kw)


def plate(outline, depth, bevel=0.2, bend=None, **kw):
    """A flat outline of [x, y] points with softened edges, facing z. `bend(x, y)` gives z."""
    p = np.asarray(outline, float)
    if np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]) < 0:
        p = p[::-1]
    center = p.mean(0)
    b = bevel * depth
    size = np.abs(p - center).max()
    inner = center + (p - center) * (1 - b / size)
    rings = [(center + (p - center) * 0.5, -depth / 2), (inner, -depth / 2), (p, -depth / 2 + b), (p, depth / 2 - b), (inner, depth / 2), (center + (p - center) * 0.5, depth / 2)]
    v = np.vstack([np.column_stack([r, np.full(len(r), z)]) for r, z in rings] + [[[*center, -depth / 2], [*center, depth / 2]]])
    if bend:
        v[:, 2] += bend(v[:, 0], v[:, 1])
    n, k = len(p), np.arange(len(p))
    k1 = (k + 1) % n
    last = 5 * n
    f = [grid_faces(6, n, wrap_columns=True),
         np.vstack([np.column_stack([k1, k, np.full(n, 6 * n)]), np.column_stack([k + last, k1 + last, np.full(n, 6 * n + 1)])])]
    return Mesh(v, f, **kw)


def blade(length, width, thick, point=0.12, fuller=True, curve=0.0, **kw):
    """A blade along y with a ridged cross-section. `curve` bends it towards -z."""
    t = np.r_[np.linspace(0, 1 - point, 10), 1 - point * np.array([0.75, 0.5, 0.28, 0.1, 0])]
    narrow = np.where(t < 1 - point, 1 - 0.18 * t, (1 - 0.18 * t) * np.sqrt(np.clip((1 - t) / point, 0.0004, 1)))
    section = np.array([[1, 0], [0.55, 0.8], [0.25, 0.35 if fuller else 1], [-0.25, 0.35 if fuller else 1], [-0.55, 0.8],
                        [-1, 0], [-0.55, -0.8], [-0.25, -0.35 if fuller else -1], [0.25, -0.35 if fuller else -1], [0.55, -0.8]])
    x = narrow[:, None] * section[None, :, 0] * width / 2
    z = np.minimum(1, narrow * 1.3)[:, None] * section[None, :, 1] * thick / 2
    y = np.broadcast_to((t * length)[:, None], x.shape)
    v = np.stack([x + curve * (t[:, None] ** 2) * length, y, z], -1).reshape(-1, 3)
    return Mesh(v, [grid_faces(len(t), len(section), wrap_columns=True)[:, ::-1]], sharp=22, **{"mat": STEEL, "color": IRON, **kw})


# Changes

def edges_of(mesh):
    e = np.vstack([np.column_stack([f[:, i], f[:, (i + 1) % f.shape[1]]]) for f in mesh.f if len(f) for i in range(f.shape[1])])
    return e


def neighbours(mesh):
    e = np.sort(edges_of(mesh), 1)
    unique, count = np.unique(e, axis=0, return_counts=True)
    return unique, unique[count == 1]


def relax(mesh, times=1, amount=0.5, keep_border=True):
    """Even out bumps. Borders are only smoothed along themselves."""
    edges, border = neighbours(mesh)
    v = mesh.v.copy()
    on_border = np.zeros(len(v), bool)
    on_border[border.ravel()] = True

    def average(pairs, values):
        total, count = np.zeros_like(values), np.zeros(len(values))
        for a, b in (pairs.T, pairs.T[::-1]):
            np.add.at(total, a, values[b])
            np.add.at(count, a, 1)
        return total / np.maximum(count, 1)[:, None], count > 0

    for _ in range(times):
        mean, has = average(edges, v)
        along, _ = average(border, v) if len(border) else (v, None)
        target = np.where(on_border[:, None], along if keep_border else mean, mean)
        v = np.where(has[:, None], v + (target - v) * amount, v)
    return replace(mesh, v=v)


def divide(mesh, times=1):
    """Split every face into four, and round the result."""
    for _ in range(times):
        n = len(mesh.v)
        e = np.sort(edges_of(mesh), 1)
        unique, inverse = np.unique(e, axis=0, return_inverse=True)
        inverse = inverse.ravel()
        extra, faces, start = [mesh.v[unique].mean(1)], [], 0
        weights = [mesh.w[unique].mean(1)] if mesh.w is not None else None
        offset = n + len(unique)
        for f in mesh.f:
            if not len(f):
                continue
            k, m = f.shape[1], len(f)
            mids = np.column_stack([inverse[start + i * m : start + (i + 1) * m] for i in range(k)]) + n
            start += k * m
            if k == 4:
                center = np.arange(m) + offset
                offset += m
                extra.append(mesh.v[f].mean(1))
                if weights is not None:
                    weights.append(mesh.w[f].mean(1))
                faces += [np.column_stack([f[:, i], mids[:, i], center, mids[:, i - 1]]) for i in range(4)]
            else:
                faces += [np.column_stack([f[:, i], mids[:, i], mids[:, i - 1]]) for i in range(3)] + [mids]
        by_size = [np.vstack([x for x in faces if x.shape[1] == k]) for k in (3, 4) if any(x.shape[1] == k for x in faces)]
        w = np.vstack([mesh.w, *weights]) if weights is not None else None
        mesh = relax(replace(mesh, v=np.vstack([mesh.v, *extra]), f=by_size, w=w), 1, 0.5)
    return mesh


def normals(mesh):
    t = mesh.tris()
    a, b, c = mesh.v[t[:, 0]], mesh.v[t[:, 1]], mesh.v[t[:, 2]]
    face = np.cross(b - a, c - a)
    n = np.zeros_like(mesh.v)
    for i in range(3):
        np.add.at(n, t[:, i], face)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)


def compact(mesh):
    """Drop vertices that no face uses."""
    used = np.unique(np.concatenate([f.ravel() for f in mesh.f if len(f)]))
    lookup = np.zeros(len(mesh.v), int)
    lookup[used] = np.arange(len(used))
    return replace(mesh, v=mesh.v[used], f=[lookup[f] for f in mesh.f if len(f)], w=None if mesh.w is None else mesh.w[used])


def cut(mesh, keep, tidy=True):
    """Keep the part where `keep(v)` is positive, with a clean edge."""
    value = keep(mesh.v)
    faces = [f[(value[f] > 0).sum(1) * 2 >= f.shape[1]] for f in mesh.f]
    out = compact(replace(mesh, f=faces))
    if not tidy or not len(out.v):
        return out
    _, border = neighbours(out)
    index = np.unique(border)
    for _ in range(3):  # walk to where the function is zero, unless this is the mesh's own edge
        p = out.v[index]
        f0 = keep(p)
        step = 1e-4
        g = np.column_stack([(keep(p + step * np.eye(3)[i]) - f0) / step for i in range(3)])
        move = -(f0 / np.maximum((g**2).sum(1), 1e-6))[:, None] * g
        length = np.linalg.norm(move, axis=1, keepdims=True)
        out.v[index] = p + np.where(length < 0.035, move, 0)
    return out


def thicken(mesh, amount):
    """Give a sheet a back and rims, so that hems and armour edges look solid."""
    n = normals(mesh)
    count = len(mesh.v)
    border = np.array([e for e in _border_loops(mesh)])
    faces = [*mesh.f, *(f[:, ::-1] + count for f in mesh.f)]
    if len(border):
        rim = np.column_stack([border[:, 1], border[:, 0], border[:, 0] + count, border[:, 1] + count])
        faces.append(rim)
    by_size = [np.vstack([f for f in faces if f.shape[1] == k]) for k in (3, 4) if any(f.shape[1] == k for f in faces)]
    w = None if mesh.w is None else np.vstack([mesh.w, mesh.w])
    return replace(mesh, v=np.vstack([mesh.v, mesh.v - n * np.broadcast_to(np.asarray(amount), (count,))[:, None]]), f=by_size, w=w)


def _border_loops(mesh):
    """Border edges, in the direction of their face."""
    e = edges_of(mesh)
    key = np.sort(e, 1)
    _, index, count = np.unique(key, axis=0, return_index=True, return_counts=True)
    return e[index[count == 1]]


def edge_trim(mesh, radius, mat=None, color=None, sides=6):
    """A rolled rim along every border of a sheet."""
    e = _border_loops(mesh)
    follow = {int(a): int(b) for a, b in e}
    out = []
    while follow:
        start = next(iter(follow))
        loop, here = [start], follow.pop(start)
        while here != start and here in follow:
            loop.append(here)
            here = follow.pop(here)
        if len(loop) < 5:
            continue
        closed = here == start
        t = tube(mesh.v[loop], radius, sides, closed=closed)
        if mesh.w is not None:
            w = np.repeat(mesh.w[loop], sides, axis=0)
            t.w = w if closed else np.vstack([w, mesh.w[loop[:1]], mesh.w[loop[-1:]]])
        out.append(replace(t, mat=mesh.mat if mat is None else mat, color=mesh.color if color is None else color, bone=mesh.bone))
    return out
