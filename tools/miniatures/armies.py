"""Which soldier wears what. Each function returns a Figure in its pose."""

import numpy as np

import equipment as eq
from figure import *
from horse import ride

STAND = {"upperleg01.L": (0.1, -1, 0.1), "upperleg01.R": (-0.12, -1, -0.04), "lowerleg01.L": (0.03, -1, -0.02), "lowerleg01.R": (-0.05, -1, -0.12)}
CALM = {"upperleg01.L": (0.045, -1, 0.03), "upperleg01.R": (-0.05, -1, 0.0), "lowerleg01.L": (0.02, -1, -0.05), "lowerleg01.R": (-0.02, -1, -0.06)}
ASTRIDE = {"upperleg01.L": (0.62, -0.62, 0.62), "upperleg01.R": (-0.62, -0.62, 0.62), "lowerleg01.L": (0.06, -1, -0.12), "lowerleg01.R": (-0.06, -1, -0.12), "foot.L": (0.2, -0.35, 1), "foot.R": (-0.2, -0.35, 1)}
UP = (0, 1, 0)


def person(right=((-0.42, -0.85, 0.3), (-0.12, 0.02, 1)), left=((0.42, -0.87, 0.16), (-0.1, -0.05, 1)), hold=UP, hold_left=(0, 1, 0), legs=STAND, turn=0.12, body=MALE, seed=1, curl=(1, 1), nod=0.04):
    aims = {**legs, "upperarm01.R": right[0], "lowerarm01.R": right[1], "upperarm01.L": left[0], "lowerarm01.L": left[1]}
    turns = {"neck02": ((0, 1, 0), turn), "head": ((1, 0, 0), nod), "spine03": ((0, 1, 0), -turn * 0.5)}
    return Figure(body, seed, aims=aims, turns=turns, grips={"R": hold, "L": hold_left}, curl={"R": curl[0], "L": curl[1]})


RIDER = dict(legs=ASTRIDE, right=((-0.5, -0.62, 0.45), (0.05, 0.25, 1)), left=((0.35, -0.85, 0.35), (-0.25, 0.05, 1)))
REGAL = dict(legs=CALM, right=((-0.4, -0.85, 0.25), (-0.05, 0.12, 1)), left=((0.42, -0.88, 0.1), (-0.55, 0.02, 0.85)))


# Medieval Europe

def medieval_P():
    f = person(seed=3)
    f.trousers(color=HIDE)
    f.boots()
    f.tunic(0.33, 1.95, MAIL, IRON, 0.008, 0.02, 0.008, 7)
    f.tunic(0.28, 0.12, WOOL, MAIN, 0.014, 0.035, 0.014, 8, neck=0.85, trim=ACCENT, split=0.06)
    f.belt()
    f.skin()
    eq.coif(f)
    f.helmet(eq.kettle())
    f.limb(1.15, 1.9, color=IRON, trim=None)
    f.hold(eq.spear())
    f.shield(eq.heater())
    f.scabbard(0.36)
    return f


def medieval_N():
    f = person(**RIDER, seed=4, hold=(-0.1, 1, -0.2))
    f.trousers(MAIL, IRON, 0.007)
    f.limb(0.08, 0.27, leg=True, trim=None, ridge=0.006)
    f.boots(0.09, STEEL, IRON, cuff=False)
    f.tunic(0.42, 1.95, MAIL, IRON, 0.008, 0.02, 0.006)
    f.tunic(0.36, 0.1, WOOL, MAIN, 0.014, 0.05, 0.014, 8, trim=ACCENT, split=0.02)
    f.belt()
    f.skin(lambda v: along_arm(v) - 1.9)
    eq.coif(f)
    f.helmet(eq.great_helm())
    f.limb(1.1, 1.9)
    f.pauldrons(0.056, 2)
    f.hold(eq.sword(0.62))
    f.shield(eq.heater(0.25, 0.31), face=(0.8, 0.1, 0.8))
    h = ride(f)
    h.cloth(0.62)
    h.saddle(high=1.4)
    h.face_plate()
    h.bridle()
    return f


def medieval_B():
    f = person(**{**REGAL, "legs": CALM}, seed=5)
    f.boots(0.06)
    f.tunic(0.03, 0.4, LINEN, WHITE, 0.01, 0.03, 0.016, 13)
    f.sleeves(0.2, 1.95, 0.05, LINEN, WHITE)
    chasuble(f)
    f.skin()
    f.hair(beard=0.03)
    f.helmet(eq.mitre())
    f.hold(eq.crozier(), slide=0.05)
    return f


def chasuble(f):
    """The outer vestment: a wide cloth over the shoulders, with a cross on front and back."""
    rows, columns = 34, 90
    s, a = np.linspace(0, 1, rows)[:, None], np.linspace(0, 2 * np.pi, columns, endpoint=False)[None]
    side = np.abs(np.sin(a))
    over = step(s, 0, 0.25)
    rx, rz = 0.05 + 0.115 * over + 0.02 * s, 0.05 + 0.05 * over + 0.03 * s
    y = 0.872 - 0.06 * over * side**1.4 - 0.02 * over - np.maximum(0, s - 0.12) * (0.5 - 0.27 * side**2)
    wave = np.sin(a * 11 + noise(np.stack(np.broadcast_arrays(np.sin(a) * 2, s * 2, np.cos(a) * 2), -1), 2, 8) * 3)
    r = wave * 0.009 * step(s, 0.3, 1)
    v = np.stack(np.broadcast_arrays(np.sin(a) * (rx + r), y, 0.012 + np.cos(a) * (rz + r)), -1).reshape(-1, 3)
    sheet = Mesh(v, [grid_faces(rows, columns, wrap_columns=True)[:, ::-1]], WOOL, MAIN)
    f._push_out(sheet, 0.03)
    k = np.tile(np.arange(columns), rows - 1)
    row = np.repeat(np.arange(rows - 1), columns)
    f._fit(replace(sheet, v=sheet.v.copy()), 0.004)
    near = np.minimum(k % (columns // 2), columns // 2 - k % (columns // 2)) < 3
    arms = (row > 10) & (row < 14) & (np.minimum(k % (columns // 2), columns // 2 - k % (columns // 2)) < 9)
    hem = row >= rows - 3
    trim = compact(replace(sheet, v=sheet.v + normals(sheet) * 0.002, f=[sheet.f[0][near | arms | hem]], mat=GOLD, color=GILT))
    f._fit(trim)


def medieval_Q():
    f = person(**{**REGAL, "right": ((-0.4, -0.85, 0.3), (0.0, 0.35, 1)), "hold": (-0.25, 1, 0.1)}, body=FEMALE, seed=6)
    f.tunic(0.0, 1.5, WOOL, MAIN, 0.006, 0.05, 0.02, 12, neck=0.835, trim=GILT)
    f.sleeves(0.6, 1.85, 0.1, WOOL, SHADE, trim=GILT)
    f.belt(0.61, 0.018, GILT, None, tail=0.3, mat=GOLD)
    f.skin(lambda v: np.maximum(v[:, 1] - 0.79, along_arm(v) - 1.85))
    f.hair(0.3)
    f.cape(0.84, ACCENT, folds=0.02, wrap=1.5)
    f.helmet(eq.crown(8))
    f.hold(eq.scepter())
    return f


def medieval_K():
    f = person(**{**REGAL, "right": ((-0.45, -0.85, 0.25), (-0.1, 0.1, 1))}, seed=7)
    f.trousers(MAIL, IRON, 0.007)
    f.boots(0.12, STEEL, IRON)
    f.tunic(0.2, 1.95, MAIL, IRON, 0.008, 0.03, 0.01)
    f.tunic(0.13, 0.12, WOOL, MAIN, 0.014, 0.045, 0.018, 9, trim=GILT, open_front=0.05)
    f.belt(color=ACCENT)
    f.pauldrons(0.058, 2)
    f.limb(1.1, 1.9)
    f.skin()
    f.hair(0.13, beard=0.05)
    f.cape(0.8, ACCENT, collar=(HAIR, WHITE))
    f.helmet(eq.crown(8, 0.05, arches=True, cap=ACCENT))
    f.hold(eq.sword(0.66, 0.036, 0.15))
    return f


# Ancient Rome

def segments(f, trim=(GOLD, GILT)):
    """Armour of overlapping steel hoops."""
    for i in range(6):
        y = 0.612 + i * 0.024
        f.band(y, y + 0.031, 0.015 + 0.0012 * (6 - i), 0.004, IRON, STEEL, smooth=8)
        for s in (-1, 1):
            p = f.girth(y + 0.018, s * 0.13, 0.024)
            f.attach(ball(0.0042, 8, mat=GOLD, color=GILT).moved(p), "spine03")
    f.cuirass(0.745, 0.842, 0.017, 8, trim=trim, hole=0.32, ridge=0)
    for side, s in (("L", 1), ("R", -1)):
        for i in range(4):
            a = np.linspace(-1.15, 1.15, 26)
            shoulder = np.array([s * (0.062 + i * 0.019), 0.848 - i * i * 0.0042, 0.012])
            v = np.concatenate([np.column_stack([np.full(26, shoulder[0] + dx * s), shoulder[1] - (1 - np.cos(a)) * 0.062 - dx * (0.25 + i * 0.35), shoulder[2] + np.sin(a) * 0.066]) for dx in (-0.012, 0, 0.012)])
            f.attach(thicken(Mesh(v, [grid_faces(3, 26)[:, ::-1] if s > 0 else grid_faces(3, 26)], STEEL, IRON), 0.004), "spine01")


def rome_P():
    f = person(seed=11, left=((0.45, -0.85, 0.25), (-0.15, -0.05, 1)))
    f.bare_legs(0.05, 0.36)
    f.boots(0.085, LEATHER, HIDE, 0.004)
    f.limb(0.09, 0.27, leg=True, trim=None, half=True)
    f.tunic(0.32, 0.62, WOOL, MAIN, 0.007, 0.03, 0.013, 9)
    segments(f)
    f.belt(0.598, 0.024)
    f.strips(0.585, 0.15, 5, 0.017, span=0.28, offset=0.04, flare=0.03)
    f.skin(lambda v: np.maximum(v[:, 1] - 0.845, along_arm(v) - 0.4))
    f.band(0.842, 0.872, 0.014, 0.008, ACCENT, WOOL, bone="spine01")
    f.helmet(eq.galea())
    f.hold(eq.spear(head="pilum"))
    f.shield(eq.scutum(), out=0.05, face=(0.45, 0, 1))
    f.scabbard(0.32, side=-1, width=0.042)
    return f


def rome_N():
    f = person(**RIDER, seed=12, hold=(-0.12, 1, -0.1))
    f.trousers(WOOL, SHADE, low=0.2)
    f.bare_legs(0.04, 0.2)
    f.boots(0.1)
    f.tunic(0.42, 0.5, WOOL, MAIN, 0.007, 0.04, 0.012)
    f.tunic(0.47, 0.2, MAIL, IRON, 0.012, 0.03, 0.005, neck=0.845)
    f.belt()
    f.skin(lambda v: np.maximum(v[:, 1] - 0.845, along_arm(v) - 0.35))
    f.cape(0.62, ACCENT, wrap=1.4)
    f.helmet(eq.galea("side", (GOLD, GILT), 0.06))
    f.hold(eq.spear(1.4, 0.5))
    f.shield(eq.round_shield(0.145, 0.025, spokes=6), face=(0.9, 0.1, 0.7))
    h = ride(f, mane=DARK)
    h.cloth(1.1, 0.85, np.pi / 2 + 0.25, folds=0.012, height=1.78)
    h.cloth(1.1, 0.85, -np.pi / 2 - 0.25, folds=0.012, height=1.78)
    h.saddle(high=0.7)
    h.bridle()
    h.straps()
    return f


def toga(f, color=WHITE, stripe=ACCENT, end=0.06):
    """A long cloth thrown over the left shoulder."""
    rows, columns = 60, 26
    s, u = np.linspace(0, 1, rows)[:, None], np.linspace(-0.5, 0.5, columns)[None]
    a = -0.2 + s * 2 * np.pi * 0.98
    y0 = 0.835 - 0.2 * np.sin(s * np.pi) ** 1.2 * 1.05 - 0.03 * s
    drop = (0.1 + 0.42 * np.sin(np.clip(s * 1.05, 0, 1) * np.pi) ** 0.8)
    y = y0 - (u + 0.5) * drop
    wave = np.sin(u * 34 + noise(np.stack(np.broadcast_arrays(s * 5, u * 3, s * 0), -1), 2, 4) * 5)
    rx = 0.15 + 0.05 * (u + 0.5) * np.sin(s * np.pi)
    rz = 0.115 + 0.045 * (u + 0.5) * np.sin(s * np.pi)
    a = a + 0.9
    r = 0.009 * wave
    v = np.stack(np.broadcast_arrays(np.sin(a) * (rx + r), y, 0.012 + np.cos(a) * (rz + r)), -1).reshape(-1, 3)
    sheet = Mesh(v, [grid_faces(rows, columns)], WOOL, color)
    f._push_out(sheet, 0.03)
    f._fit(sheet, 0.005)
    k = np.tile(np.arange(columns - 1), rows - 1)
    hem = compact(replace(sheet, w=None, v=sheet.v + normals(sheet) * 0.002, f=[sheet.f[0][k > columns - 5]], color=stripe))
    f._fit(hem)


def rome_B():
    f = person(**{**REGAL, "right": ((-0.45, -0.75, 0.35), (-0.1, 0.45, 1))}, seed=13)
    f.boots(0.06)
    f.tunic(0.06, 0.9, LINEN, WHITE, 0.008, 0.03, 0.016, 12)
    toga(f)
    f.skin(lambda v: np.maximum(v[:, 1] - 0.845, along_arm(v) - 0.8))
    f.hair(color=WHITE)
    f.cape(0.35, WHITE, folds=0.012, wrap=1.4, clasp=False)
    f.helmet([hood(WHITE), eq.laurel(0.03)])
    f.hold(eq.lituus())
    return f


def hood(color, mat=WOOL, deep=0.0, point=0.0):
    """Cloth over the head, open at the face."""
    n, m = 22, 44
    t, a = np.linspace(0, 1, n)[:, None], np.linspace(-1, 1, m)[None]
    span = 2.25 - 0.15 * t
    k = np.sin(np.minimum(1, t / 0.5) * np.pi / 2)
    r = 0.066 * k + 0.028 * eq.step_(t, 0.55, 1)
    y = 0.068 * np.cos(np.minimum(1, t / 0.5) * np.pi / 2) - 0.125 * eq.step_(t, 0.5, 1) + 0.002
    b = a * span + np.pi
    forward = deep * np.maximum(0, np.cos(b)) * k
    wave = 0.0035 * np.sin(b * 9) * t
    v = np.stack(np.broadcast_arrays(np.sin(b) * (r + wave), y + point * (1 - t) ** 3, np.cos(b) * (r + wave) * 1.14 + forward - point * 0.7 * (1 - t) ** 3), -1).reshape(-1, 3)
    return thicken(Mesh(v, [grid_faces(n, m)[:, ::-1]], mat, color), 0.004)


def rome_Q():
    f = person(**{**REGAL, "right": ((-0.4, -0.85, 0.3), (0.0, 0.35, 1)), "hold": (-0.2, 1, 0.1)}, body=FEMALE, seed=14)
    f.tunic(0.0, 0.75, LINEN, MAIN, 0.006, 0.045, 0.02, 15, neck=0.84, trim=GILT)
    f.belt(0.66, 0.014, GILT, None, tail=0, mat=GOLD)
    toga(f, ACCENT, GILT)
    f.skin(lambda v: np.maximum(v[:, 1] - 0.79, along_arm(v) - 0.6))
    f.hair(0.0, volume=0.011)
    f.helmet([eq.bun(False), *eq.laurel(0.03), leafy()])
    f.hold(eq.scepter("ball"))
    return f


def leafy():
    a = np.linspace(-1.2, 1.2, 30)
    return tube(np.column_stack([np.sin(a) * 0.056, 0.045 + 0.022 * np.cos(a) ** 2, np.cos(a) * 0.066]), 0.0058 * (0.4 + np.cos(a)), 7, flat=0.5, mat=GOLD, color=GILT)


def rome_K():
    f = person(**{**REGAL, "right": ((-0.5, -0.8, 0.3), (-0.15, 0.2, 1))}, seed=15)
    f.bare_legs(0.05, 0.36)
    f.boots(0.14, LEATHER, ACCENT)
    f.tunic(0.3, 0.62, WOOL, MAIN, 0.007, 0.03, 0.013, 9, trim=GILT)
    f.cuirass(0.6, 0.845, 0.015, 1, GOLD, GILT, (GOLD, GILT), muscles=True)
    f.strips(0.605, 0.13, 20, 0.021, HIDE, offset=0.024, flare=0.03)
    f.strips(0.605, 0.07, 20, 0.024, ACCENT, offset=0.029, flare=0.018)
    f.band(0.6, 0.622, 0.022, 0.005, ACCENT, WOOL)
    f.skin(lambda v: np.maximum(v[:, 1] - 0.845, along_arm(v) - 0.4))
    f.hair()
    f.cape(0.78, ACCENT, folds=0.024, collar=(GOLD, GILT))
    f.helmet(eq.laurel())
    f.limb(1.3, 1.85, mat=LEATHER, color=HIDE)
    f.hold(eq.gladius())
    return f


# Feudal Japan

def lacquer(f, rows=9, color=MAIN, lace=ACCENT, skirt=True, sleeves=True):
    """Armour of laced lacquered plates."""
    f.lamellar(0.615, 0.79, rows - 1, 34, 0.016, LEATHER, color, lace, thick=0.003)
    f.cuirass(0.78, 0.838, 0.017, 6, LEATHER, LINE, (GOLD, GILT), ridge=0)
    f.band(0.6, 0.622, 0.02, 0.008, ACCENT, WOOL)
    if skirt:
        for i, a in enumerate(np.linspace(-np.pi, np.pi, 7, endpoint=False) + 0.45):
            panel(f, a, 0.6, 0.17, 0.088, color, lace)
    if sleeves:
        for s in (-1, 1):
            side = "L" if s > 0 else "R"
            for i in range(6):
                y = 0.05 - i * 0.026
                p = plate([[-0.058, -0.016], [0.058, -0.016], [0.058, 0.012], [-0.058, 0.012]], 0.004, 0.3, lambda x, _: -x * x * 5, mat=LEATHER, color=color)
                where = frame(SHOULDER * [s, 1, 1] + [s * 0.05, 0.0, 0], (-s * 0.32, 1, 0), (s, 0.1, 0.12))
                f.attach(p.moved([0, y, 0.004 * i]).by(where), f"upperarm01.{side}")
                f.attach(tube([[x, y - 0.016, 0.006 + 0.004 * i - x * x * 5] for x in np.linspace(-0.056, 0.056, 10)], 0.0026, 5, mat=WOOL, color=lace).by(where), f"upperarm01.{side}")


def panel(f, a, top, length, width, color, lace, rows=5):
    """One hanging flap of an armoured skirt."""
    start = f.girth(top, a, 0.03)
    h = length / rows
    for i in range(rows):
        k = 1 + 0.07 * i
        y = -(i + 0.5) * h
        p = plate([[-width / 2 * k, -h * 0.62], [width / 2 * k, -h * 0.62], [width / 2 * k, h * 0.5], [-width / 2 * k, h * 0.5]], 0.0045, 0.3, lambda x, _: -x * x * 3, mat=LEATHER, color=color)
        for m in (p, tube([[x, -h * 0.6, 0.004 - x * x * 3] for x in np.linspace(-width / 2 * k, width / 2 * k, 8)], 0.0026, 5, mat=WOOL, color=lace)):
            m = m.moved([0, y, 0.0035 * i]).moved(start, (-0.2, a, 0))
            w = np.zeros((len(m.v), len(BONES)))
            w[:, BONES.index("root")], w[:, BONES.index("cloth")] = 0.65, 0.35
            f.parts.append(replace(m.by(f.body.matrix["spine05"]), w=over_legs(m.v, w)))


def japan_P():
    f = person(seed=21)
    f.trousers(WOOL, SHADE, 0.012, folds=0.01)
    f.boots(0.2, LINEN, LINE, 0.005)
    f.tunic(0.45, 1.7, WOOL, SHADE, 0.008, 0.025, 0.01)
    lacquer(f, 8, MAIN, ACCENT, sleeves=False)
    f.skin()
    f.hair(brow=True)
    f.limb(1.15, 1.85, mat=LEATHER, color=LINE)
    f.helmet(eq.jingasa())
    f.hold(eq.spear(1.5, 0.62, "yari", ACCENT, DARK))
    f.scabbard(0.42, DARK, width=0.024, curve=0.09)
    return f


def japan_N():
    f = person(**RIDER, seed=22, hold=(-0.15, 1, -0.15))
    f.trousers(WOOL, SHADE, 0.012, folds=0.01)
    f.boots(0.12, LEATHER, DARK)
    f.limb(0.1, 0.26, leg=True, color=LINE)
    f.tunic(0.45, 1.8, WOOL, SHADE, 0.009, 0.03, 0.01)
    lacquer(f)
    f.limb(1.1, 1.9, color=LINE)
    f.skin()
    f.helmet(eq.kabuto())
    f.hold(eq.katana())
    h = ride(f, color=DARK, mane=DARK)
    h.cloth(1.05, 0.8, np.pi / 2 + 0.2, MAIN, ACCENT, 0.012, height=1.78)
    h.cloth(1.05, 0.8, -np.pi / 2 - 0.2, MAIN, ACCENT, 0.012, height=1.78)
    h.saddle(ACCENT, 1.1)
    h.bridle(ACCENT)
    h.straps(ACCENT)
    return f


def japan_B():
    f = person(**REGAL, seed=23)
    f.boots(0.06, LINEN, WHITE)
    f.tunic(0.05, 0.5, LINEN, WHITE, 0.008, 0.03, 0.016, 11)
    f.tunic(0.1, 0.3, WOOL, MAIN, 0.015, 0.05, 0.018, 9, open_front=0.03, trim=SHADE)
    f.sleeves(0.15, 1.8, 0.16, WOOL, MAIN, trim=SHADE)
    kesa(f)
    f.belt(0.6, 0.03, SHADE, None, mat=WOOL)
    f.skin()
    beads(f)
    f.helmet(eq.jingasa(0.13, 0.1, LINEN, HIDE, False, 0.022))
    f.hold(eq.ring_staff())
    return f


def kesa(f, color=ACCENT):
    """A monk's sash from the left shoulder to the right hip."""
    a = np.linspace(-np.pi, np.pi, 60, endpoint=False)
    rows = []
    for k in np.linspace(-0.5, 0.5, 7):
        y = 0.73 + 0.105 * np.sin(a) + k * 0.075
        rows.append(f.girth(np.clip(y, 0.6, 0.84), a, 0.042 + 0.0035 * np.sin(k * 22)))
    f._fit(Mesh(np.concatenate(rows), [grid_faces(7, 60, wrap_columns=True)], WOOL, color), 0.005)


def beads(f, color=TIMBER, y=0.72, n=26, size=0.0075):
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    for k in a:
        p = f.girth(np.clip(0.79 - 0.07 * (1 + np.cos(k)) * (np.cos(k) > -0.3), 0.66, 0.845), np.sin(k) * 0.62, 0.043)
        if np.cos(k) > -0.55:
            f.attach(ball(size, 9, mat=WOOD, color=color).moved(p), "spine01")


def kimono(f, layers=3):
    f.tunic(0.0, 0.3, LINEN, WHITE, 0.006, 0.035, 0.016, 10)
    f.tunic(0.0, 0.3, WOOL, SHADE, 0.013, 0.06, 0.02, 9, open_front=0.05)
    f.tunic(0.0, 0.3, WOOL, MAIN, 0.02, 0.09, 0.022, 8, open_front=0.12, trim=ACCENT)
    f.sleeves(0.1, 1.85, 0.2, WOOL, MAIN, trim=ACCENT)
    for i, c in enumerate((WHITE, ACCENT, SHADE)):  # crossed collars
        for s in (-1, 1):
            t = np.linspace(0, 1, 16)
            p = f.girth(0.862 - t * 0.2 - 0.006 * i, s * (0.75 - 0.95 * t), 0.022 + 0.005 * i + (0.004 if s > 0 else 0))
            f.attach(tube(p, 0.0085, 6, flat=0.45, mat=WOOL, color=c), "spine02")


def japan_Q():
    f = person(**{**REGAL, "right": ((-0.4, -0.85, 0.35), (0.25, 0.4, 1)), "hold": (0.1, 1, 0.25)}, body=FEMALE, seed=24)
    kimono(f)
    f.band(0.615, 0.7, 0.032, 0.007, ACCENT, WOOL)
    f.band(0.65, 0.664, 0.04, 0.004, GILT, WOOL)
    f.skin(lambda v: np.maximum(v[:, 1] - 0.84, along_arm(v) - 1.9))
    f.hair(0.0, DARK, 0.012)
    f.locks(0.42, DARK, 0.62, 22)
    f.helmet(eq.bun(color=DARK))
    f.hold(eq.fan())
    return f


def japan_K():
    f = person(**{**REGAL, "legs": STAND, "right": ((-0.5, -0.8, 0.3), (-0.1, 0.1, 1))}, seed=25)
    f.trousers(WOOL, SHADE, 0.016, folds=0.012)
    f.boots(0.13, LEATHER, DARK)
    f.limb(0.1, 0.27, leg=True, color=LINE)
    f.tunic(0.42, 1.8, WOOL, SHADE, 0.009, 0.03, 0.01)
    lacquer(f, 10)
    f.limb(1.1, 1.9, color=LINE)
    f.skin()
    f.cape(0.74, ACCENT, folds=0.02, wrap=1.45, collar=(GOLD, GILT))
    f.helmet(eq.kabuto(1.45, True, True))
    f.hold(eq.katana())
    f.scabbard(0.5, DARK, width=0.026, curve=0.09)
    return f


# Imperial China

def plates(f, low=0.42, color=IRON, mat=STEEL, lace=ACCENT):
    f.lamellar(0.6, 0.8, 8, 30, 0.018, mat, color, None, round_=True, thick=0.003)
    f.lamellar(low, 0.6, 7, 34, 0.026, mat, color, None, round_=True, flare=0.05, thick=0.003)
    f.cuirass(0.775, 0.84, 0.02, 6, LEATHER, HIDE, (GOLD, GILT), ridge=0)
    f.belt(0.602, 0.03, lace, offset=0.034, mat=WOOL)
    for s in (-1, 1):  # round mirrors on the chest
        p = f.girth(0.745, s * 0.42, 0.028)
        f.attach(lathe([[0, 0.007], [0.022, 0.005], [0.028, 0.006], [0.03, 0]], 26, mat=GOLD, color=GILT).moved(p, (np.pi / 2 - 0.1, s * 0.42, 0)), "spine02")


def china_P():
    f = person(seed=31)
    f.trousers(WOOL, SHADE, 0.01, folds=0.009)
    f.boots(0.16, LEATHER, DARK)
    f.tunic(0.28, 1.75, WOOL, MAIN, 0.009, 0.04, 0.014, 9, trim=ACCENT)
    plates(f)
    f.pauldrons(0.058, 3)
    f.limb(1.2, 1.85, mat=LEATHER, color=HIDE)
    f.skin()
    f.band(0.838, 0.872, 0.016, 0.009, ACCENT, WOOL, bone="spine01")
    f.helmet(eq.lamellar_helm())
    f.hold(eq.spear(1.45, 0.62, "ge", ACCENT))
    f.shield(eq.round_shield(0.14, 0.035, spokes=5, color=MAIN))
    return f


def china_N():
    f = person(**RIDER, seed=32, hold=(-0.1, 1, -0.12))
    f.trousers(WOOL, SHADE, 0.01, folds=0.009)
    f.boots(0.18, LEATHER, DARK)
    f.tunic(0.42, 1.75, WOOL, MAIN, 0.009, 0.04, 0.012)
    plates(f, 0.47)
    f.pauldrons(0.058, 3)
    f.limb(1.2, 1.85)
    f.skin()
    f.cape(0.6, ACCENT, wrap=1.4)
    f.helmet(eq.lamellar_helm(MAIN, True))
    f.hold(eq.spear(1.4, 0.5, "leaf", ACCENT))
    h = ride(f, color=WHITE, mane=LOCKS)
    h.cloth(0.95, 0.85, np.pi / 2 + 0.2, MAIN, ACCENT, 0.012, height=1.78)
    h.cloth(0.95, 0.85, -np.pi / 2 - 0.2, MAIN, ACCENT, 0.012, height=1.78)
    h.saddle(ACCENT, 1.0)
    h.bridle(ACCENT)
    h.straps(ACCENT)
    h.face_plate(GOLD, GILT)
    h.feather(ACCENT)
    return f


def china_B():
    f = person(**REGAL, seed=33)
    f.boots(0.06, LINEN, DARK)
    f.tunic(0.02, 0.4, LINEN, WHITE, 0.008, 0.03, 0.016, 12)
    f.tunic(0.05, 0.3, WOOL, MAIN, 0.016, 0.055, 0.02, 9, open_front=0.02, trim=SHADE)
    f.sleeves(0.1, 1.85, 0.17, WOOL, MAIN, trim=SHADE)
    f.belt(0.61, 0.03, ACCENT, GILT, 0.03, 0.28, mat=WOOL)
    crossed(f, SHADE)
    f.skin()
    f.hair(0.0, WHITE, beard=0.12)
    f.helmet(eq.scholar_cap())
    f.hold(eq.knob_staff(ACCENT))
    return f


def crossed(f, color):
    for s in (-1, 1):
        t = np.linspace(0, 1, 18)
        p = f.girth(0.862 - t * 0.21, s * (0.7 - 0.9 * t), 0.026 + (0.005 if s > 0 else 0))
        f.attach(tube(p, 0.0125, 6, flat=0.4, mat=WOOL, color=color), "spine02")


def china_Q():
    f = person(**{**REGAL, "right": ((-0.4, -0.85, 0.35), (0.2, 0.4, 1)), "hold": (0.05, 1, 0.2)}, body=FEMALE, seed=34)
    f.tunic(0.0, 0.3, LINEN, WHITE, 0.006, 0.04, 0.02, 15)
    f.tunic(0.0, 0.3, WOOL, MAIN, 0.015, 0.075, 0.022, 10, open_front=0.1, trim=GILT)
    f.sleeves(0.1, 1.85, 0.2, WOOL, MAIN, trim=GILT)
    f.band(0.605, 0.66, 0.026, 0.006, ACCENT, WOOL)
    crossed(f, SHADE)
    f.collar(0.8, 0.86, 3, (GILT, ACCENT, GILT))
    f.skin(lambda v: np.maximum(v[:, 1] - 0.84, along_arm(v) - 1.9))
    f.hair(0.0, DARK, 0.012)
    f.locks(0.3, DARK, 0.55, 18)
    f.helmet([*eq.bun(False, DARK), *eq.phoenix_crown()])
    f.hold(eq.fan(WHITE))
    return f


def china_K():
    f = person(**{**REGAL, "right": ((-0.45, -0.82, 0.3), (-0.1, 0.12, 1))}, seed=35)
    f.boots(0.06, LEATHER, DARK)
    f.tunic(0.02, 0.3, LINEN, ACCENT, 0.008, 0.04, 0.016, 12)
    f.tunic(0.06, 0.3, WOOL, MAIN, 0.018, 0.06, 0.02, 9, open_front=0.03, trim=GILT)
    f.sleeves(0.1, 1.85, 0.18, WOOL, MAIN, trim=GILT)
    f.belt(0.61, 0.036, LINE, GILT, 0.034, 0.0)
    f.strips(0.6, 0.42, 1, 0.075, ACCENT, WOOL, 0.05, 0.07, None, span=0.001, sway=0.4)
    f.collar(0.8, 0.862, 3, (GILT, ACCENT, GILT))
    f.skin()
    f.hair(0.0, DARK, beard=0.08)
    f.cape(0.78, ACCENT, folds=0.016, wrap=1.3, collar=(GOLD, GILT))
    f.helmet(eq.beaded_crown())
    f.hold(eq.sword(0.58, 0.03, 0.075, straight=False))
    return f


# Ancient Egypt

def kilt(f, hem=0.33, color=WHITE, mat=LINEN, trim=None, folds=0.006, apron=ACCENT):
    f.skirt(hem, mat, color, 0.008, 0.03, folds, 26, trim=trim, thick=0.004, top=0.6)
    f.belt(0.592, 0.03, ACCENT, GILT, 0.018, 0.0)
    if apron is not None:
        f.strips(0.59, 0.21, 1, 0.075, apron, LINEN, 0.034, 0.045, None, span=0.001, sway=0.4)
        f.strips(0.59, 0.2, 1, 0.018, GILT, GOLD, 0.041, 0.047, None, span=0.001, sway=0.4)


BARE = lambda v: np.maximum(v[:, 1] - 0.57, along_arm(v) + 0.2)


def egypt_P():
    f = person(seed=41)
    f.bare_legs(0.0, 0.42)
    kilt(f)
    f.skin(BARE)
    f.collar(0.8, 0.862, 3, (GILT, ACCENT, MAIN))
    f.limb(0.45, 0.6, mat=GOLD, color=GILT, trim=None)
    f.limb(1.6, 1.88, mat=GOLD, color=GILT, trim=None)
    f.helmet(eq.nemes(WHITE, MAIN, cobra=False))
    f.hold(eq.spear(1.4, 0.6))
    f.shield(eq.hide_shield())
    f.boots(0.016, LEATHER, HIDE, 0.003, cuff=False)
    return f


def egypt_N():
    f = person(**RIDER, seed=42, hold=(-0.15, 1, -0.1))
    f.bare_legs(0.0, 0.45)
    kilt(f, 0.4)
    f.skin(BARE)
    f.lamellar(0.6, 0.79, 8, 30, 0.012, GOLD, GILT, None, round_=True, thick=0.003)
    f.collar(0.785, 0.862, 4, (GILT, ACCENT, GILT, MAIN))
    f.limb(1.5, 1.88, mat=GOLD, color=GILT, trim=None)
    f.helmet(eq.nemes(MAIN, ACCENT))
    f.hold(eq.khopesh())
    f.shield(eq.round_shield(0.135, 0.02, WHITE, mat=COAT), face=(0.9, 0.1, 0.7))
    h = ride(f, color=HORSE, mane=DARK)
    h.cloth(1.0, 0.85, np.pi / 2 + 0.2, MAIN, ACCENT, 0.01, height=1.78)
    h.cloth(1.0, 0.85, -np.pi / 2 - 0.2, MAIN, ACCENT, 0.01, height=1.78)
    h.saddle(ACCENT, 0.4)
    h.bridle(ACCENT)
    h.straps(ACCENT)
    h.feather(ACCENT)
    return f


def egypt_B():
    f = person(**REGAL, seed=43)
    f.bare_legs(0.0, 0.3)
    f.skirt(0.1, LINEN, WHITE, 0.008, 0.035, 0.007, 28, top=0.6)
    f.belt(0.592, 0.03, ACCENT, GILT, 0.018, 0.0)
    f.strips(0.59, 0.36, 1, 0.07, MAIN, LINEN, 0.034, 0.055, None, span=0.001, sway=0.4)
    f.skin(lambda v: np.where(v[:, 1] > 0.86, -1.0, BARE(v)))
    sash(f)
    f.collar(0.785, 0.868, 5, (GILT, ACCENT, GILT, MAIN))
    f.limb(1.55, 1.88, mat=GOLD, color=GILT, trim=None)
    f.helmet(eq.anubis())
    f.hold(eq.ankh_staff())
    return f


def sash(f, color=HIDE):
    """The leopard skin of a priest, over one shoulder."""
    a = np.linspace(-np.pi, np.pi, 60, endpoint=False)
    rows = [f.girth(np.clip(0.735 + 0.1 * np.sin(a) + k * 0.06, 0.6, 0.835), a, 0.012) for k in np.linspace(-0.5, 0.5, 6)]
    f._fit(Mesh(np.concatenate(rows), [grid_faces(6, 60, wrap_columns=True)], COAT, color), 0.004)


def egypt_Q():
    f = person(**{**REGAL, "right": ((-0.4, -0.85, 0.3), (0.0, 0.35, 1)), "hold": (-0.2, 1, 0.1)}, body=FEMALE, seed=44)
    f.bare_legs(0.0, 0.1)
    f.tunic(0.035, 0.25, LINEN, WHITE, 0.004, 0.012, 0.007, 26, neck=0.835, trim=GILT)
    f.belt(0.63, 0.02, ACCENT, GILT, 0.012, 0.36, mat=WOOL)
    f.skin(lambda v: np.maximum(v[:, 1] - 0.79, along_arm(v) - 0.1))
    f.collar(0.775, 0.862, 5, (GILT, ACCENT, GILT, MAIN))
    f.limb(1.55, 1.88, mat=GOLD, color=GILT, trim=None)
    f.limb(0.42, 0.55, mat=GOLD, color=GILT, trim=None)
    f.cape(0.72, WHITE, LINEN, 0.014, wrap=1.35, clasp=False)
    f.helmet(eq.tall_cap())
    f.hold(eq.scepter("lotus"))
    return f


def egypt_K():
    f = person(**{**REGAL, "right": ((-0.45, -0.82, 0.3), (-0.1, 0.15, 1))}, seed=45)
    f.bare_legs(0.0, 0.42)
    kilt(f, 0.3, trim=GILT)
    f.skin(BARE)
    f.collar(0.77, 0.862, 5, (GILT, ACCENT, GILT, MAIN))
    f.limb(1.5, 1.88, mat=GOLD, color=GILT, trim=None)
    f.limb(0.42, 0.6, mat=GOLD, color=GILT, trim=None)
    f.helmet([*eq.nemes(MAIN, GILT), *false_beard()])
    f.cape(0.72, ACCENT, folds=0.016, wrap=1.3, collar=(GOLD, GILT), clasp=False)
    f.hold(eq.khopesh())
    f.boots(0.016, GOLD, GILT, 0.003, cuff=False)
    return f


def false_beard():
    t = np.linspace(0, 1, 12)
    return [tube(np.column_stack([0 * t, -0.062 - t * 0.075, 0.052 + 0.014 * t + 0.008 * t**3]), 0.0085 + 0.002 * t + 0.0008 * np.sin(t * 60), 9, mat=GOLD, color=GILT)]


# Dark fantasy

def dread(f, spike=0.07):
    f.cuirass(0.6, 0.845, 0.03, 8, trim=(GOLD, GILT), ridge=0.014)
    f.pauldrons(0.07, 3, spike=spike)
    f.limb(1.05, 1.9)
    f.strips(0.605, 0.16, 9, 0.05, IRON, STEEL, 0.036, 0.035, None)
    f.belt(0.6, 0.032, DARK, offset=0.042, tail=0)
    f.attach(skull().moved(f.girth(0.6, 0, 0.056), scale=0.55), "spine05")


def skull():
    s = ball(0.045, 20, mat=PAINT, color=WHITE)
    s.v = s.v * [0.85, 1, 1] + np.column_stack([0 * s.v[:, 0], 0 * s.v[:, 0], np.where(s.v[:, 1] < -0.01, -0.008, 0)])
    jaw = [plate([[-0.02, 0], [0.02, 0], [0.016, -0.03], [-0.016, -0.03]], 0.025, 0.4, mat=PAINT, color=WHITE).moved([0, -0.028, 0.018])]
    return join([s, *jaw, *[replace(ball(0.0115, 10).moved([x, 0.002, 0.036]), mat=PAINT, color=WHITE) for x in ()]])


def fantasy_P():
    f = person(seed=51)
    f.trousers(LEATHER, DARK, 0.006)
    f.boots(0.18, STEEL, IRON, 0.013)
    f.tunic(0.3, 1.9, MAIL, IRON, 0.008, 0.03, 0.01, 7)
    f.tunic(0.33, 0.1, WOOL, MAIN, 0.013, 0.04, 0.02, 7, neck=0.85, split=0.05)
    dread(f, 0.05)
    f.skin(color=SKIN)
    f.helmet(eq.horned_helm(0.55))
    f.hold(eq.axe())
    f.shield(eq.round_shield(0.145, 0.03, MAIN, (STEEL, IRON), spokes=3))
    return f


def fantasy_N():
    f = person(**RIDER, seed=52, hold=(-0.12, 1, -0.2))
    f.trousers(LEATHER, DARK, 0.006)
    f.boots(0.12, STEEL, IRON)
    f.limb(0.1, 0.27, leg=True, ridge=0.01)
    f.tunic(0.42, 1.9, MAIL, IRON, 0.008, 0.03, 0.008)
    dread(f)
    f.skin()
    f.cape(0.62, MAIN, folds=0.025, wrap=1.5)
    f.helmet(eq.horned_helm(0.9))
    f.hold(eq.sword(0.64, 0.042, 0.14))
    h = ride(f, color=DARK, mane=ACCENT)
    h.cloth(0.72, folds=0.05)
    h.saddle(DARK, 1.4)
    h.face_plate(spike=True)
    h.bridle(DARK, IRON)
    return f


def fantasy_B():
    f = person(**{**REGAL, "right": ((-0.42, -0.8, 0.4), (-0.1, 0.25, 1))}, seed=53)
    f.tunic(0.0, 0.4, WOOL, SHADE, 0.01, 0.04, 0.022, 11)
    f.tunic(0.03, 0.3, WOOL, MAIN, 0.018, 0.06, 0.026, 8, open_front=0.05, trim=ACCENT)
    f.sleeves(0.1, 1.85, 0.17, WOOL, MAIN, 0.014, trim=ACCENT)
    f.belt(0.61, 0.03, DARK, GILT, 0.032, 0.25)
    f.skin()
    f.hair(0.0, WHITE, beard=0.1)
    f.cape(0.75, MAIN, folds=0.024, wrap=1.6)
    f.helmet(hood(MAIN, deep=0.016, point=0.03))
    f.hold(eq.knob_staff(GLOW))
    return f


def fantasy_Q():
    f = person(**{**REGAL, "right": ((-0.42, -0.82, 0.4), (-0.05, 0.3, 1))}, body=FEMALE, seed=54)
    f.tunic(0.0, 1.0, LINEN, MAIN, 0.006, 0.055, 0.024, 13, neck=0.83, trim=ACCENT)
    f.sleeves(0.5, 1.8, 0.16, LINEN, SHADE, 0.013, trim=ACCENT)
    f.cuirass(0.6, 0.8, 0.013, 5, trim=(GOLD, GILT), neck=0.075)
    f.belt(0.6, 0.026, DARK, GILT, 0.024, 0.3)
    f.skin(lambda v: np.maximum(v[:, 1] - 0.77, along_arm(v) - 1.85))
    f.hair(0.4, WHITE)
    f.cape(0.84, SHADE, folds=0.026, wrap=1.45, stand=1.2)
    f.helmet(eq.crown(10, 0.075, gems=True, tall=1.3))
    f.hold(eq.knob_staff(GLOW, 0.55))
    return f


def fantasy_K():
    f = person(**{**REGAL, "legs": STAND, "right": ((-0.5, -0.8, 0.3), (-0.12, 0.1, 1))}, seed=55)
    f.trousers(MAIL, IRON, 0.008)
    f.boots(0.13, STEEL, IRON, 0.013)
    f.limb(0.1, 0.27, leg=True, ridge=0.01)
    f.tunic(0.24, 1.9, MAIL, IRON, 0.008, 0.035, 0.012)
    f.tunic(0.1, 0.1, WOOL, MAIN, 0.018, 0.05, 0.024, 7, open_front=0.12)
    dread(f, 0.1)
    f.skin()
    f.cape(0.82, SHADE, folds=0.028, collar=(HAIR, LOCKS))
    f.helmet(eq.horned_helm(1.35, True))
    f.hold(eq.axe(0.85))
    return f


ARMIES = {}
for _name, _build in list(globals().items()):
    if _name[-2:-1] == "_" and _name[-1] in "PNBQK":
        ARMIES.setdefault(_name[:-2], {})[_name[-1]] = _build
