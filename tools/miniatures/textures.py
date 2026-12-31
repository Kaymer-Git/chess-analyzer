"""Bakes the texture files the app uses, from scanned materials (ambientCG and Poly Haven,
both CC0) and, for mail, cloth, leather and hair, from geometry worked out here.

surfaces-color.webp   colour variation of the 12 materials, side by side; grey means none
surfaces-detail.webp  their normal (red, green) and roughness (blue)
ground/*.webp         colour, and normal (red, green) with height (blue)
sky/*.hdr             light and reflections
"""

import sys
from pathlib import Path

import cv2
import numpy as np

import sources
from mesh import noise

OUT = Path(__file__).parents[2] / "src/chess_analyzer/presentation/web/static/assets"
SIZE, COLUMNS = 512, 4


def scan(name, size, kit="fps-asset-kit", folder="textures/{0}/{0}"):
    base = str(sources.path(kit) / folder.format(name)) + "_2K-JPG_"
    read = lambda kind: cv2.resize(cv2.imread(base + kind + ".jpg"), (size, size), interpolation=cv2.INTER_AREA)[..., ::-1] / 255.0
    height = read("Displacement")[..., 0]
    return read("Color"), read("NormalGL")[..., :2], read("Roughness")[..., 0], height


def grid(size=SIZE):
    t = np.arange(size) / size
    return np.meshgrid(t, t)


def tiled_noise(x, y, scale, octaves=3, seed=0, stretch=1.0):
    """Noise that repeats seamlessly, because it is taken from a torus."""
    a, b = x * 2 * np.pi, y * 2 * np.pi
    k = scale / (2 * np.pi)
    p = np.stack([np.cos(a) * k, np.sin(a) * k + np.cos(b) * k * stretch, np.sin(b) * k * stretch], -1)
    return noise(p.reshape(-1, 3), octaves, seed).reshape(x.shape)


def normal_of(height, strength):
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * strength
    dy = (np.roll(height, 1, 0) - np.roll(height, -1, 0)) * strength
    n = np.sqrt(dx**2 + dy**2 + 1)
    return np.stack([-dx / n, -dy / n], -1) * 0.5 + 0.5


def layer(tone, height, strength, rough):
    tone = np.broadcast_to(np.asarray(tone, float)[..., None] if np.ndim(tone) == 2 else tone, (SIZE, SIZE, 3))
    return tone, normal_of(height, strength), np.broadcast_to(rough, (SIZE, SIZE))


def neutral(color, contrast=1.0, saturation=0.4):
    """Keep the variation of a scan, so that it can take on any colour."""
    ratio = color / (color.mean((0, 1)) + 1e-6)
    grey = ratio.mean(-1, keepdims=True)
    return 0.5 * (1 + (grey + (ratio - grey) * saturation - 1) * contrast)


def paint():
    x, y = grid()
    blot, brush = tiled_noise(x, y, 7, 4, 1), tiled_noise(x, y, 26, 3, 2, 0.3)
    return layer(0.5 + 0.05 * blot + 0.03 * brush, 0.6 * brush + 0.4 * tiled_noise(x, y, 60, 2, 3), 0.9, 0.62 + 0.12 * blot)


def weave(threads, twill=1, fuzz=0.25, seed=0, rough=0.88):
    x, y = grid()
    u, v = x * threads + 0.05 * tiled_noise(x, y, 14, 2, seed + 7), y * threads + 0.05 * tiled_noise(x, y, 14, 2, seed + 8)
    column, row = np.floor(u).astype(int), np.floor(v).astype(int)
    over = (column + row * twill) % (2 if twill == 1 else 4) < (1 if twill == 1 else 2)
    across, along = np.abs(np.sin(np.pi * v)), np.abs(np.sin(np.pi * u))
    warp, weft = along * (0.6 + 0.4 * across), across * (0.6 + 0.4 * along)
    high = np.where(over, 0.4 + 0.6 * warp, 0.35 + 0.6 * weft)
    twist = 0.12 * np.sin((u + v) * np.pi * 5)
    grain = tiled_noise(x, y, 70, 2, seed)
    high = high + twist * high + fuzz * 0.5 * grain
    tone = 0.5 * (0.72 + 0.4 * np.clip(high, 0, 1.1) + 0.1 * tiled_noise(x, y, 9, 3, seed + 5) + 0.09 * grain)
    return layer(tone, high, 2.6, rough + 0.06 * grain)


def leather():
    x, y = grid()
    rng = np.random.default_rng(3)
    points = rng.random((900, 2))
    near = np.full((2, SIZE, SIZE), 9.0)
    for p in points:
        dx, dy = np.abs(x - p[0]), np.abs(y - p[1])
        d = np.hypot(np.minimum(dx, 1 - dx), np.minimum(dy, 1 - dy))
        near = np.sort(np.concatenate([near, d[None]]), 0)[:2]
    cell = np.clip((near[1] - near[0]) * 60, 0, 1) ** 0.6
    worn = tiled_noise(x, y, 6, 4, 9)
    high = cell * 0.8 + 0.2 * tiled_noise(x, y, 50, 2, 4)
    return layer(0.5 * (0.72 + 0.28 * cell + 0.3 * worn), high, 2.2, 0.56 + 0.14 * worn - 0.1 * cell)


def steel():
    color, _, rough, _ = scan("Metal063", SIZE)
    x, y = grid()
    rng = np.random.default_rng(5)
    marks = np.zeros((SIZE, SIZE), np.float32)
    for _ in range(420):  # fine scratches from use and polishing
        a, p, n = rng.uniform(0, np.pi), rng.random(2) * SIZE, rng.uniform(14, 120)
        q = p + np.array([np.cos(a), np.sin(a)]) * n
        for sx in (-SIZE, 0, SIZE):
            for sy in (-SIZE, 0, SIZE):
                cv2.line(marks, (int(p[0] + sx), int(p[1] + sy)), (int(q[0] + sx), int(q[1] + sy)), float(rng.uniform(0.2, 1)), 1, cv2.LINE_AA)
    dents = tiled_noise(x, y, 13, 3, 6)
    blot = tiled_noise(x, y, 8, 4, 7)
    tone = neutral(color, 0.8, 0.9) * (1 + 0.12 * blot - 0.1 * marks)[..., None]
    return tone, normal_of(dents * 1.6 - marks * 0.22, 1.2), np.clip(0.36 + 0.5 * (rough - rough.mean()) + 0.14 * blot + 0.1 * marks, 0.16, 0.8)


def brass():
    color, _, rough, _ = scan("Metal055A", SIZE)
    x, y = grid()
    hammer = tiled_noise(x, y, 17, 2, 8)
    blot = tiled_noise(x, y, 7, 4, 9)
    return neutral(color, 0.7, 0.3) * (1 + 0.14 * blot)[..., None], normal_of(hammer, 1.4), np.clip(0.33 + 0.4 * (rough - rough.mean()) + 0.13 * blot, 0.15, 0.7)


def mail(rings=16):
    """Interlinked rings, every row leaning the other way."""
    x, y = grid()
    high = np.zeros((SIZE, SIZE))
    for row in range(-1, 2 * rings + 1):
        lean = 1 if row % 2 else -1
        for shift in (-1, 0, 1):
            u = x * rings - (0.5 if row % 2 else 0)
            v = y * rings - row * 0.5
            du = u - np.round(u)
            r = np.hypot(du, v / 1.0)
            wire = np.clip(1 - ((r - 0.43) / 0.135) ** 2, 0, 1) ** 0.5
            high = np.maximum(high, np.where(wire > 0, wire * 0.75 + lean * du * 0.5 + 0.2, 0) * (np.abs(v) < 0.62))
    tone = 0.5 * (0.25 + 0.95 * np.clip(high, 0, 1) ** 0.8)
    return layer(tone, high, 5.0, 0.42 + 0.25 * (1 - np.clip(high, 0, 1)))


def wood():
    color, normal, rough, _ = scan("Wood092", SIZE)
    return neutral(color, 1.25, 0.6), 0.5 + (normal - 0.5) * 1.3, rough


def strands(scale, soft, seed, rough):
    x, y = grid()
    a = tiled_noise(x, y, scale, 3, seed, 0.09)
    b = tiled_noise(x, y, scale * 0.35, 3, seed + 1, 0.14)
    high = 0.7 * a + 0.5 * b
    return layer(0.5 * (0.95 + soft * high), high, 2.4, rough + 0.1 * a)


def rock():
    color, normal, rough, _ = scan("Rock063", SIZE)
    grey = color.mean(-1)
    x, y = grid()
    return np.repeat((0.5 * grey / cv2.GaussianBlur(np.tile(grey, (3, 3)), (0, 0), 60)[SIZE : 2 * SIZE, SIZE : 2 * SIZE])[..., None], 3, -1) * (1 + 0.1 * tiled_noise(x, y, 8, 3, 2))[..., None], normal, np.clip(rough, 0.6, 1)


def soil():
    color, normal, rough, _ = scan("Ground103", SIZE)
    return neutral(color, 1.1, 1.0), 0.5 + (normal - 0.5) * 1.5, np.clip(rough, 0.7, 1)


def surfaces():
    """In the order of the materials in mesh.py."""
    layers = [paint(), weave(40, 2, 0.3, 1), weave(56, 1, 0.18, 2, 0.8), leather(), steel(), brass(), mail(), wood(), strands(120, 0.5, 11, 0.5), strands(170, 0.28, 13, 0.5), rock(), soil()]
    rows = -(-len(layers) // COLUMNS)
    color, detail = np.zeros((rows * SIZE, COLUMNS * SIZE, 3)), np.zeros((rows * SIZE, COLUMNS * SIZE, 3))
    for i, (tone, normal, rough) in enumerate(layers):
        at = np.s_[i // COLUMNS * SIZE : (i // COLUMNS + 1) * SIZE, i % COLUMNS * SIZE : (i % COLUMNS + 1) * SIZE]
        color[at], detail[at] = tone, np.dstack([normal, rough])
    save("surfaces-color", color, 88)
    save("surfaces-detail", detail, 92)


GROUND = {"grass": "Ground037", "soil": "Ground103", "sand": "Ground054", "moss": "Rock063", "masonry": "Rock064", "slate": "Rock058", "fieldstone": "Bricks102", "plaster": "Plaster002", "oak": "Wood092"}


def ground(size=1024):
    for name, code in GROUND.items():
        color, normal, _, height = scan(code, size)
        low, high = np.percentile(height, [1, 99])
        save(f"ground/{name}-color", color, 84)
        save(f"ground/{name}-detail", np.dstack([normal, np.clip((height - low) / (high - low + 1e-6), 0, 1)]), 86)
    color, normal, _, height = scan("Grass004", size, "fps-buildings-env-kit", "environment/ground-textures/ambientcg/{0}_2K-JPG/{0}")
    save("ground/turf-color", color, 84)
    save("ground/turf-detail", np.dstack([normal, height]), 86)


def skies(width=512):
    folder = sources.path("fps-buildings-env-kit") / "environment/skyboxes/polyhaven-hdri"
    (OUT / "sky").mkdir(parents=True, exist_ok=True)
    for name, file, limit in (("day", "kloppenheim_06_puresky_2k", 14), ("night", "kloppenheim_02_puresky_2k", 8)):
        image = np.minimum(cv2.imread(str(folder / f"{file}.hdr"), -1), limit)  # the sun is a light of its own
        image = cv2.resize(image, (width, width // 2), interpolation=cv2.INTER_AREA)
        grey = image.mean(-1, keepdims=True)
        image = grey + (image - grey) * 0.45  # a blue sky would paint all shadows blue
        # Below the horizon these skies are mirrored. Real ground sends back a dim, warm light.
        down = np.clip((np.arange(len(image)) / len(image) - 0.5) * 12, 0, 1)[:, None, None]
        earth = np.array([0.10, 0.14, 0.17]) * image[: len(image) // 2].mean() / 0.6  # blue, green, red
        image = image * (1 - down) + earth * 2 * down
        cv2.imwrite(str(OUT / f"sky/{name}.hdr"), image.astype(np.float32))


def save(name, image, quality):
    path = OUT / f"{name}.webp"
    path.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(path), (np.clip(image, 0, 1) * 255 + 0.5).astype(np.uint8)[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, quality])


if __name__ == "__main__":
    for job in sys.argv[1:] or ("surfaces", "ground", "skies"):
        globals()[job]()
