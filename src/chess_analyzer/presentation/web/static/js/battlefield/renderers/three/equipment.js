// The parts miniatures are put together from. Each draws into a Sculpt, `s`, with the
// colours `c`: { main, shade, accent, line, skin, metal }.
import * as THREE from "../../../../vendor/three.module.min.js";

const PI = Math.PI;
const around = (count, draw) => Array.from({ length: count }, (_, i) => draw((i / count) * PI * 2, i));

/** Origin at the neck, facing +z. The head's centre is at y = 0.11. */
export const HEADS = {
  kettle(s, c) {
    s.dome(0.125, c.metal, { at: [0, 0.13, 0] }).tube(0.13, 0.2, 0.035, c.metal, { at: [0, 0.14, 0] }, 18);
  },
  greatHelm(s, c) {
    s.tube(0.13, 0.12, 0.24, c.metal, { at: [0, 0.12, 0] }).box(0.2, 0.022, 0.03, c.line, { at: [0, 0.15, 0.12] })
      .box(0.03, 0.17, 0.02, c.accent, { at: [0, 0.12, 0.128] }).add(plume(0.13), c.accent, { at: [0, 0.24, -0.02] });
  },
  mitre(s, c) {
    s.plate([[-0.12, 0], [0.12, 0], [0.13, 0.14], [0, 0.32], [-0.13, 0.14]], 0.13, c.main, { at: [0, 0.16, 0] })
      .box(0.03, 0.22, 0.15, c.accent, { at: [0, 0.29, 0] }).box(0.12, 0.03, 0.15, c.accent, { at: [0, 0.31, 0] });
  },
  crown(s, c) {
    hair(s, c); s.tube(0.14, 0.12, 0.06, c.gold, { at: [0, 0.21, 0] });
    around(7, (a) => s.tube(0, 0.03, 0.13, c.gold, { at: [Math.sin(a) * 0.13, 0.29, Math.cos(a) * 0.13] }, 5)
      .ball(0.018, c.accent, { at: [Math.sin(a) * 0.13, 0.36, Math.cos(a) * 0.13] }, 6));
  },
  highCrown(s, c) {
    s.tube(0.16, 0.13, 0.09, c.gold, { at: [0, 0.22, 0] }).dome(0.13, c.accent, { at: [0, 0.25, 0] });
    around(5, (a) => s.tube(0, 0.04, 0.14, c.gold, { at: [Math.sin(a) * 0.15, 0.32, Math.cos(a) * 0.15] }, 5));
    s.box(0.035, 0.17, 0.035, c.gold, { at: [0, 0.45, 0] }).box(0.12, 0.035, 0.035, c.gold, { at: [0, 0.47, 0] });
  },
  galea(s, c) {
    s.dome(0.135, c.metal, { at: [0, 0.12, 0] }).box(0.03, 0.12, 0.08, c.metal, { at: [0.115, 0.07, 0.04] })
      .box(0.03, 0.12, 0.08, c.metal, { at: [-0.115, 0.07, 0.04] }).add(crest(0.15, 0.09), c.accent, { at: [0, 0.15, 0], turn: [0, PI / 2, 0] });
  },
  greatCrest(s, c) {
    s.dome(0.14, c.gold, { at: [0, 0.12, 0] }).box(0.03, 0.13, 0.09, c.gold, { at: [0.12, 0.07, 0.04] })
      .box(0.03, 0.13, 0.09, c.gold, { at: [-0.12, 0.07, 0.04] }).add(crest(0.16, 0.18), c.accent, { at: [0, 0.14, 0] });
  },
  veil(s, c) {
    s.dome(0.135, c.shade, { at: [0, 0.12, 0] }).drape(0.135, 0.17, 0.26, PI * 1.35, c.shade, { at: [0, 0.01, 0] });
  },
  radiate(s, c) {
    hair(s, c); s.tube(0.13, 0.12, 0.05, c.gold, { at: [0, 0.2, 0] });
    around(9, (a) => s.tube(0, 0.025, 0.24, c.accent, { at: [Math.sin(a) * 0.17, 0.3, Math.cos(a) * 0.17], turn: [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5] }, 5));
  },
  jingasa(s, c) { s.tube(0.01, 0.25, 0.14, c.shade, { at: [0, 0.22, 0] }, 18).ball(0.025, c.accent, { at: [0, 0.29, 0] }, 6); },
  kabuto(s, c) {
    s.dome(0.14, c.shade, { at: [0, 0.12, 0] }).drape(0.14, 0.23, 0.13, PI * 1.4, c.accent, { at: [0, 0.09, 0] });
    horns(s, c.gold, 0.2);
  },
  greatKabuto(s, c) {
    HEADS.kabuto(s, c); s.box(0.15, 0.08, 0.05, c.line, { at: [0, 0.06, 0.1] });
    horns(s, c.gold, 0.32); s.ball(0.035, c.accent, { at: [0, 0.2, 0.14] }, 8);
  },
  hairpins(s, c) {
    hair(s, { ...c, hair: "#1d1518" }); s.ball(0.08, "#1d1518", { at: [0, 0.25, -0.03] });
    [-0.9, -0.45, 0, 0.45, 0.9].forEach((a) => s.tube(0.01, 0.01, 0.2, c.gold, { at: [Math.sin(a) * 0.14, 0.24 + Math.cos(a) * 0.1, -0.03], turn: [0, 0, -a] }, 5)
      .ball(0.035, c.accent, { at: [Math.sin(a) * 0.23, 0.25 + Math.cos(a) * 0.19, -0.03] }, 8));
  },
  plumedHelm(s, c) {
    s.dome(0.135, c.metal, { at: [0, 0.12, 0] }).drape(0.135, 0.19, 0.13, PI * 1.4, c.shade, { at: [0, 0.07, 0] })
      .tube(0.008, 0.03, 0.1, c.gold, { at: [0, 0.29, 0] }, 6).add(plume(0.16), c.accent, { at: [0, 0.32, 0] });
  },
  scholar(s, c) {
    s.box(0.24, 0.1, 0.2, c.shade, { at: [0, 0.22, 0] }).box(0.2, 0.12, 0.08, c.shade, { at: [0, 0.3, -0.05] })
      .box(0.56, 0.025, 0.05, c.shade, { at: [0, 0.21, -0.07] }).box(0.05, 0.05, 0.02, c.accent, { at: [0, 0.22, 0.11] });
  },
  phoenix(s, c) {
    hair(s, { ...c, hair: "#1d1518" });
    s.add(crest(0.15, 0.13), c.accent, { at: [0, 0.14, 0] }).tube(0.13, 0.13, 0.05, c.gold, { at: [0, 0.2, 0] });
    [-1, -0.5, 0, 0.5, 1].forEach((a) => s.ball(0.03, c.gold, { at: [Math.sin(a) * 0.21, 0.14 + Math.cos(a) * 0.21, 0.03] }, 6));
    [-1, 1].forEach((x) => s.tube(0.01, 0.01, 0.2, c.gold, { at: [x * 0.17, 0.08, 0.04] }, 4).ball(0.022, c.accent, { at: [x * 0.17, -0.03, 0.04] }, 6));
  },
  beaded(s, c) {
    s.tube(0.12, 0.13, 0.12, c.shade, { at: [0, 0.24, 0] }).box(0.27, 0.035, 0.46, c.accent, { at: [0, 0.32, 0.02] });
    [-0.11, -0.055, 0, 0.055, 0.11].forEach((x) => [0.23, -0.19].forEach((z) =>
      s.tube(0.007, 0.007, 0.13, c.gold, { at: [x, 0.24, z] }, 4).ball(0.014, c.gold, { at: [x, 0.17, z] }, 5)));
  },
  nemes(s, c) {
    s.dome(0.135, c.shade, { at: [0, 0.11, -0.01] }).drape(0.13, 0.22, 0.26, PI * 1.35, c.shade, { at: [0, 0, -0.01] })
      .ring(0.125, 0.017, c.accent, { at: [0, 0.16, 0], turn: [PI / 2, 0, 0] });
  },
  pharaoh(s, c) {
    HEADS.nemes(s, { ...c, shade: c.gold });
    s.lathe([[0.1, 0], [0.13, 0.08], [0.1, 0.22], [0.045, 0.3], [0.06, 0.35], [0, 0.39]], c.main, { at: [0, 0.18, -0.01] })
      .tube(0.012, 0.02, 0.09, c.accent, { at: [0, 0.23, 0.13] }, 6);
  },
  jackal(s, c) {
    s.ball(0.12, c.shade, { at: [0, 0.12, -0.01], scale: [0.9, 1, 1] }).tube(0.035, 0.075, 0.2, c.shade, { at: [0, 0.1, 0.16], turn: [PI / 2 + 0.15, 0, 0] })
      .ball(0.03, c.line, { at: [0, 0.085, 0.26] }, 6);
    [-1, 1].forEach((x) => s.tube(0, 0.045, 0.24, c.shade, { at: [x * 0.065, 0.31, -0.03], turn: [0, 0, -x * 0.12] }, 5));
    s.drape(0.12, 0.2, 0.2, PI * 1.3, c.accent, { at: [0, -0.01, 0] });
  },
  tallCap(s, c) {
    s.tube(0.2, 0.125, 0.27, c.accent, { at: [0, 0.31, -0.04], turn: [-0.25, 0, 0] }, 16)
      .tube(0.172, 0.155, 0.05, c.gold, { at: [0, 0.32, -0.04], turn: [-0.25, 0, 0] }, 16);
  },
  imp(s, c) {
    s.dome(0.13, c.shade, { at: [0, 0.12, 0] });
    [-1, 1].forEach((x) => s.tube(0, 0.05, 0.22, c.skin, { at: [x * 0.18, 0.16, 0], turn: [0, 0, -x * 1.1] }, 6));
    eyes(s, c);
  },
  horned(s, c) { s.ball(0.135, c.shade, { at: [0, 0.12, 0] }); eyes(s, c); curl(s, c.metal, 0.2); },
  greatHorned(s, c) {
    s.ball(0.145, c.shade, { at: [0, 0.12, 0] }).tube(0, 0.05, 0.2, c.accent, { at: [0, 0.33, 0.02] }, 5);
    eyes(s, c); curl(s, c.metal, 0.3);
  },
  hood(s, c) {
    s.drape(0.05, 0.2, 0.36, PI * 1.55, c.shade, { at: [0, 0.14, -0.02] }).ball(0.07, c.shade, { at: [0, 0.3, -0.03] }, 8); eyes(s, c);
  },
};

function hair(s, c) { s.ball(0.125, c.hair ?? "#5b3a24", { at: [0, 0.125, -0.025] }).drape(0.12, 0.15, 0.24, PI * 1.1, c.hair ?? "#5b3a24", { at: [0, 0, -0.01] }); }
function eyes(s, c) { [-1, 1].forEach((x) => s.box(0.05, 0.02, 0.02, c.glow, { at: [x * 0.045, 0.125, 0.125], turn: [0, 0, x * 0.35] })); }
function horns(s, color, size) {
  [-1, 1].forEach((x) => s.plate([[0, 0], [0.45, 0.25], [0.62, 1], [0.3, 0.5]].map(([a, b]) => [x * a * size, b * size]), 0.025, color, { at: [0, 0.18, 0.13] }));
}
function curl(s, color, size) {
  [-1, 1].forEach((x) => {
    s.tube(0.03, 0.045, size * 0.6, color, { at: [x * (0.1 + size * 0.28), 0.18, 0], turn: [0, 0, -x * 1.25] }, 7)
      .tube(0, 0.032, size * 0.9, color, { at: [x * (0.12 + size * 0.62), 0.22 + size * 0.38, 0], turn: [0, 0, x * 0.1] }, 7);
  });
}
const crest = (radius, height) => new THREE.ExtrudeGeometry(arcShape(radius, height), { depth: 0.045, bevelEnabled: false }).translate(0, 0, -0.022);
function arcShape(radius, height) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius + height, 0.05, PI - 0.05, false);
  shape.absarc(0, 0, radius - 0.02, PI - 0.05, 0.05, true);
  return shape;
}
const plume = (size) => new THREE.SphereGeometry(size * 0.5, 8, 6).scale(0.5, 1, 0.9).translate(0, size * 0.35, -size * 0.2);

const shaft = (s, c, length, below) => s.tube(0.016, 0.016, length, c.wood, { at: [0, length / 2 - below, 0] }, 6);
const blade = (s, color, length, width) => s.plate([[-width / 2, 0], [width / 2, 0], [width / 2, length * 0.85], [0, length], [-width / 2, length * 0.85]], 0.016, color, { at: [0, 0.05, 0], turn: [0, PI / 2, 0] });
const hilt = (s, c, width = 0.15) => s.tube(0.018, 0.018, 0.12, c.wood, {}, 6).box(0.03, 0.025, width, c.gold, { at: [0, 0.05, 0] }).ball(0.026, c.gold, { at: [0, -0.07, 0] }, 6);

/** Origin in the fist, pointing up. Each returns the height of its tip. */
export const HELD = {
  sword(s, c) { hilt(s, c, 0.17); blade(s, c.metal, 0.5, 0.055); return 0.55; },
  gladius(s, c) { hilt(s, c, 0.1); blade(s, c.metal, 0.36, 0.07); return 0.4; },
  jian(s, c) { hilt(s, c, 0.11); blade(s, c.metal, 0.5, 0.04); s.box(0.012, 0.13, 0.03, c.accent, { at: [0, -0.13, 0] }); return 0.55; },
  katana(s, c) {
    s.tube(0.018, 0.018, 0.17, c.line, {}, 6).tube(0.045, 0.045, 0.014, c.gold, { at: [0, 0.09, 0] }, 10)
      .plate([[0, 0], [0.035, 0], [0.05, 0.25], [0.09, 0.52], [0.045, 0.46], [0.012, 0.24]], 0.014, c.metal, { at: [0, 0.09, 0.02], turn: [0, PI / 2, 0] });
    return 0.6;
  },
  khopesh(s, c) {
    hilt(s, c, 0.07);
    s.plate([[-0.015, 0], [0.02, 0], [0.02, 0.16], [0.12, 0.24], [0.13, 0.36], [0.05, 0.47], [0.075, 0.36], [0.06, 0.28], [-0.015, 0.18]], 0.018, c.gold, { at: [0, 0.05, 0], turn: [0, -PI / 2, 0] });
    return 0.5;
  },
  axe(s, c) {
    shaft(s, c, 0.6, 0.2); s.plate([[0, 0], [0.16, -0.07], [0.2, 0.05], [0.16, 0.18], [0, 0.1]], 0.025, c.metal, { at: [0, 0.27, 0], turn: [0, -PI / 2, 0] })
      .tube(0, 0.025, 0.1, c.metal, { at: [0, 0.44, 0] }, 5);
    return 0.48;
  },
  spear(s, c) { shaft(s, c, 0.98, 0.42); s.tube(0, 0.035, 0.15, c.metal, { at: [0, 0.62, 0] }, 4).ring(0.024, 0.01, c.accent, { at: [0, 0.54, 0], turn: [PI / 2, 0, 0] }); return 0.7; },
  glaive(s, c) {
    shaft(s, c, 0.94, 0.42); s.plate([[0, 0], [0.05, 0.02], [0.09, 0.16], [0.03, 0.3], [-0.015, 0.2]], 0.018, c.metal, { at: [0, 0.5, 0], turn: [0, -PI / 2, 0] })
      .ball(0.04, c.accent, { at: [0, 0.49, 0] }, 6);
    return 0.8;
  },
  scepter(s, c) { s.tube(0.016, 0.016, 0.42, c.gold, { at: [0, 0.09, 0] }, 6).ball(0.045, c.accent, { at: [0, 0.33, 0] }, 8); return 0.36; },
  fan(s, c) {
    s.plate([[0, 0], [-0.17, 0.16], [-0.1, 0.24], [0, 0.27], [0.1, 0.24], [0.17, 0.16]], 0.012, c.accent, { at: [0, 0.03, 0.02] })
      .plate([[0, 0], [-0.1, 0.1], [0, 0.15], [0.1, 0.1]], 0.02, c.gold, { at: [0, 0.03, 0.02] });
    return 0.28;
  },
  crozier(s, c) { shaft(s, c, 0.86, 0.42); s.ring(0.07, 0.016, c.gold, { at: [0, 0.51, 0.0], turn: [0, PI / 2, 0] }, PI * 1.6); return 0.55; },
  ringStaff(s, c) { shaft(s, c, 0.88, 0.42); s.ring(0.07, 0.014, c.gold, { at: [0, 0.53, 0] }).ring(0.025, 0.007, c.gold, { at: [0.06, 0.48, 0] }).ring(0.025, 0.007, c.gold, { at: [-0.06, 0.48, 0] }); return 0.56; },
  lanternStaff(s, c) { shaft(s, c, 0.88, 0.42); s.lathe([[0, 0], [0.045, 0.03], [0.055, 0.09], [0.02, 0.16], [0, 0.18]], c.accent, { at: [0, 0.45, 0] }, 8); return 0.55; },
  ankhStaff(s, c) { shaft(s, c, 0.84, 0.42); s.ring(0.05, 0.014, c.gold, { at: [0, 0.52, 0], scale: [0.8, 1.2, 1] }).box(0.15, 0.028, 0.028, c.gold, { at: [0, 0.44, 0] }); return 0.54; },
  orbStaff(s, c) {
    shaft(s, c, 0.84, 0.42); s.ball(0.055, c.glow, { at: [0, 0.5, 0] }, 10);
    around(3, (a) => s.tube(0, 0.018, 0.17, c.shade, { at: [Math.sin(a) * 0.06, 0.5, Math.cos(a) * 0.06] }, 5));
    return 0.52;
  },
};

/** Origin in the fist, facing +z. */
export const SHIELDS = {
  heater(s, c) {
    const outline = [[-0.13, 0.15], [0.13, 0.15], [0.13, -0.02], [0, -0.2], [-0.13, -0.02]];
    s.plate(outline, 0.03, c.accent, { at: [0, 0, 0.05] }).box(0.035, 0.3, 0.04, c.main, { at: [0, 0, 0.055] }).box(0.24, 0.035, 0.04, c.main, { at: [0, 0.05, 0.055] });
  },
  scutum(s, c) {
    s.add(new THREE.CylinderGeometry(0.24, 0.24, 0.42, 10, 1, true, -0.6, 1.2), c.accent, { at: [0, -0.03, -0.14] })
      .ball(0.045, c.gold, { at: [0, -0.03, 0.1] }, 8).box(0.02, 0.36, 0.01, c.gold, { at: [0, -0.03, 0.105] }).box(0.2, 0.02, 0.01, c.gold, { at: [0, -0.03, 0.1] });
  },
  round(s, c) { s.tube(0.15, 0.15, 0.03, c.accent, { at: [0, 0, 0.06], turn: [PI / 2, 0, 0] }, 18).ring(0.145, 0.016, c.metal, { at: [0, 0, 0.07] }).ball(0.045, c.gold, { at: [0, 0, 0.08] }, 8); },
  hide(s, c) {
    s.plate([[-0.12, -0.2], [0.12, -0.2], [0.13, 0.1], [0.08, 0.19], [-0.08, 0.19], [-0.13, 0.1]], 0.03, c.main, { at: [0, 0, 0.05] })
      .box(0.2, 0.04, 0.035, c.accent, { at: [0, 0.06, 0.053] }).box(0.2, 0.04, 0.035, c.accent, { at: [0, -0.08, 0.053] });
  },
};

const windows = (s, c, radius, y, count = 4) => around(count, (a) => s.box(0.06, 0.11, 0.02, c.glow, { at: [Math.sin(a) * radius, y, Math.cos(a) * radius], turn: [0, a, 0] }));
const roof = (s, c, y, width, height) => s.tube(width * 0.35, width, height, c.accent, { at: [0, y, 0], turn: [0, PI / 4, 0] }, 4).box(width * 1.5, 0.022, width * 1.5, c.gold, { at: [0, y - height / 2, 0] });
const flag = (s, c, x, y, z) => s.tube(0.01, 0.01, 0.2, c.wood, { at: [x, y + 0.1, z] }, 5).plate([[0, 0], [0.15, 0.04], [0, 0.09]], 0.012, c.accent, { at: [x, y + 0.11, z] });

/** Fortresses for rooks, standing on y = 0. */
export const TOWERS = {
  keep(s, c) {
    s.tube(0.24, 0.29, 0.72, c.main, { at: [0, 0.36, 0] }, 14).tube(0.31, 0.25, 0.1, c.shade, { at: [0, 0.76, 0] }, 14);
    around(7, (a) => s.box(0.11, 0.13, 0.08, c.shade, { at: [Math.sin(a) * 0.27, 0.87, Math.cos(a) * 0.27], turn: [0, a, 0] }));
    s.box(0.15, 0.24, 0.05, c.line, { at: [0, 0.12, 0.265] }); windows(s, c, 0.255, 0.5); flag(s, c, 0, 0.8, 0);
  },
  arch(s, c) {
    [-1, 1].forEach((x) => s.box(0.18, 0.66, 0.36, c.main, { at: [x * 0.2, 0.33, 0] }).tube(0.03, 0.035, 0.6, c.shade, { at: [x * 0.2, 0.32, 0.2] }, 8));
    s.box(0.6, 0.12, 0.42, c.shade, { at: [0, 0.71, 0] }).box(0.52, 0.13, 0.36, c.main, { at: [0, 0.83, 0] }).box(0.3, 0.07, 0.38, c.accent, { at: [0, 0.83, 0] })
      .box(0.6, 0.04, 0.42, c.gold, { at: [0, 0.91, 0] }).box(0.23, 0.6, 0.06, c.glow, { at: [0, 0.32, 0] });
  },
  pagoda(s, c) {
    [[0, 0.25, 0.26], [0.33, 0.2, 0.22], [0.62, 0.15, 0.18]].forEach(([y, width, height]) => {
      s.box(width * 1.6, height, width * 1.6, c.main, { at: [0, y + height / 2, 0] }); windows(s, c, width * 0.8, y + height / 2);
      roof(s, c, y + height + 0.045, width * 1.75, 0.11);
    });
    s.tube(0.006, 0.02, 0.22, c.gold, { at: [0, 0.98, 0] }, 6);
  },
  gatehouse(s, c) {
    s.tube(0.33, 0.38, 0.46, c.main, { at: [0, 0.23, 0], turn: [0, PI / 4, 0] }, 4).box(0.52, 0.06, 0.52, c.shade, { at: [0, 0.48, 0] })
      .box(0.17, 0.26, 0.04, c.line, { at: [0, 0.13, 0.26] }).box(0.36, 0.2, 0.36, c.main, { at: [0, 0.6, 0] });
    windows(s, c, 0.18, 0.6); roof(s, c, 0.76, 0.43, 0.13); s.box(0.22, 0.09, 0.22, c.main, { at: [0, 0.85, 0] }); roof(s, c, 0.95, 0.29, 0.12);
  },
  pylon(s, c) {
    [-1, 1].forEach((x) => {
      s.tube(0.14, 0.2, 0.82, c.main, { at: [x * 0.17, 0.41, 0], turn: [0, PI / 4, 0] }, 4).box(0.24, 0.05, 0.24, c.shade, { at: [x * 0.17, 0.84, 0] });
      [0.28, 0.46, 0.64].forEach((y) => s.box(0.13, 0.05, 0.3 - y * 0.1, c.accent, { at: [x * 0.17, y, 0] })); flag(s, c, x * 0.17, 0.85, 0);
    });
    s.box(0.14, 0.42, 0.18, c.shade, { at: [0, 0.21, 0] }).box(0.09, 0.28, 0.2, c.glow, { at: [0, 0.14, 0] });
  },
  spire(s, c) {
    s.tube(0.17, 0.3, 0.72, c.main, { at: [0, 0.36, 0] }, 7);
    around(6, (a, i) => s.tube(0, 0.055, 0.34 + (i % 2) * 0.12, c.shade, { at: [Math.sin(a) * 0.17, 0.84, Math.cos(a) * 0.17], turn: [Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2] }, 5));
    around(4, (a) => s.tube(0, 0.05, 0.26, c.shade, { at: [Math.sin(a + 0.8) * 0.28, 0.24, Math.cos(a + 0.8) * 0.28], turn: [Math.cos(a + 0.8) * 0.9, 0, -Math.sin(a + 0.8) * 0.9] }, 5));
    windows(s, c, 0.215, 0.5); s.ball(0.075, c.glow, { at: [0, 0.8, 0] }, 8);
  },
};
