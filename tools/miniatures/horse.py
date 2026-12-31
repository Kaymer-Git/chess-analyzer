"""The horse: a gallop by Mirada for ROME (Apache 2.0), put together into a standing pose."""

from functools import cache

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree

import sources
from figure import BONES, step
from mesh import *

SCALE = 0.47  # so that its back is as high as it should be for a person of height 1
# In which of the 24 frames each leg stands under the body: (left or right, front or hind) -> frame
STANDING = {(1, True): 7, (-1, True): 1, (1, False): 1, (-1, False): 24}
JOINTS = {"mount": (0, 1.35, -1.05), "neck": (0, 1.62, 0.62), "tail": (0, 1.75, -1.62),
          "legFL": (0.2, 1.2, 0.72), "kneeFL": (0.14, 0.68, 0.72), "hoofFL": (0.07, 0.22, 0.65),
          "legFR": (-0.2, 1.2, 0.68), "kneeFR": (-0.17, 0.68, 0.67), "hoofFR": (-0.08, 0.22, 0.68),
          "legHL": (0.2, 1.35, -1.05), "kneeHL": (0.17, 0.72, -1.74), "hoofHL": (0.08, 0.22, -1.81),
          "legHR": (-0.2, 1.35, -1.05), "kneeHR": (-0.17, 0.72, -1.66), "hoofHR": (-0.09, 0.22, -1.65)}


@cache
def _frames():
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(sources.path("basic-horse") / "public/assets/horse.glb"))
    new = [o for o in bpy.data.objects if o not in before]
    item = next(o for o in new if o.name.startswith("Horse") and o.type == "MESH")
    count, frames = len(item.data.vertices), []
    for key in item.data.shape_keys.key_blocks:
        co = np.empty(count * 3, np.float32)
        key.data.foreach_get("co", co)
        frames.append(co.reshape(-1, 3))
    m = np.array(item.matrix_world)
    v = np.array(frames) @ m[:3, :3].T + m[:3, 3]
    faces = np.array([p.vertices[:] for p in item.data.polygons])
    for o in new:
        bpy.data.objects.remove(o)
    return v[..., [0, 2, 1]] * [1, 1, -1], faces


def standing():
    frames, faces = _frames()
    body = frames[1]
    trunk = (body[:, 1] > 1.3) & (np.abs(body[:, 2]) < 1)
    v = body.copy()
    for (side, front), frame_ in STANDING.items():
        other = frames[frame_] + (body - frames[frame_])[trunk].mean(0)
        mean = frames[1:].mean(0)
        there = (np.sign(mean[:, 0]) == side) & ((mean[:, 2] > -0.15) == front)
        amount = there * (1 - step(body[:, 1], 1.05, 1.5))
        v += (other - body) * amount[:, None]
    # Hooves on the ground.
    for side in (1, -1):
        for front in (True, False):
            leg = (np.sign(v[:, 0]) == side) & ((v[:, 2] > -0.3) == front)
            low = v[leg & (v[:, 1] < 0.9), 1].min()
            v[:, 1] -= np.where(leg, low * (1 - step(v[:, 1], 0.2, 1.0)), 0)
    return v, faces


class Horse:
    def __init__(self, figure, color=HORSE, mane=LOCKS):
        self.figure = figure
        v, faces = standing()
        self.v = v
        self.near, self.sides = cKDTree(v), _frames()[0][1:].mean(0)[:, 0] > 0
        mesh = Mesh(v, [faces], COAT, color)
        mesh = relax(mesh, 2, 0.4)
        self.tree = BVHTree.FromPolygons(mesh.v.tolist(), faces.tolist())
        hoof = cut(mesh, lambda p: 0.13 - p[:, 1])
        self.add(mesh)
        self.add(replace(hoof, v=hoof.v + normals(hoof) * 0.012, color=DARK, mat=PAINT))
        for s in (-1, 1):
            hit = self.tree.ray_cast(Vector((s * 1, 2.44, 1.62)), Vector((-s, 0, 0)))[0]
            if hit:
                self.add(ball(0.034, 14, mat=PAINT, color=DARK).moved(np.array(hit) - [s * 0.012, 0, 0]))
        self.mane(mane)
        self.tail(mane)

    def weights(self, v, cloth=False):
        """What hangs over the horse follows its legs only a little, and has no knees."""
        w = np.zeros((len(v), len(BONES)))
        neck = step(v[:, 2] * 0.55 + v[:, 1] * 0.85, 1.72, 2.12)
        tail = (v[:, 2] < -1.6) * step(-v[:, 2], 1.6, 1.75) * (v[:, 1] > 1.35) * (np.abs(v[:, 0]) < 0.2) * (not cloth)
        split = 0.3 if cloth else 0.05
        left = step(v[:, 0], -split, split)
        if not cloth:  # the lower legs nearly touch, so their sides are looked up
            low = 1 - step(v[:, 1], 0.95, 1.15)
            left = left * (1 - low) + self.sides[self.near.query(v)[1]] * low
        fore = (v[:, 2] > 0.1) * (1 - step(v[:, 1], 1.0, 1.35))
        hind = step(-v[:, 2], 0.5, 0.9) * (1 - step(v[:, 1], 0.95, 1.55))
        for end, leg in (("F", fore), ("H", hind * (1 - tail))):
            for side, share in (("L", left), ("R", 1 - left)):
                part = leg * share * (0.4 if cloth else 1)
                knee, hoof = (1 - step(v[:, 1], 0.58, 0.82)) * (not cloth), (1 - step(v[:, 1], 0.14, 0.3)) * (not cloth)
                w[:, BONES.index(f"leg{end}{side}")] = part * (1 - knee)
                w[:, BONES.index(f"knee{end}{side}")] = part * knee * (1 - hoof)
                w[:, BONES.index(f"hoof{end}{side}")] = part * knee * hoof
        w[:, BONES.index("tail")] = tail
        w[:, BONES.index("neck")] = np.where(v[:, 2] > 0, neck, 0)
        w[:, BONES.index("mount")] = np.clip(1 - w.sum(1), 0, 1)
        return w / w.sum(1, keepdims=True)

    def add(self, mesh, bone=None, cloth=False):
        for m in mesh if isinstance(mesh, list) else [mesh]:
            w = None if bone else self.weights(m.v, cloth)
            self.figure.parts.append(replace(m, v=m.v * SCALE, w=w, bone=bone))

    def top(self, z):
        hit = self.tree.ray_cast(Vector((0, 4, z)), Vector((0, -1, 0)))[0]
        return hit.y if hit else 0

    def crest(self, t):
        """Along the top of the neck, from the withers (0) to between the ears (1)."""
        z = 0.5 + np.asarray(t) * 0.86
        return np.array([[0, self.top(k), k] for k in np.atleast_1d(z)])

    def mane(self, color):
        rng = np.random.default_rng(1)
        for t in np.linspace(0.05, 1.0, 40):
            root = self.crest(t)[0]
            n = np.linspace(0, 1, 9)[:, None]
            s = 1 if rng.random() < 0.8 else -1
            long = rng.uniform(0.34, 0.5) * (0.75 + 0.5 * np.sin(t * 3))
            path = root + [0, 0.012, 0] + np.array([s * 0.15, 0, 0]) * np.sin(n * 1.7) + np.array([0, -1, -0.1]) * long * n**1.4 + np.array([0, 0.045, 0]) * np.sin(n * 3)
            path[:, 0] = s * np.maximum(np.abs(path[:, 0]), self._side(path) + 0.012)
            self.add(tube(path, 0.036 * (1 - 0.8 * n[:, 0] ** 2), 6, flat=0.45, mat=HAIR, color=color))
        for x in (-0.03, 0, 0.03):
            n = np.linspace(0, 1, 7)[:, None]
            self.add(tube(self.crest(1.0)[0] + [x, 0.02, 0.02] + np.array([x * 2, -0.26, 0.24]) * n + np.array([0, 0.06, 0]) * np.sin(n * 3), 0.026 * (1 - 0.8 * n[:, 0]), 6, mat=HAIR, color=color))

    def _side(self, path):
        out = []
        for p in path:
            hit = self.tree.ray_cast(Vector((2, p[1], p[2])), Vector((-1, 0, 0)))[0]
            out.append(hit.x if hit else 0)
        return np.array(out)

    def tail(self, color):
        rng = np.random.default_rng(2)
        root = np.array([0, 1.78, -1.63])
        for i in range(30):
            n = np.linspace(0, 1, 13)[:, None]
            a = i * 2.4
            spread = 0.11 * np.sqrt((i + 1) / 30)
            path = root + np.array([np.cos(a) * spread, 0, np.sin(a) * spread * 0.7]) * np.sin(n * 2.3) - np.array([0, 0, 0.2]) * np.sin(n * 1.9) - np.array([0, 1, 0]) * n**1.35 * rng.uniform(0.95, 1.3)
            path[:, 0] += 0.03 * np.sin(n[:, 0] * 6 + i)
            self.add(tube(path, 0.034 * np.sin(0.5 + n[:, 0] * 2.6), 6, mat=HAIR, color=color), "tail")

    # What it wears

    def around(self, y, a, z0=-1.05, z1=0.5):
        """Points on the flanks: `a` runs around the horse, 0 at the chest."""
        way = np.array([np.sin(a), 0, np.cos(a)])
        axis = np.array([0, y, np.clip(np.cos(a) * 3, -1, 1) * (z1 - z0) / 2 + (z0 + z1) / 2])
        hit = self.tree.ray_cast(Vector(axis + way * 1.6), Vector(-way), 1.6)[0]
        return axis, way, (Vector(axis) - hit).length if hit else 0.0

    def cloth(self, hem=0.55, span=np.pi, center=np.pi, color=MAIN, trim=ACCENT, folds=0.035, offset=0.035, mat=WOOL, rows=26, columns=120, height=None):
        """A cloth over the back and flanks; all around for a caparison."""
        closed = span >= np.pi
        angles = np.linspace(-span, span, columns, endpoint=not closed) + center
        v = np.empty((rows, columns, 3))
        for j, a in enumerate(angles):
            front = step(np.cos(a), 0.2, 0.9)
            high = (1.78 if height is None else height) - 0.3 * front
            reach = 0
            for i, s in enumerate(np.linspace(0, 1, rows)):
                y = high - (high - hem) * s**1.05
                axis, way, r = self.around(y, a)
                reach = max(reach, r)  # it hangs down from the widest point
                wander = noise(np.array([[np.sin(a) * 2.2, y * 1.6, np.cos(a) * 2.2]]), 2, 6)[0]
                wave = np.sin(a * 17 + wander * 4)
                v[i, j] = axis + way * (reach + offset + folds * step(s, 0.3, 1) * (wave + 0.5 * wander) + 0.05 * s)
        # Up to the spine.
        ridge = v[0].copy()
        for j in range(columns):
            z = np.clip(v[0, j, 2], -1.55, 0.42)
            ridge[j] = [v[0, j, 0] * 0.12, self.top(z) + offset, z]
        v = np.concatenate([[ridge], [(ridge + v[0]) / 2 + (v[0] - ridge) * [0.18, 0, 0] + [0, 0.05, 0]], v])
        sheet = Mesh(v.reshape(-1, 3), [grid_faces(rows + 2, columns, wrap_columns=closed)[:, ::-1]], mat, color)
        sheet = relax(sheet, 2, 0.5)
        for i, p in enumerate(sheet.v):  # nothing of the horse may show through
            spot, normal, _, _ = self.tree.find_nearest(Vector(p))
            inside = (Vector(p) - spot).dot(normal)
            if inside < 0.03:
                sheet.v[i] += np.array(normal) * (0.03 - inside)
        self.add(thicken(sheet, 0.012), cloth=True)
        if trim is not None:
            row = np.repeat(np.arange(rows + 1), columns if closed else columns - 1)
            edge = compact(replace(sheet, v=sheet.v + normals(sheet) * 0.006, f=[sheet.f[0][row >= rows - 1]], color=trim))
            self.add(edge, cloth=True)
        return sheet

    def saddle(self, color=HIDE, high=1.0):
        z0 = -0.22
        rows, columns = 15, 25
        s, u = np.linspace(-1, 1, rows)[:, None], np.linspace(-1, 1, columns)[None]
        top = np.array([self.top(z0 + k * 0.36) for k in s[:, 0]])[:, None]
        rise = 0.05 + 0.17 * high * np.abs(s) ** 2.6
        x = np.sin(u * 1.35) * 0.4
        y = top + rise * np.cos(u * 1.5) - (1 - np.cos(u * 1.35)) * 0.42
        v = np.stack(np.broadcast_arrays(x, y, z0 + s * 0.36 - 0.05 * np.abs(s) * 0), -1).reshape(-1, 3)
        seat = Mesh(v, [grid_faces(rows, columns)], LEATHER, color)
        self.add([thicken(seat, 0.035), *edge_trim(seat, 0.018, LEATHER, DARK)], "mount")
        for side in (-1, 1):
            flap = plate([[-0.17, 0.1], [0.17, 0.1], [0.2, -0.3], [0.1, -0.45], [-0.12, -0.42], [-0.2, -0.2]], 0.02, 0.3, mat=LEATHER, color=color)
            self.add(flap.moved([side * 0.43, 1.55, z0], (0, side * np.pi / 2, 0)).moved(turn=(0, 0, 0)), "mount")

    def bridle(self, color=HIDE, metal=GILT):
        """Straps on the head, found by going around it."""
        for y0, z0, tilt, r in ((2.27, 1.78, 0.95, 0.014), (2.42, 1.5, 0.25, 0.013)):
            up = np.array([0, np.cos(tilt), -np.sin(tilt)])
            fore = np.array([0, np.sin(tilt), np.cos(tilt)])
            pts = []
            for a in np.linspace(0, 2 * np.pi, 40, endpoint=False):
                way = np.array([np.sin(a), 0, 0]) + fore * np.cos(a)
                hit = self.tree.ray_cast(Vector(np.array([0, y0, z0 - 0.1]) + way * 0.6), Vector(-way), 0.6)[0]
                if hit:
                    pts.append(np.array(hit) + way * 0.012)
            if len(pts) > 10:
                self.add(tube(np.array(pts), r, 6, closed=True, flat=0.6, mat=LEATHER, color=color), "neck")
        for side in (-1, 1):
            z = np.linspace(1.72, 0.2, 18)
            y = np.linspace(2.16, 1.98, 18) - np.sin(np.linspace(0, np.pi, 18)) * 0.2
            path = np.column_stack([side * (0.1 + 0.15 * np.sin(np.linspace(0, 2.4, 18))), y, z])
            path[:, 0] = side * np.maximum(np.abs(path[:, 0]), self._side(path) + 0.02)
            self.add(tube(path, 0.011, 5, mat=LEATHER, color=color))
            self.add(ring(0.035, 0.008, 18, 6, mat=GOLD, color=metal).moved([side * (self._side(np.array([[0, 2.2, 1.7]]))[0] + 0.015), 2.2, 1.7], (0, 0, np.pi / 2)), "neck")

    def straps(self, color=HIDE, studs=GILT):
        """Breast strap and crupper with medals."""
        for y, a0, a1 in ((1.42, -1.25, 1.25),):
            a = np.linspace(a0, a1, 40)
            p = np.array([ax + w * (r + 0.02) for ax, w, r in (self.around(y + 0.1 * abs(k), k) for k in a)])
            self.add(tube(p, 0.026, 6, flat=0.35, mat=LEATHER, color=color), "mount")
            for q in p[4::8]:
                self.add(ball(0.034, 12, mat=GOLD, color=studs).moved(q + [0, -0.01, 0.01]), "mount")

    def face_plate(self, mat=STEEL, color=IRON, trim=(GOLD, GILT), spike=False):
        """A chanfron: armour for the front of the head."""
        rows, columns = 16, 15
        t, u = np.linspace(0, 1, rows), np.linspace(-1, 1, columns)
        v = np.empty((rows, columns, 3))
        for i, s in enumerate(t):
            y, z = 2.62 - s * 0.6, 1.42 + s * 0.42
            for j, k in enumerate(u):
                a = k * (1.15 - 0.25 * s)
                way = np.array([np.sin(a), 0.55 * np.cos(a), 0.83 * np.cos(a)])
                hit = self.tree.ray_cast(Vector(np.array([0, y, z]) + way * 0.6), Vector(-way), 0.65)[0]
                v[i, j] = (np.array(hit) if hit else np.array([0, y, z]) + way * 0.1) + way * 0.022
        sheet = relax(Mesh(v.reshape(-1, 3), [grid_faces(rows, columns)[:, ::-1]], mat, color), 3)
        self.add([thicken(sheet, 0.012), *edge_trim(sheet, 0.01, *trim)], "neck")
        if spike:
            self.add(lathe([[0.03, 0], [0.018, 0.12], [0, 0.32]], 12, mat=mat, color=color).moved([0, 2.55, 1.63], (0.95, 0, 0)), "neck")

    def feather(self, color=ACCENT):
        from equipment import plume
        self.add([replace(p, v=p.v * 2.2) .moved([0, 2.68, 1.36]) for p in plume([0, 0, 0], 0.2, color, 20, 0.6)], "neck")

    def seat(self):
        """Where the rider's hips go, in the figure's coordinates."""
        return np.array([0, self.top(-0.22) + 0.06, -0.24]) * SCALE


def ride(figure, **kw):
    """Put a finished figure on a horse. Returns the horse, so that it can be dressed."""
    riding = list(figure.parts)
    horse = Horse(figure, **kw)
    figure.shift = horse.seat() - (figure.body.at("root") - [0, 0.045, 0])
    for part in riding:
        part.v = part.v + figure.shift
    return horse
