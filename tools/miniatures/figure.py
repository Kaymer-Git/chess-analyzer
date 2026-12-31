"""Dresses a body: cloth, armour, hair and what the hands hold, all fitted to its shape.

Parts are modelled on the body at rest. `wear` bends them with it, `attach` keeps them stiff
and `hold` puts them in a hand.
"""

from dataclasses import replace

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from body import FEMALE, MALE, Body
from mesh import *

# The app's skeleton: bone -> the joint it turns about. Defined in rest order.
SKELETON = {
    "root": None, "spine": "spine04", "head": "neck02",
    "armR": "upperarm01.R", "foreR": "lowerarm01.R", "handR": "wrist.R",
    "armL": "upperarm01.L", "foreL": "lowerarm01.L", "handL": "wrist.L",
    "gripR": None, "gripL": None, "cloth": "root",
    "thighL": "upperleg01.L", "shinL": "lowerleg01.L", "footL": "foot.L", "thighR": "upperleg01.R", "shinR": "lowerleg01.R", "footR": "foot.R",
    # Only for riders; see horse.py. The base is where the piece stands.
    "base": None, "mount": None, "neck": None, "tail": None,
    **{f"{part}{end}{side}": None for end in "FH" for side in "LR" for part in ("leg", "knee", "hoof")},  # fore and hind legs
}
PARENTS = {"spine": "root", "head": "spine", "armR": "spine", "foreR": "armR", "handR": "foreR", "gripR": "handR",
           "armL": "spine", "foreL": "armL", "handL": "foreL", "gripL": "handL", "cloth": "root", "root": "mount",
           "mount": "base", "neck": "mount", "tail": "mount",
           **{b + s: a + s for s in "LR" for a, b in (("thigh", "shin"), ("shin", "foot"))}, "thighL": "root", "thighR": "root",
           **{f"{b}{end}{s}": f"{a}{end}{s}" if a != "mount" else a for end in "FH" for s in "LR" for a, b in (("mount", "leg"), ("leg", "knee"), ("knee", "hoof"))}}
BONES = list(SKELETON)

SHOULDER, ELBOW, WRIST = np.array([0.108, 0.801, 0.012]), np.array([0.203, 0.691, 0.011]), np.array([0.279, 0.619, 0.118])
WAIST = 0.6
HEAD = np.array([0, 0.945, 0.036])  # its centre, at the height of the brow
step = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))


def app_bone(name):
    base, side = (name[:-2], name[-1]) if name[-2:] in (".L", ".R") else (name, "")
    if base.startswith("upperarm"):
        return "arm" + side
    if base.startswith("lowerarm"):
        return "fore" + side
    if base.startswith(("wrist", "finger", "metacarpal")):
        return "hand" + side
    if base.startswith(("spine0", "clavicle", "shoulder", "breast", "neck01")):
        return "root" if base == "spine05" else "spine"
    for start, bone in (("upperleg", "thigh"), ("lowerleg", "shin"), ("foot", "foot"), ("toe", "foot")):
        if base.startswith(start):
            return bone + side
    if base.startswith(("root", "pelvis")):
        return "root"
    return "head"


def over_legs(v, w, most=0.75):
    """Let what hangs from the hips be pushed by the thighs, so that they don't come through it."""
    amount = most * step(0.56 - v[:, 1], 0, 0.14)
    left = step(v[:, 0], -0.05, 0.05)
    hips = w[:, [BONES.index("root"), BONES.index("cloth")]]
    w = w.copy()
    w[:, [BONES.index("root"), BONES.index("cloth")]] = hips * (1 - amount)[:, None]
    w[:, BONES.index("thighL")] += hips.sum(1) * amount * left
    w[:, BONES.index("thighR")] += hips.sum(1) * amount * (1 - left)
    return w


def along_arm(v):
    """0 at the shoulder, 1 at the elbow, 2 at the wrist; below 0 on the body."""
    p = np.column_stack([np.abs(v[:, 0]), v[:, 1:]])
    upper, lower = ELBOW - SHOULDER, WRIST - ELBOW
    a, b = (p - SHOULDER) @ upper / (upper @ upper), (p - ELBOW) @ lower / (lower @ lower)
    arm = np.where(a < 1, a, 1 + np.maximum(b, 0))
    # The flanks are beside the arm, not part of it.
    return np.minimum(arm, (p[:, 0] - 0.1 - np.maximum(0, 0.8 - p[:, 1]) * 0.3) * 25)


def wrinkles(v, amount, size=26, stretch=(1, 0.35, 1), seed=1):
    """Soft creases that run mostly up and down."""
    n = noise(v * size * np.array(stretch), 2, seed)
    return amount * (1 - np.abs(n) * 2.2)


class Figure:
    def __init__(self, body=MALE, seed=1, **pose):
        self.body = Body(body)
        self.seed = seed
        self.body.pose(**pose)
        self.parts = []
        self.shift = np.zeros(3)  # how far a rider was lifted
        self.female = body is FEMALE
        self.groups = np.zeros((len(self.body.names), len(BONES)))
        for i, name in enumerate(self.body.names):
            self.groups[i, BONES.index(app_bone(name))] = 1
        torso = self.body.sheet("helper-tights")
        arms = sum(torso.w[:, i] for i, n in enumerate(self.body.names) if n.startswith(("upperarm", "lowerarm")))
        torso = compact(replace(torso, f=[f[(arms[f] < 0.45).all(1)] for f in torso.f]))
        self.torso = relax(torso, 4)
        self.tree = BVHTree.FromPolygons(self.torso.v.tolist(), [list(map(int, f)) for a in self.torso.f for f in a])
        self.nearest = lambda v: np.array([self.tree.find_nearest(Vector(p))[2] for p in v])

    # Putting parts on

    def wear(self, mesh, sway=0.0):
        """`sway` lets the lower part follow the cloth bone, which trails behind movement."""
        v = self.body.apply(mesh.v, mesh.w)
        w = mesh.w @ self.groups
        if sway:
            for side in "LR":  # cloth has no knees
                for below in ("shin", "foot"):
                    w[:, BONES.index("thigh" + side)] += w[:, BONES.index(below + side)]
                    w[:, BONES.index(below + side)] = 0
            amount = sway * step(WAIST - mesh.v[:, 1], 0, 0.45)
            w = w * (1 - amount[:, None])
            w[:, BONES.index("cloth")] += amount
        self.parts.append(replace(mesh, v=v, w=w))
        return self.parts[-1]

    def attach(self, mesh, bone):
        """`bone` is one of the body's own."""
        self.parts.append(replace(mesh.by(self.body.matrix[bone]), bone=app_bone(bone), w=None))

    def place(self, mesh, bone):
        """For parts that are already where they belong in the pose."""
        self.parts.append(replace(mesh, bone=bone, w=None))

    def hold(self, meshes, side="R", up=(0, 1, 0), forward=(0, 0, 1), slide=0.0):
        """Meshes stand on y = 0 at the grip, and y points along `up`."""
        up = np.asarray(up, float) / np.linalg.norm(up)
        m = frame(self.body.grip(side) + up * slide, up, forward)
        for mesh in _flat(meshes):
            self.place(mesh.by(m), "grip" + side)

    # The body itself

    def skin(self, keep=None, detail=1, color=SKIN):
        """What shows of the body: by default head and hands."""
        keep = keep or (lambda v: np.maximum(v[:, 1] - 0.845, along_arm(v) - 1.9))
        mesh = self.body.sheet("body", mat=PAINT, color=color)
        self.wear(divide(cut(mesh, keep, tidy=False), detail))
        for side in "lr":
            eye = self.body.sheet(f"helper-{side}-eye", mat=PAINT, color=WHITE)
            self.wear(eye)
            c = eye.v.mean(0)
            r = (eye.v[:, 0].max() - eye.v[:, 0].min()) / 2
            self.attach(ball(r * 0.52, 10, color=DARK, mat=PAINT).moved(c + [0, 0, r * 0.62]), "head")

    def hair(self, length=0.0, color=LOCKS, volume=0.006, beard=0.0, brow=True, front=0.965):
        """Short hair follows the skull; `length` lets it fall down the back."""
        head = self.body.sheet("body", mat=HAIR, color=color)
        def scalp(v):
            line = np.where(v[:, 2] > 0.045, front + (0.06 - np.abs(v[:, 0])) * 0.0 + (v[:, 2] - 0.045) * 0.25, 0.9 + step(v[:, 2], -0.01, 0.045) * 0.055)
            return v[:, 1] - line
        cap = divide(cut(head, scalp, tidy=False), 1)
        n = normals(cap)
        angle = np.arctan2(cap.v[:, 0], cap.v[:, 2] - 0.03)
        strands = noise(np.column_stack([angle * 14, cap.v[:, 1] * 12, angle * 3]), 2, self.seed)
        cap.v += n * (volume * (1 + 0.5 * strands))[:, None]
        self.wear(cap)
        if brow:
            for s in (-1, 1):
                t = np.linspace(0, 1, 7)
                path = np.column_stack([s * (0.008 + t * 0.024), 0.95 + np.sin(t * 2.4) * 0.004, 0.0945 - t**2 * 0.013])
                self.attach(tube(path, 0.0022 * np.sin(0.4 + t * 2.5), 5, mat=HAIR, color=color), "head")
        if beard:
            def jaw(v):
                return np.minimum.reduce([0.912 - np.abs(v[:, 0]) * -0.75 - v[:, 1], v[:, 1] - 0.868, v[:, 2] - 0.02])
            chin = divide(cut(head, jaw, tidy=False), 1)
            n = normals(chin)
            low = step(0.915 - chin.v[:, 1], 0, 0.045) * step(chin.v[:, 2], 0.03, 0.09)
            strands = noise(np.column_stack([chin.v[:, 0] * 260, chin.v[:, 1] * 30, chin.v[:, 2] * 60]), 2, self.seed + 3)
            chin.v += n * 0.005 * (1 + 0.6 * strands)[:, None] + low[:, None] * [0, -beard * 0.6, beard * 0.18]
            chin.v[:, 0] *= 1 - low * 0.35
            self.wear(chin)
        if length:
            self.locks(length, color)

    def locks(self, length, color=LOCKS, spread=1.0, count=26):
        """Long hair, as overlapping tresses."""
        rng = np.random.default_rng(self.seed)
        for i in range(count):
            a = (i / (count - 1) - 0.5) * 2 * 1.75 * spread
            start = HEAD + [np.sin(a) * 0.047, 0.012 + rng.uniform(-0.01, 0.012), -np.cos(a) * 0.056]
            t = np.linspace(0, 1, 12)[:, None]
            drop = length * rng.uniform(0.85, 1.05)
            out = np.array([np.sin(a) * 0.055, 0, -np.cos(a) * 0.05 - 0.025])
            path = start + out * np.sin(t * 1.9) * 0.9 - np.array([0, 1, 0]) * (t**1.15) * drop
            path[:, 0] += 0.006 * np.sin(t[:, 0] * 9 + i)
            lock = tube(path, 0.012 * (1 - 0.75 * t[:, 0] ** 3), 7, flat=0.55, mat=HAIR, color=color)
            self.parts.append(replace(lock.by(self.body.matrix["spine01"]), w=_blend(lock.v[:, 1], 0.86, 0.93, "spine", "head")))

    # Cloth

    def tunic(self, hem=0.3, sleeve=1.0, mat=WOOL, color=MAIN, offset=0.008, flare=0.03, folds=0.012, count=9, neck=0.862, detail=2, trim=None, thick=0.004, open_front=False, split=0.0):
        """From the neck to the hem. `sleeve` is measured along the arm: 1 elbow, 2 wrist."""
        shirt = self.body.sheet("helper-tights", mat=mat, color=color)
        low = WAIST - 0.035
        # The breast bone keeps armpits open; the sleeve ends where asked.
        shirt = cut(shirt, lambda v: np.minimum.reduce([v[:, 1] - np.where(along_arm(v) > 0.3, -1, low), sleeve - along_arm(v), neck - v[:, 1] + np.abs(v[:, 0]) * 0.2]))
        shirt = divide(shirt, detail)
        arm = np.clip(along_arm(shirt.v), 0, 2)
        loose = offset + wrinkles(shirt.v, folds * 0.45, 30, (1, 0.6, 1), self.seed) * (0.4 + arm * 0.6) + arm * offset * 0.4
        shirt.v = shirt.v + normals(shirt) * loose[:, None]
        self._cloth(shirt, thick, trim, edge=(lambda v: along_arm(v) - sleeve + 0.16) if sleeve > 0.5 else None)
        if hem < low:
            self.skirt(hem, mat, color, offset, flare, folds, count, detail, trim, thick, open_front, split)

    def skirt(self, hem, mat=WOOL, color=MAIN, offset=0.008, flare=0.03, folds=0.012, count=9, detail=2, trim=None, thick=0.004, open_front=False, split=0.0, top=WAIST + 0.012, sway=0.35):
        cloth = self.body.sheet("helper-skirt", mat=mat, color=color)
        # The skirt of the base mesh ends at 0.07, so longer ones are stretched.
        y = cloth.v[:, 1]
        if hem < 0.09:
            cloth.v[:, 1] = top + 0.007 - (top + 0.007 - y) * (top - hem + 0.012) / (top - 0.07)
            hem = -1
        cloth = divide(cloth, 1)
        cloth = cut(cloth, lambda v: np.minimum(v[:, 1] - hem, top - v[:, 1]))
        if open_front:
            cloth = cut(cloth, lambda v: np.where(v[:, 2] > 0, np.abs(v[:, 0]) - 0.012 - (top - v[:, 1]) * open_front, 1.0))
        if split:
            cloth = cut(cloth, lambda v: np.where(np.abs(v[:, 0]) > 0.05, np.abs(v[:, 2] - 0.01) - (top - split - v[:, 1]) * 0.1, 1.0))
        cloth = divide(cloth, detail - 1)
        t = np.clip((top - cloth.v[:, 1]) / max(0.12, top - max(hem, 0.05)), 0, 1.05)
        a = np.arctan2(cloth.v[:, 0], cloth.v[:, 2])
        out = np.column_stack([np.sin(a), np.zeros(len(a)), np.cos(a)])
        cloth.v = cloth.v + out * (offset + flare * t + self._pleats(a, cloth.v[:, 1], count) * folds * t**0.75)[:, None]
        low = np.sort(cloth.v[:, 1])[len(cloth.v) // 50]
        self._cloth(cloth, thick, trim, sway, lambda v: low + 0.028 - v[:, 1])

    def _pleats(self, a, y, count):
        wander = noise(np.column_stack([np.cos(a) * 1.4, y * 3.2, np.sin(a) * 1.4]), 2, self.seed + 9)
        wave = np.sin(a * count + wander * 4.5 + self.seed)
        fine = np.sin(a * count * 2.7 - wander * 6)
        return np.sign(wave) * np.abs(wave) ** 0.75 * (0.8 + 0.6 * wander) + 0.22 * fine

    def _cloth(self, mesh, thick, trim, sway=0.0, edge=None):
        if trim is not None and edge:
            band = cut(mesh, edge)
            band.v = band.v + normals(band) * 0.0018
            self.wear(thicken(replace(band, color=trim), 0.002), sway)
        self.wear(thicken(mesh, thick) if thick else mesh, sway)

    def sleeves(self, start=0.0, end=2.0, wide=0.06, mat=WOOL, color=MAIN, folds=0.01, trim=None):
        """Wide, hanging sleeves of robes and gowns."""
        for side, s in (("L", 1), ("R", -1)):
            names = [f"upperarm01.{side}", f"lowerarm01.{side}", f"wrist.{side}"]
            p = np.array([self.body.at(n) for n in names])
            n, m = 22, 36
            t = np.linspace(start, end * 0.97, n)
            path = np.where(t[:, None] < 1, p[0] + (p[1] - p[0]) * t[:, None], p[1] + (p[2] - p[1]) * (t[:, None] - 1))
            path[1:-1] = path[1:-1] * 0.5 + (path[:-2] + path[2:]) * 0.25
            axis = np.gradient(path, axis=0)
            axis /= np.linalg.norm(axis, axis=1, keepdims=True)
            down = np.array([0, -1.0, 0]) - axis * (axis @ [0, -1.0, 0])[:, None]
            down /= np.linalg.norm(down, axis=1, keepdims=True) + 1e-6
            across = np.cross(axis, down)
            b = np.linspace(0, 2 * np.pi, m, endpoint=False)
            grow = step(t, 0.3, 2.0)
            r = 0.043 - 0.008 * np.minimum(t, 1) + 0.006 * grow
            hang = np.clip(np.cos(b), 0, 1) ** 1.3
            crease = noise(np.column_stack([np.repeat(t * 3.2, m), np.tile(np.cos(b) * 2.2, n), np.tile(np.sin(b) * 2.2, n)]), 2, self.seed + 5).reshape(n, m)
            v = path[:, None] + (np.cos(b)[None] * r[:, None] + hang[None] * (wide * grow)[:, None] + folds * crease * (0.35 + grow)[:, None])[..., None] * down[:, None] \
                + (np.sin(b)[None] * r[:, None] * (1 - 0.35 * hang[None] * grow[:, None]) + folds * 0.6 * crease)[..., None] * across[:, None]
            mesh = Mesh(v.reshape(-1, 3), [grid_faces(n, m, wrap_columns=True)], mat, color)
            k = np.repeat(t, m)
            w = np.zeros((n * m, len(BONES)))
            fore = step(k, 0.8, 1.2)
            top = 1 - step(k, -0.1, 0.3)
            w[:, BONES.index("fore" + side)] = fore
            w[:, BONES.index("arm" + side)] = (1 - fore) * (1 - top)
            w[:, BONES.index("spine")] = (1 - fore) * top
            mesh.w = w
            sheet = thicken(mesh, 0.003)
            self.parts.append(sheet)
            if trim is not None:
                edge = compact(replace(mesh, f=[f[(k[f] > end * 0.9).all(1)] for f in mesh.f], color=trim))
                edge.v = edge.v + normals(edge) * 0.0018
                self.parts.append(edge)

    def trousers(self, mat=WOOL, color=SHADE, offset=0.004, low=0.05, folds=0.004):
        legs = cut(self.body.sheet("helper-tights", mat=mat, color=color), lambda v: np.minimum.reduce([WAIST + 0.01 - v[:, 1], v[:, 1] - low, 0.22 - np.abs(v[:, 0]), 0.5 - along_arm(v) + (0.6 - v[:, 1]) * 20]))
        legs = divide(legs, 1)
        knee = np.exp(-((legs.v[:, 1] - 0.29) / 0.06) ** 2) + np.exp(-((legs.v[:, 1] - 0.07) / 0.04) ** 2)
        legs.v = legs.v + normals(legs) * (offset + wrinkles(legs.v, folds, 34, (1, 1.6, 1), self.seed + 2) * (0.35 + knee))[:, None]
        self.wear(legs)

    def boots(self, top=0.17, mat=LEATHER, color=HIDE, offset=0.006, cuff=True, sole=True):
        boot = cut(self.body.sheet("helper-tights", mat=mat, color=color), lambda v: np.minimum(top - v[:, 1], 0.25 - np.abs(v[:, 0])))
        boot = relax(divide(boot, 1), 3)
        boot.v = boot.v + normals(boot) * (offset + wrinkles(boot.v, 0.0028, 40, (1, 2.4, 1), self.seed) * step(boot.v[:, 1], 0.03, 0.07))[:, None]
        boot.v[:, 1] = np.maximum(boot.v[:, 1], 0.001)
        self.wear(thicken(boot, 0.003))
        if cuff:
            for t in edge_trim(boot, 0.0035):
                self.wear(t)
        if sole:
            foot = cut(boot, lambda v: 0.012 - v[:, 1])
            foot.v = foot.v + normals(foot) * [[0.003, 0, 0.003]]
            self.wear(replace(foot, color=DARK))

    def bare_legs(self, low=0.0, high=0.5):
        self.skin(lambda v: np.minimum.reduce([high - v[:, 1], v[:, 1] - low, 0.2 - np.abs(v[:, 0]), 0.5 - along_arm(v) + (0.6 - v[:, 1]) * 20]))

    def cape(self, length=0.72, color=ACCENT, mat=WOOL, folds=0.022, width=1.0, collar=None, clasp=True, wrap=1.85, stand=0.0):
        """Hangs from the shoulders."""
        rows, columns = 46, 90
        s, u = np.linspace(0, 1, rows)[:, None], np.linspace(-1, 1, columns)[None]
        a = u * wrap * (1 - 0.3 * step(s, 0.15, 0.8))
        # From the neck over the shoulders, then down.
        over = step(s, 0, 0.17)
        rx = 0.062 + 0.082 * over + 0.05 * s * width
        rz = 0.058 + 0.022 * over + 0.055 * s * width
        y = 0.868 - 0.05 * over * np.abs(np.sin(a)) ** 1.5 - 0.022 * over - np.maximum(0, s - 0.08) * length
        wander = noise(np.stack(np.broadcast_arrays(np.sin(a) * 1.6, s * 1.7, np.cos(a) * 1.6), -1), 2, self.seed + 4)
        wave = np.sin(a * 8.5 + wander * 5 + self.seed)
        pleat = np.sign(wave) * np.abs(wave) ** 0.7 * folds * step(s, 0.05, 0.75) * (0.75 + 0.7 * wander)
        x, z = np.sin(a) * (rx + pleat), -np.cos(a) * (rz + pleat) - 0.012 * over - 0.03 * s
        v = np.stack(np.broadcast_arrays(x, y + stand * (1 - over) * 0.05, z), -1).reshape(-1, 3)
        mesh = Mesh(v, [grid_faces(rows, columns)[:, ::-1]], mat, color)
        self._push_out(mesh, 0.022)
        fall = np.repeat(s[:, 0], columns)
        w = np.zeros((len(v), len(BONES)))
        w[:, BONES.index("cloth")] = 0.75 * step(fall, 0.35, 1)
        w[:, BONES.index("spine")] = 1 - w[:, BONES.index("cloth")]
        placed = replace(thicken(mesh, 0.004).by(self.body.matrix["spine02"]), w=np.vstack([w, w]))
        self.parts.append(placed)
        if collar:
            for t in edge_trim(mesh, 0.007, *collar, sides=7):
                k = step(0.8 - t.v[:, 1], 0.1, length)
                tw = np.zeros((len(t.v), len(BONES)))
                tw[:, BONES.index("cloth")], tw[:, BONES.index("spine")] = 0.75 * k, 1 - 0.75 * k
                self.parts.append(replace(t.by(self.body.matrix["spine02"]), w=tw))
        if clasp:
            for sx in (-1, 1):
                self.attach(lathe([[0, 0.006], [0.009, 0.005], [0.012, 0], [0.012, -0.003]], 16, mat=GOLD, color=GILT).moved([sx * 0.06, 0.822, 0.066], (np.pi / 2 - 0.3, 0, 0)), "spine02")

    def _push_out(self, mesh, gap):
        """Keep a sheet outside the body."""
        for i, p in enumerate(mesh.v):
            near, normal, _, distance = self.tree.find_nearest(Vector(p))
            inside = (Vector(p) - near).dot(normal)
            if inside < gap and distance < 0.09:
                mesh.v[i] += np.array(normal) * (gap - inside)

    # Around the body

    def girth(self, y, a, offset=0.0):
        """Points on the body's surface at a height and an angle (0 is the front)."""
        y, a = np.broadcast_arrays(np.asarray(y, float), np.asarray(a, float))
        out = np.empty((*y.shape, 3))
        for i in np.ndindex(y.shape):
            way = Vector((np.sin(a[i]), 0, np.cos(a[i])))
            center = Vector((0, y[i], 0.012))
            hit = self.tree.ray_cast(center + way * 0.4, -way)[0]
            r = min(0.4, (hit - center).length) if hit else 0.09
            out[i] = center + way * (r + offset)
        return out

    def band(self, low, high, offset=0.012, thick=0.006, color=HIDE, mat=LEATHER, span=np.pi, center=0.0, segments=64, slope=0.0, smooth=6, bone=None, bulge=0.0, bevel=True, tilt=0.0):
        """A strap or plate around the body."""
        closed = span >= np.pi
        a = np.linspace(-span, span, segments, endpoint=not closed) + center
        rows = np.array([0, 0.12, 0.5, 0.88, 1.0])
        y = low + (high - low) * rows[:, None] + slope * np.cos(a)[None] + tilt * np.sin(a)[None]
        p = self.girth(y, a[None] + 0 * y, offset)
        c = np.array([0, 0, 0.012])
        for _ in range(smooth):
            q = (np.roll(p, 1, 1) + np.roll(p, -1, 1)) / 2
            if not closed:
                q[:, 0], q[:, -1] = p[:, 0], p[:, -1]
            p = p + (q - p) * 0.6
        flat = p - c
        flat[..., 1] = 0
        n = flat / np.linalg.norm(flat, axis=-1, keepdims=True)
        p = p + n * (thick * np.array([0.0, 1, 1.15, 1, 0.0])[:, None, None] * (1 if bevel else 0) + bulge * np.array([0, 0.5, 1, 0.5, 0])[:, None, None])
        mesh = Mesh(p.reshape(-1, 3), [grid_faces(len(rows), segments, wrap_columns=closed)], mat, color)
        return self._fit(mesh, thick, bone)

    def _fit(self, mesh, thick=0.0, bone=None):
        """Bend with whatever part of the body is nearest."""
        if thick:
            mesh = thicken(mesh, thick)
        if bone:
            self.attach(mesh, bone)
            return mesh
        corner = np.concatenate([f for f in self.torso.f])
        near = corner[self.nearest(mesh.v)][:, 0]
        mesh.w = self.torso.w[near]
        self.wear(mesh)
        return mesh

    def belt(self, y=WAIST, high=0.026, color=HIDE, buckle=GILT, offset=0.016, tail=0.11, mat=LEATHER):
        self.band(y - high / 2, y + high / 2, offset, 0.005, color, mat)
        front = self.girth(y, 0, offset + 0.011)
        if buckle is not None:
            o = [[-0.016, -0.017], [0.016, -0.017], [0.019, 0], [0.016, 0.017], [-0.016, 0.017], [-0.019, 0]]
            self.attach(tube([[x, yy, 0] for x, yy in o], 0.0032, 7, closed=True, mat=GOLD, color=buckle).moved(front), "spine05")
            self.attach(rod(0.03, 0.002, mat=GOLD, color=buckle).moved(front + [-0.015, 0, 0], (0, 0, -np.pi / 2)), "spine05")
        if tail:
            t = np.linspace(0, 1, 10)[:, None]
            v = np.concatenate([front + [0.028, 0, -0.004] + np.column_stack([np.full(10, dx) + t[:, 0] * 0.012, -t[:, 0] * tail, np.sin(t[:, 0] * 2) * 0.018]) for dx in (-0.008, 0.008)])
            strip = Mesh(v, [np.column_stack([np.arange(9), np.arange(1, 10), np.arange(11, 20), np.arange(10, 19)])[:, ::-1]], mat, color)
            self.attach(thicken(strip, 0.003), "spine05")

    def cuirass(self, low=0.6, high=0.83, offset=0.016, smooth=9, mat=STEEL, color=IRON, trim=(GOLD, GILT), hole=0.3, neck=0.05, thick=0.005, ridge=0.006, muscles=False):
        """A breast and back plate."""
        source = self.body.sheet("body" if muscles else "helper-tights", mat=mat, color=color)
        shape = lambda v: np.minimum.reduce([v[:, 1] - low - 0.012 * np.cos(np.arctan2(v[:, 0], v[:, 2]) * 2), high - v[:, 1] - np.where(v[:, 2] > 0.01, 0.028, 0.0) * step(0.075 - np.abs(v[:, 0]), 0, 0.075),
                                             (0.088 + 0.03 * step(v[:, 1], 0.74, 0.62) - np.abs(v[:, 0])) * 1.0, np.hypot(v[:, 0], (v[:, 1] - 0.875) * 0.9) - neck, 0.3 - along_arm(v) * 1.0 + hole])
        plate_ = cut(divide(source, 1), shape)
        plate_ = relax(plate_, smooth)
        if not muscles:
            plate_ = divide(plate_, 1)
        middle = np.exp(-(plate_.v[:, 0] / 0.02) ** 2) * (plate_.v[:, 2] > 0.02)
        n = normals(plate_)
        plate_.v = plate_.v + n * offset + np.array([0, 0, 1.0]) * (ridge * middle)[:, None]
        if muscles:
            plate_.v = plate_.v + n * 0.004
        self.wear(thicken(plate_, thick))
        if trim:
            for t in edge_trim(plate_, 0.0042, *trim):
                self.wear(t)
        return plate_

    def limb(self, start, end, leg=False, offset=0.01, mat=STEEL, color=IRON, trim=(GOLD, GILT), sides="LR", smooth=5, half=False, thick=0.004, ridge=0.0):
        """A tube of armour on an arm (0 shoulder, 1 elbow, 2 wrist) or, with heights, a leg."""
        sheet = self.body.sheet("helper-tights", mat=mat, color=color)
        for side in sides:
            s = 1 if side == "L" else -1
            def keep(v):
                on = v[:, 0] * s
                if leg:
                    parts = [v[:, 1] - start, end - v[:, 1], on - 0.012, 0.2 - on, 0.5 - along_arm(v) + (0.55 - v[:, 1]) * 20]
                    if half:
                        parts.append(v[:, 2] + 0.004)
                else:
                    parts = [along_arm(v) * 0.14 - start * 0.14, (end - along_arm(v)) * 0.14, on]
                return np.minimum.reduce(parts)
            shell = cut(divide(sheet, 1), keep)
            shell = relax(shell, smooth)
            shell.v = shell.v + normals(shell) * offset
            if ridge:
                shell.v[:, 2] += ridge * np.exp(-((shell.v[:, 0] * s - shell.v[:, 0].mean() * s) / 0.012) ** 2) * (shell.v[:, 2] > 0.02)
            self.wear(thicken(shell, thick))
            if trim:
                for t in edge_trim(shell, 0.003, *trim):
                    self.wear(t)

    def pauldrons(self, size=0.062, lames=3, mat=STEEL, color=IRON, trim=(GOLD, GILT), spike=0.0, square=0.0):
        """Overlapping shoulder plates."""
        for side, s in (("L", 1), ("R", -1)):
            direction = (ELBOW - SHOULDER) * [s, 1, 1]
            m = frame(SHOULDER * [s, 1, 1] + [s * 0.004, 0.004, 0], -direction, (0, 0, 1))
            for i in range(lames + 1):
                top = i == 0
                r, y = size * (1 - 0.05 * i), -0.034 * (i - 0.4) * size / 0.062
                a = np.linspace(-1.75, 1.75, 30)
                b = np.linspace(0.05, 1.25, 9) if top else np.linspace(0, 1, 4)
                if top:
                    v = np.stack([np.sin(b)[:, None] * np.sin(a) * r, np.broadcast_to(np.cos(b)[:, None] * r * 0.8, (9, 30)), np.sin(b)[:, None] * np.cos(a) * r], -1)
                else:
                    v = np.stack([(r + b[:, None] * 0.003) * np.sin(a), np.broadcast_to(y + 0.012 - b[:, None] * 0.034, (4, 30)), (r + b[:, None] * 0.003) * np.cos(a)], -1)
                turn = rotation(0, s * np.pi / 2, 0)
                sheet = Mesh(v.reshape(-1, 3) @ turn.T, [grid_faces(len(v), 30)[:, ::-1]], mat, color)
                for part in [thicken(sheet, 0.004), *(edge_trim(sheet, 0.0028, *trim) if trim else [])]:
                    self.attach(part.by(m), f"upperarm01.{side}")
            if spike:
                self.attach(lathe([[0.02, 0], [0.012, spike * 0.35], [0.0, spike]], 12, mat=mat, color=color).by(m @ _shift(0, size * 0.72, 0)), f"upperarm01.{side}")

    def lamellar(self, low, high, rows, plates=30, offset=0.014, mat=LEATHER, color=MAIN, lace=ACCENT, span=np.pi, gap=0.92, flare=0.0, thick=0.004, round_=False):
        """Rows of small plates laced together."""
        high_ = (high - low) / rows
        unit = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.35], [0.3, 0.55], [-0.3, 0.55], [-0.5, 0.35]] if not round_ else \
            [[np.sin(a) * 0.5, np.cos(a) * 0.55 + (0.25 if abs(a) > 1.8 else 0)] for a in np.linspace(0, 2 * np.pi, 8, endpoint=False)]
        parts = []
        for r in range(rows):
            y = low + (r + 0.5) * high_
            a = np.linspace(-span, span, plates, endpoint=False) + (r % 2) * span / plates
            t = 1 - (r + 0.5) / rows
            p = self.girth(np.full(plates, y), a, offset + 0.002 * (rows - r) * 0.4 + flare * t)
            width = np.linalg.norm(np.roll(p, -1, 0) - p, axis=1)
            width = np.minimum(width, np.median(width) * 1.6)
            for q, k, w in zip(p, a, width):
                one = plate(np.array(unit) * [w * gap, high_ * 1.25], thick, 0.35, mat=mat, color=color)
                parts.append(one.moved(q, (-0.12, k, 0)))
        self._fit(join(parts))
        if lace is not None:
            for r in range(rows + 1):
                y = low + r * high_
                t = 1 - r / rows
                a = np.linspace(-span, span, 72)
                p = self.girth(np.full(72, y), a, offset + 0.0055 + 0.0008 * (rows - r) + flare * t)
                self._fit(tube(p, 0.0021 + 0.0007 * np.sin(np.arange(72) * np.pi), 5, mat=WOOL, color=lace))

    def strips(self, y, length, count=22, width=0.02, color=HIDE, mat=LEATHER, offset=0.02, flare=0.02, end=GILT, span=np.pi, sway=0.5, bone=None):
        """Hanging leather strips, such as Roman pteruges."""
        for a in np.linspace(-span, span, count, endpoint=False) + span / count:
            top = self.girth(y, a, offset)
            way = np.array([np.sin(a), 0, np.cos(a)])
            outline = [[-width / 2, 0], [width / 2, 0], [width / 2, -length * 0.88], [0, -length], [-width / 2, -length * 0.88]]
            strip = plate(outline, 0.004, 0.3, mat=mat, color=color).moved(top, (-flare / length, a, 0))
            n = len(strip.v)
            w = _blend(strip.v[:, 1], y - length, y + 0.02, "cloth", "root")
            w[:, BONES.index("root")] += w[:, BONES.index("cloth")] * (1 - sway)
            w[:, BONES.index("cloth")] *= sway
            self.parts.append(replace(strip.by(self.body.matrix["spine05"]), w=over_legs(strip.v, w[:n])))
            if end is not None:
                stud = ball(width * 0.24, 8, mat=GOLD, color=end).moved(top + way * (flare * 0.8 + 0.003) + [0, -length * 0.86, 0], scale=[1, 1, 0.6])
                low = np.argmin(strip.v[:, 1])
                self.parts.append(replace(stud.by(self.body.matrix["spine05"]), w=np.tile(over_legs(strip.v, w[:n])[low], (len(stud.v), 1))))

    def collar(self, low=0.79, high=0.862, rings=4, colors=(GILT, ACCENT, MAIN), mat=GOLD, width=0.115):
        """A broad necklace lying on the chest and shoulders."""
        t0 = np.linspace(0, 1, rings + 1)
        for i in range(rings):
            t = np.linspace(t0[i], t0[i + 1], 4)[:, None]
            a = np.linspace(0, 2 * np.pi, 72, endpoint=False)[None]
            rx, rz = 0.045 + (width - 0.045) * t, 0.045 + 0.045 * t
            y = high - (high - low) * t**1.3 * (0.62 + 0.38 * np.cos(a) ** 2) - 0.004 * np.sin(np.pi * (t - t0[i]) * rings) * -1
            v = np.stack(np.broadcast_arrays(rx * np.sin(a), y, 0.012 + rz * np.cos(a)), -1).reshape(-1, 3)
            sheet = Mesh(v, [grid_faces(4, 72, wrap_columns=True)[:, ::-1]], GOLD if colors[i % len(colors)] == GILT else mat, colors[i % len(colors)])
            self._push_out(sheet, 0.01)
            self._fit(replace(sheet), 0.004)

    def helmet(self, meshes):
        """Modelled around the head's centre."""
        for mesh in _flat(meshes):
            self.attach(mesh.moved(HEAD), "head")

    def shield(self, meshes, side="L", face=None, at=0.45, out=0.035):
        """Strapped to the forearm. Modelled facing +z with its middle at the origin."""
        elbow, wrist = self.body.at(f"lowerarm01.{side}"), self.body.at(f"wrist.{side}")
        middle = elbow + (wrist - elbow) * at
        face = np.asarray(face if face is not None else ((1 if side == "L" else -1) * 0.55, 0.05, 1.0), float)
        face /= np.linalg.norm(face)
        up = np.array([0, 1.0, 0]) - face * face[1]
        out = max(out, (self.body.grip(side) - middle) @ face + 0.034)  # the fist is behind it
        m = frame(middle + face * out, up, face)
        for mesh in _flat(meshes):
            self.place(mesh.by(m), "fore" + side)

    def scabbard(self, length=0.42, color=HIDE, side=1, width=0.03, curve=0.0):
        hip = self.girth(WAIST - 0.03, side * 1.45, 0.026)
        parts = [replace(blade(length, width, 0.014, fuller=False, curve=curve), mat=LEATHER, color=color, sharp=50),
                 rod(0.02, width * 0.55, mat=GOLD, color=GILT).moved([0, -0.004, 0], scale=[1, 1, 0.6]),
                 rod(0.045, width * 0.42, width * 0.2, mat=GOLD, color=GILT).moved([curve * length * 0.9, length * 0.93, 0], scale=[1, 1, 0.6])]
        for p in parts:
            self.attach(p.moved(turn=(np.pi - 0.0, 0, 0)).moved(turn=(0.35, side * np.pi / 2, 0)).moved(hip), "spine05")


def join(parts):
    """Rigid parts of one material as one mesh."""
    offset, v, tri, quad = 0, [], [], []
    for p in parts:
        v.append(p.v)
        for f in p.f:
            (quad if f.shape[1] == 4 else tri).append(f + offset)
        offset += len(p.v)
    return replace(parts[0], v=np.vstack(v), f=[np.vstack(x) for x in (tri, quad) if x], w=None)


def _blend(y, low, high, below, above):
    w = np.zeros((len(y), len(BONES)))
    t = step(y, low, high)
    w[:, BONES.index(above)], w[:, BONES.index(below)] = t, 1 - t
    return w


def _shift(x, y, z):
    m = np.eye(4)
    m[:3, 3] = x, y, z
    return m


def _flat(meshes):
    if isinstance(meshes, Mesh):
        return [meshes]
    return [m for x in meshes for m in _flat(x)]
