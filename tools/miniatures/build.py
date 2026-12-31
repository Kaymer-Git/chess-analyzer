"""Turns figures into triangles the app can draw: smooth shading, baked shadow, wear."""

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree

from figure import BONES
from mesh import *


def shaded(mesh):
    """Corner normals that keep sharp edges sharp. Returns points, normals, source vertices, triangles."""
    data = bpy.data.meshes.new("part")
    faces = [list(map(int, f)) for a in mesh.f for f in a]
    data.from_pydata(mesh.v.tolist(), [], faces)
    data.shade_smooth()
    data.set_sharp_from_angle(angle=np.radians(mesh.sharp))
    data.calc_loop_triangles()
    loops, corners = len(data.loops), len(data.loop_triangles) * 3
    index, n, tri = np.empty(loops, np.int32), np.empty(loops * 3, np.float32), np.empty(corners, np.int32)
    data.loops.foreach_get("vertex_index", index)
    data.corner_normals.foreach_get("vector", n)
    data.loop_triangles.foreach_get("loops", tri)
    bpy.data.meshes.remove(data)
    n = n.reshape(-1, 3)
    key = np.column_stack([index, np.round(n * 24).astype(int)])
    _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return mesh.v[index[first]], n[first], index[first], back.ravel()[tri].reshape(-1, 3)


def reduce(parts, triangles):
    """Bring a figure down to a number of triangles.

    All parts go through it together, so that triangles are spent where they change the shape
    most. Small parts and faces are enlarged for it: they need more than their size suggests.
    """
    if sum(len(p.tris()) for p in parts) <= triangles:
        return parts
    v, faces, owner, scales, offset = [], [], [], [], 0
    for i, part in enumerate(parts):
        size = np.linalg.norm(part.v.max(0) - part.v.min(0)) + 1e-6
        scale = min(6.0, (0.6 / size) ** 0.55) * (1.7 if part.color == SKIN else 1)
        tris = part.tris()
        v.append(part.v * scale)
        faces.append(tris + offset)
        owner.append(np.full(len(tris), i))
        scales.append(scale)
        offset += len(part.v)
    faces, owner = np.concatenate(faces), np.concatenate(owner)
    data = bpy.data.meshes.new("figure")
    data.from_pydata(np.concatenate(v).tolist(), [], faces.tolist())
    data.attributes.new("owner", "INT", "FACE").data.foreach_set("value", owner.astype(np.int32))
    item = bpy.data.objects.new("figure", data)
    bpy.context.collection.objects.link(item)
    modifier = item.modifiers.new("fewer", "DECIMATE")
    modifier.ratio = triangles / len(faces)
    modifier.use_collapse_triangulate = True
    result = item.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    points, corners, own = np.empty(len(result.vertices) * 3, np.float32), np.empty(len(result.polygons) * 3, np.int32), np.empty(len(result.polygons), np.int32)
    result.vertices.foreach_get("co", points)
    result.polygons.foreach_get("vertices", corners)
    result.attributes["owner"].data.foreach_get("value", own)
    bpy.data.objects.remove(item)
    bpy.data.meshes.remove(data)
    points, corners, out = points.reshape(-1, 3).astype(float), corners.reshape(-1, 3), []
    for i, part in enumerate(parts):
        mine = corners[own == i]
        if not len(mine):
            continue
        used, back = np.unique(mine, return_inverse=True)
        at = points[used] / scales[i]
        near = cKDTree(part.v).query(at)[1]
        out.append(replace(part, v=at, f=[back.reshape(-1, 3)], w=None if part.w is None else part.w[near]))
    return out


def outwards(mesh):
    """Turn the faces of a closed shape around if they look inwards."""
    tris = mesh.tris()
    edges = np.sort(np.vstack([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]]), 1)
    closed = (np.unique(edges, axis=0, return_counts=True)[1] >= 2).mean() > 0.99
    a, b, c = (mesh.v[tris[:, i]] - mesh.v.mean(0) for i in range(3))
    if closed and np.einsum("ij,ij->", a, np.cross(b, c)) < 0:
        return replace(mesh, f=[f[:, ::-1] for f in mesh.f])
    return mesh


def assemble(parts):
    """One set of arrays for all parts of a figure."""
    out, offset = {k: [] for k in ("position", "normal", "tris", "weights", "mat", "color", "bend")}, 0
    for part in parts:
        if not len(part.v):
            continue
        part = outwards(part)
        v, n, source, tris = shaded(part)
        w = part.w[source] if part.w is not None else np.eye(len(BONES))[np.full(len(v), BONES.index(part.bone or "root"))]
        out["position"].append(v)
        out["normal"].append(n)
        out["tris"].append(tris + offset)
        out["weights"].append(w)
        out["mat"].append(np.full(len(v), part.mat))
        out["color"].append(np.full(len(v), part.color))
        out["bend"].append(curvature(part)[source])
        offset += len(v)
    return {k: np.concatenate(v) for k, v in out.items()}


def curvature(mesh):
    """Above 0 on edges that stick out, where paint wears off; below 0 in creases."""
    edges, _ = neighbours(mesh)
    n = normals(mesh)
    d = mesh.v[edges[:, 1]] - mesh.v[edges[:, 0]]
    length = np.linalg.norm(d, axis=1) + 1e-9
    total, count = np.zeros(len(mesh.v)), np.zeros(len(mesh.v))
    for a, sign in ((0, 1), (1, -1)):
        np.add.at(total, edges[:, a], -(n[edges[:, a]] * d * sign).sum(1) / length)
        np.add.at(count, edges[:, a], 1)
    return np.clip(total / np.maximum(count, 1) * 2.5, -1, 1)


_sphere = None


def occlusion(arrays, rays=40, reach=0.35, ground=True):
    """How much of the sky each vertex sees, from 0 to 1."""
    v, n, tris = arrays["position"], arrays["normal"], arrays["tris"]
    if ground:
        k = len(v)
        v2 = np.vstack([v, [[-2, 0, -2], [2, 0, -2], [2, 0, 2], [-2, 0, 2]]])
        tris = np.vstack([tris, [[k, k + 2, k + 1], [k, k + 3, k + 2]]])
    else:
        v2 = v
    tree = BVHTree.FromPolygons(v2.tolist(), tris.tolist())
    i = np.arange(rays) + 0.5
    phi, z = np.pi * (1 + 5**0.5) * i, 1 - i / rays
    r = np.sqrt(1 - z**2)
    local = np.column_stack([r * np.cos(phi), r * np.sin(phi), np.sqrt(z**2 * 0.9 + 0.1 * z)])
    # The same point often occurs with several normals; look from each once.
    out = np.empty(len(v))
    helper = np.where(np.abs(n[:, :1]) < 0.8, [[1.0, 0, 0]], [[0, 1.0, 0]])
    tx = np.cross(n, helper)
    tx /= np.linalg.norm(tx, axis=1, keepdims=True)
    ty = np.cross(n, tx)
    starts = v + n * 0.0025
    for k in range(len(v)):
        ways = local[:, :1] * tx[k] + local[:, 1:2] * ty[k] + local[:, 2:] * n[k]
        origin, light = Vector(starts[k]), 0.0
        for way in ways:
            hit = tree.ray_cast(origin, Vector(way), reach)
            light += 1 if hit[0] is None else min(1, hit[3] / reach) ** 1.5
        out[k] = light / rays
    return np.clip(out, 0, 1)
