"""The classic set: pieces from "A Beautiful Game" (CC BY 4.0, ASWF MaterialX project)."""

import bpy
import numpy as np

import sources
from castles import Castle
from mesh import *

NAMES = {"P": "Pawn", "N": "Knight", "B": "Bishop", "R": "Castle", "Q": "Queen", "K": "King"}
HEIGHT = {"P": 0.72, "N": 0.95, "B": 1.08, "R": 0.86, "Q": 1.2, "K": 1.36}
WIDTH = 0.68  # of the foot, in squares


def piece(type):
    path = sources.path("glTF-Sample-Assets") / "Models/ABeautifulGame/glTF/ABeautifulGame.gltf"
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    new = [o for o in bpy.data.objects if o not in before]
    found = [o for o in new if o.type == "MESH" and o.name.lower().startswith(NAMES[type].lower()) and "white" in o.name.lower()] or \
        [o for o in new if o.type == "MESH" and NAMES[type].lower() in (o.name + o.data.name).lower()]
    item = found[0]
    chosen = [item, *[c for c in item.children_recursive if c.type == "MESH"]]
    out = Castle()
    meshes = []
    for o in chosen:
        m = np.array(o.matrix_world)
        v = np.empty(len(o.data.vertices) * 3, np.float32)
        o.data.vertices.foreach_get("co", v)
        v = (v.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3])[:, [0, 2, 1]] * [1, 1, -1]
        faces = np.array([list(t.vertices) for t in (o.data.calc_loop_triangles() or o.data.loop_triangles)])
        meshes.append((v, faces))
    every = np.vstack([v for v, _ in meshes])
    low, high = every.min(0), every.max(0)
    tall = HEIGHT[type] / (high[1] - low[1])
    middle = (low + high) / 2
    foot = every[every[:, 1] < low[1] + (high[1] - low[1]) * 0.08]
    wide = min(tall * 1.15, WIDTH / (foot[:, 0].max() - foot[:, 0].min()))
    center = (foot.min(0) + foot.max(0)) / 2
    if type == "N":  # its nose points along the diagonal of the model
        TURN = rotation(0, np.pi, 0)
        meshes = [(v @ TURN.T, f) for v, f in meshes]
        center = TURN @ center
    for v, faces in meshes:
        # Points that only differ by texture seams are one point here.
        v = (v - [center[0], low[1], center[2]]) * [wide, tall, wide]
        _, first, back = np.unique(np.round(v, 5), axis=0, return_index=True, return_inverse=True)
        faces = back.ravel()[faces]
        faces = faces[(faces[:, 0] != faces[:, 1]) & (faces[:, 1] != faces[:, 2]) & (faces[:, 0] != faces[:, 2])]
        out.add(Mesh(v[first], [faces], WOOD, MAIN, sharp=50))
    for o in new:
        bpy.data.objects.remove(o)
    return out
