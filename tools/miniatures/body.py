"""An anatomical body from the MakeHuman project (CC0), with a skeleton for posing it."""

import gzip
import json
from functools import cache
from pathlib import Path

import numpy as np

import sources
from mesh import Mesh, about, arc, compact

DATA = Path("src/mpfb/data")
FINGERS = range(2, 6)


@cache
def _files():
    root = sources.path("mpfb2") / DATA
    groups, vertices, faces, current = {}, [], [], None
    for line in (root / "3dobjs/base.obj").read_text().splitlines():
        kind, _, rest = line.partition(" ")
        if kind == "v":
            vertices.append([float(x) for x in rest.split()])
        elif kind == "g":
            current = groups.setdefault(rest.strip(), [])
        elif kind == "f":
            current.append([int(x.split("/")[0]) - 1 for x in rest.split()])
    rig = json.loads((root / "rigs/standard/rig.default.json").read_text())
    weights = json.loads((root / "rigs/standard/weights.default.json").read_text())["weights"]
    ranges = json.loads((root / "mesh_metadata/basemesh_vertex_groups.json").read_text())
    return np.array(vertices), groups, rig.get("bones", rig), weights, ranges


def _target(name):
    text = gzip.decompress((sources.path("mpfb2") / DATA / "targets/macrodetails" / f"{name}.target.gz").read_bytes()).decode()
    rows = np.array([[float(x) for x in line.split()] for line in text.splitlines() if line and line[0] != "#"], float).reshape(-1, 4)
    return rows[:, 0].astype(int), rows[:, 1:]


class Body:
    """Vertices are at rest until `pose` is called. The person's left is +x."""

    def __init__(self, targets):
        base, groups, bones, weights, ranges = _files()
        v = base.copy()
        for name, amount in targets.items():
            index, shift = _target(name)
            v[index] += shift * amount
        body = v[: 13380]
        low, high = body[:, 1].min(), body[:, 1].max()
        self.scale = 1 / (high - low)
        self.v = (v - [0, low, 0]) * self.scale
        self.groups = groups
        self.names = self._ordered(bones)
        self.parent = {n: bones[n].get("parent") or None for n in self.names}
        self.w = np.zeros((len(v), len(self.names)))
        for b, name in enumerate(self.names):
            for index, weight in weights.get(name, []):
                self.w[index, b] = weight
        total = self.w.sum(1, keepdims=True)
        self.w[total[:, 0] == 0, self.names.index("root")] = 1
        self.w /= np.maximum(self.w.sum(1, keepdims=True), 1e-9)
        self.joint = {k: self.v[a : b + 1].mean(0) for k, ((a, b), *_) in ranges.items() if k.startswith("joint-")}
        self.head_of = {n: self._place(bones[n]["head"]) for n in self.names}
        self.tail_of = {n: self._place(bones[n]["tail"]) for n in self.names}
        self.matrix = {n: np.eye(4) for n in self.names}

    @staticmethod
    def _ordered(bones):
        order, left = [], dict(bones)
        while left:
            ready = [n for n, b in left.items() if not b.get("parent") or b["parent"] in order]
            order += ready
            for n in ready:
                del left[n]
        return order

    def _place(self, spec):
        if spec["strategy"] == "CUBE":
            return self.joint[spec["cube_name"]]
        return self.v[spec["vertex_index"] if "vertex_index" in spec else spec["vertex_indices"]].reshape(-1, 3).mean(0)

    def sheet(self, group, **kw):
        """Faces of one part of the base mesh, such as body, helper-tights or helper-skirt."""
        return compact(Mesh(self.v.copy(), [np.array([f for f in self.groups[group] if len(f) == 4])], w=self.w, **kw))

    # Posing

    def pose(self, aims=(), turns=(), grips=None, curl=()):
        """`aims` point bones in a direction and `turns` rotate them (axis, angle), in world
        axes. `grips` is the direction of what each hand holds; `curl` closes the hands."""
        aims, turns, grips, curl = dict(aims), dict(turns), dict(grips or {}), dict(curl)
        for name in self.names:
            above = self.matrix[self.parent[name]] if self.parent[name] else np.eye(4)
            r = np.eye(3)
            if name in turns:
                r = about(*turns[name])
            side = name[-1]
            if name in aims:
                end = {"upperarm01": f"lowerarm01.{side}", "lowerarm01": f"wrist.{side}", "upperleg01": f"lowerleg01.{side}", "lowerleg01": f"foot.{side}"}.get(name[:-2])
                rest = (self.head_of[end] if end else self.tail_of[name]) - self.head_of[name]
                r = above[:3, :3].T @ arc(above[:3, :3] @ rest, np.asarray(aims[name], float)) @ above[:3, :3] @ r
            if name[:-2] == "lowerarm02" and side in grips:
                r = self._twist(name, side, above, grips[side])
            if side in curl and name.startswith("finger"):
                r = self._curl(name, side, curl[side])
            h = self.head_of[name]
            local = np.eye(4)
            local[:3, :3], local[:3, 3] = r, h - r @ h
            self.matrix[name] = above @ local

    def _knuckles(self, side):
        s = side.lower()
        line = self.joint[f"joint-{s}-finger-5-1"] - self.joint[f"joint-{s}-finger-2-1"]
        return line / np.linalg.norm(line)

    def _twist(self, name, side, above, grip):
        """Turn the forearm so that the knuckles line up with what is held."""
        m = above[:3, :3]
        axis = m @ (self.head_of[f"wrist.{side}"] - self.head_of[name])
        axis /= np.linalg.norm(axis)
        flat = lambda x: x - axis * (x @ axis)
        a, b = flat(m @ self._knuckles(side)), flat(-np.asarray(grip, float))
        angle = np.arctan2(axis @ np.cross(a, b), a @ b)
        return m.T @ about(axis, angle) @ m

    def _curl(self, name, side, amount):
        finger, joint = int(name[6]), int(name[8])
        sign = 1 if side == "L" else -1
        if finger == 1:
            return about([0, 1, 0.3], -sign * amount * (0.5, 0.5, 0.7)[joint - 1])
        palm = np.cross(self._knuckles(side), self.tail_of[name] - self.head_of[name])
        axis = self._knuckles(side) * sign
        return about(axis, amount * (1.15, 1.45, 0.9)[joint - 1]) if palm @ palm else np.eye(3)

    def apply(self, v, w):
        m = np.stack([self.matrix[n] for n in self.names])
        blended = np.einsum("nb,bij->nij", w, m)
        return np.einsum("nij,nj->ni", blended[:, :3, :3], v) + blended[:, :3, 3]

    def at(self, name, end="head"):
        point = (self.head_of if end == "head" else self.tail_of)[name]
        return (self.matrix[name] @ [*point, 1])[:3]

    def grip(self, side):
        """The middle of the closed hand."""
        points = [self.at(f"finger{i}-{j}.{side}") for i in FINGERS for j in (1, 2, 3)]
        return np.mean(points, 0)


MALE = {
    "caucasian-male-young": 1.0,
    "universal-male-young-maxmuscle-averageweight": 0.6,
    "universal-male-young-averagemuscle-averageweight": 0.4,
}
FEMALE = {"caucasian-female-young": 1.0, "universal-female-young-averagemuscle-averageweight": 1.0}
