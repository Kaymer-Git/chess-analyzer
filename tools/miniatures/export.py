"""Builds every piece of an army and writes them to one GLB file for the app.

Each piece is there twice: "P" up close and "P_far" for the whole board. Both are skinned to
bones named "P_armR" and so on. The attribute COLOR_0, a common one so that tools keep it, holds, per vertex, the material, the
palette colour, the baked ambient light and the wear.
"""

import json
import os
import struct
import subprocess
import sys
import time
from dataclasses import replace

import bpy  # noqa: F401  (must come first: it brings mathutils)
import numpy as np

import armies
import castles
import classic
from base import TOP, base
from build import assemble, occlusion, reduce
from figure import BONES, PARENTS, SKELETON
from horse import JOINTS
from horse import SCALE as HORSE_SCALE
from textures import OUT

SIZES = {"P": 0.9, "N": 0.68, "B": 1.02, "R": 0.98, "Q": 1.04, "K": 1.14}
NEAR, FAR = 35000, 9500
GROUND = {"medieval": "grass", "rome": "dry", "japan": "grass", "china": "dry", "egypt": "sand", "fantasy": "rock"}


def joints(figure, scale):
    """Where each bone turns, in the app's units."""
    at = {}
    for bone in BONES:
        if bone == "base":
            p = np.zeros(3)
        elif bone in JOINTS:
            p = np.array(JOINTS[bone]) * HORSE_SCALE
        elif figure.body is None:
            p = np.zeros(3)
        elif bone.startswith("grip"):
            p = figure.body.grip(bone[-1]) + figure.shift
        elif bone == "root":
            p = figure.shift
        else:
            p = figure.body.at(SKELETON[bone]) + figure.shift
        at[bone] = p * scale + [0, TOP, 0] if bone != "base" else p
    return at


def piece(army, type):
    figure = classic.piece(type) if army == "classic" else castles.CASTLES[army]() if type == "R" else armies.ARMIES[army][type]()
    scale = SIZES[type] if army != "classic" else 1
    at = joints(figure, scale)
    lift = 0 if army == "classic" else TOP
    parts = [replace(p, v=p.v * scale + [0, lift, 0]) for p in figure.parts]
    tip = max((p.v[:, 1].max() for p in figure.parts if p.bone == "gripR"), default=0) * scale + lift
    out = {}
    for name, budget, rays in ((type, NEAR, 36), (f"{type}_far", FAR, 28)):
        fine = name == type
        stand = [] if army == "classic" else base(GROUND[army], ord(type), feet(parts), fine)
        stand = [replace(p if fine or p.sharp != 180 else thin(p), bone="base") for p in stand]
        arrays = assemble([*reduce(parts, budget), *stand])
        arrays["ao"] = occlusion(arrays, rays)
        out[name] = arrays
    return out, at, {"height": float(max(p.v[:, 1].max() for p in parts if p.bone not in ("gripR", "gripL"))), "tip": float(tip)}


def thin(blades):
    """Half as many blades, each of 5 points and 3 triangles, and wider."""
    middle = blades.v.reshape(-1, 5, 3).mean(1, keepdims=True) * [1, 0, 1]
    v = (blades.v.reshape(-1, 5, 3) - middle) * [1.4, 1, 1.4] + middle
    count = len(v) // 2
    return replace(blades, v=v[:count].reshape(-1, 3), f=[blades.f[0][: count * 3]])


def feet(parts):
    low = np.vstack([p.v[p.v[:, 1] < TOP + 0.03] for p in parts] or [np.zeros((0, 3))])
    return [(x, z) for x, _, z in low[:: max(1, len(low) // 40)]]


class Glb:
    def __init__(self):
        self.data, self.json = bytearray(), {"asset": {"version": "2.0", "generator": "chess-analyzer miniatures"}, "scene": 0, "scenes": [{"nodes": []}], "nodes": [], "meshes": [], "skins": [], "accessors": [], "bufferViews": [],
                                             "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"], "materials": [{"name": "surfaces"}]}

    def accessor(self, array, kind, component, target=None, normalized=False, bounds=False):
        self.data += b"\0" * (-len(self.data) % 4)
        raw = array.tobytes()
        view = {"buffer": 0, "byteOffset": len(self.data), "byteLength": len(raw)}
        if target:
            view["target"] = target
            if target == 34962:
                view["byteStride"] = array.strides[0]
        self.data += raw
        self.json["bufferViews"].append(view)
        item = {"bufferView": len(self.json["bufferViews"]) - 1, "componentType": component, "count": len(array), "type": kind}
        if normalized:
            item["normalized"] = True
        if bounds:
            item |= {"min": array.min(0)[:3].tolist(), "max": array.max(0)[:3].tolist()}
        self.json["accessors"].append(item)
        return len(self.json["accessors"]) - 1

    def add(self, type, models, at, info):
        nodes = self.json["nodes"]
        first = len(nodes)
        index = {b: first + i for i, b in enumerate(BONES)}
        for b in BONES:
            up = PARENTS.get(b)
            node = {"name": f"{type}_{b}", "translation": [round(float(x), 5) for x in at[b] - (at[up] if up else 0)]}
            children = [index[c] for c in BONES if PARENTS.get(c) == b]
            nodes.append(node | ({"children": children} if children else {}))
        inverse = np.tile(np.eye(4, dtype=np.float32), (len(BONES), 1, 1))
        inverse[:, 3, :3] = [-at[b] for b in BONES]  # column by column
        self.json["skins"].append({"joints": list(index.values()), "skeleton": index["base"], "inverseBindMatrices": self.accessor(inverse.reshape(-1, 16), "MAT4", 5126)})
        self.json["scenes"][0]["nodes"].append(index["base"])
        for name, a in models.items():
            order = np.argsort(-a["weights"], 1)[:, :4]
            w = np.take_along_axis(a["weights"], order, 1)
            w = np.round(w / w.sum(1, keepdims=True) * 255)
            w[:, 0] += 255 - w.sum(1)
            mesh = self.mesh(name, a, {
                "JOINTS_0": self.accessor(np.where(w > 0, order, 0).astype(np.uint8), "VEC4", 5121, 34962),
                "WEIGHTS_0": self.accessor(w.astype(np.uint8), "VEC4", 5121, 34962, True),
            })
            nodes.append({"name": name, "mesh": mesh, "skin": len(self.json["skins"]) - 1, "extras": info})
            self.json["scenes"][0]["nodes"].append(len(nodes) - 1)

    def add_still(self, name, arrays):
        """Something that never moves."""
        self.json["nodes"].append({"name": name, "mesh": self.mesh(name, arrays, {})})
        self.json["scenes"][0]["nodes"].append(len(self.json["nodes"]) - 1)

    def mesh(self, name, a, more):
        normal = np.column_stack([np.round(a["normal"] * 127), np.zeros(len(a["normal"]))]).astype(np.int8)
        surface = np.column_stack([a["mat"], a["color"], np.round(a["ao"] * 255), np.round((a["bend"] * 0.5 + 0.5) * 255)]).astype(np.uint8)
        attributes = {
            "POSITION": self.accessor(a["position"].astype(np.float32), "VEC3", 5126, 34962, bounds=True),
            "NORMAL": self.accessor(normal, "VEC3", 5120, 34962, True),
            "COLOR_0": self.accessor(surface, "VEC4", 5121, 34962, True),
        } | more
        kind = (np.uint16, 5123) if len(a["position"]) < 65536 else (np.uint32, 5125)
        tris = self.accessor(a["tris"].reshape(-1, 1).astype(kind[0]), "SCALAR", kind[1], 34963)
        self.json["meshes"].append({"name": name, "primitives": [{"attributes": attributes, "indices": tris, "material": 0}]})
        return len(self.json["meshes"]) - 1

    def write(self, path):
        self.data += b"\0" * (-len(self.data) % 4)
        if not self.json["skins"]:
            del self.json["skins"]
        self.json["buffers"] = [{"byteLength": len(self.data)}]
        text = json.dumps(self.json, separators=(",", ":")).encode()
        text += b" " * (-len(text) % 4)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(self.data)) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(self.data), b"BIN\0") + self.data)


def pack(file, path):
    """Compress with gltfpack (npm install gltfpack), about 8 times smaller."""
    raw = path.with_suffix(".raw.glb")
    file.write(raw)
    subprocess.run([*os.environ.get("GLTFPACK", "npx gltfpack").split(), "-i", raw, "-o", path, "-cc", "-kv", "-kn", "-ke", "-vpf", "-vp", "14"], check=True)
    raw.unlink()


if __name__ == "__main__":
    army, types = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "PNBRQK"
    file, start = Glb(), time.time()
    for type in types:
        models, at, info = piece(army, type)
        file.add(type, models, at, info)
        print(army, type, [len(m["tris"]) for m in models.values()], info, round(time.time() - start), "s", flush=True)
    pack(file, OUT / f"armies/{army}.glb")
