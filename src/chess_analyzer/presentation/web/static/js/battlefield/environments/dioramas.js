// The physical side of each battlefield, for the 3D view: which scanned materials the board
// and the ground are made of, what stands around, and the light. Plain data.
//
// Materials are the names of the scans in assets/ground, with a tint. Positions are in
// squares from the middle of the board, x to the right and z towards White.
// `scenery` places the models of assets/scenery/<id>.glb: [x, z, turn, size].

const ROCKS = {
  rock1: [[-5.9, 1.9, 0.4, 0.8], [7.6, -2.6, 2, 1.5], [-9.8, -7.2, 1, 3.2], [6.1, 5.3, 4, 0.7]],
  rock2: [[6, 0.4, 1, 0.9], [-7.6, -3.1, 3, 1.4], [10.6, -8.4, 5, 3.4], [-6.4, 5.6, 2, 0.8]],
  rock3: [[-5.8, -3.4, 5, 0.6], [2.2, -6.2, 1, 0.8], [-2.6, 6.1, 3, 0.55], [9.6, 3.6, 2, 1.7]],
};
const each = (names, places) => Object.fromEntries(names.map((name, i) => [name, places.filter((_, k) => k % names.length === i)]));

/** Trees and the like in a loose half circle behind the board and at its sides. */
const GROVE = [
  [-7.6, -6.6, 0, 1.15], [7.9, -6.9, 1, 1.1], [-9.6, -2.6, 2, 1], [9.9, -3.4, 3, 1.15], [-4.6, -9.4, 4, 1.2], [4.4, -9.8, 5, 1.05], [0.6, -11.2, 0.5, 1.25],
  [-9.9, 2.8, 1.5, 0.95], [10.2, 1.6, 2.5, 1], [-12.6, -7.8, 3.5, 1.3], [12.8, -8, 4.5, 1.25], [-2.4, -13.6, 5.5, 1.3], [7.6, -13, 0.8, 1.35], [-8.4, -12.2, 1.8, 1.3],
  [-13.8, -1.4, 2.8, 1.15], [14, -1.8, 3.8, 1.2], [-12.4, 6, 0.3, 1.05], [12.6, 6.2, 1.3, 1.1],
];

export const DIORAMAS = {
  classic: {
    board: { light: { map: "oak", tint: "#f0dcc4" }, dark: { map: "oak", tint: "#75594a" }, frame: { map: "oak", tint: "#4f3b30" }, inlay: "#a37a3e", polish: 0.42 },
    ground: { base: { map: "oak", tint: "#7d6250", scale: 0.12 }, patch: { map: "oak", tint: "#7d6250", scale: 0.12 }, bare: { map: "oak", tint: "#6f5647", scale: 0.12 }, relief: 0, hills: 0, polish: 0.55 },
    scatter: {}, scenery: {},
    light: { sky: "day", sun: { azimuth: 318, elevation: 44, color: "#ffe6c8", strength: 3.0 }, dome: 0.9, sky_level: 0.55, exposure: 1.0, haze: "#4a3f37", far: [19, 44] },
  },
  medieval: {
    board: { light: { map: "plaster", tint: "#a5977a" }, dark: { map: "slate", tint: "#b39a7c" }, frame: { map: "oak", tint: "#6b5242" }, inlay: "#8d6f3e", polish: 0.7 },
    ground: { base: { map: "grass", tint: "#b9b58e", scale: 0.2 }, patch: { map: "turf", tint: "#c4c49a", scale: 0.24 }, bare: { map: "soil", tint: "#c9b9a4", scale: 0.24 }, relief: 0.2, hills: 1.6 },
    scatter: { grass: 5200, tall: 0.17, color: "#5f6a31", pebbles: 420 },
    scenery: {
      ...ROCKS, ...each(["fir", "oak", "fir2"], GROVE),
      tent: [[-5.9, -8.4, 0.4, 0.85], [6.4, -9.2, -0.6, 0.8]], standard: [[-6.1, -0.6, 0.2, 0.9], [6.3, -4.6, -0.2, 0.9]], ruin: [[8.6, 3.4, -1.1, 1.05], [-8.3, 0.6, 1.3, 1]],
      fence: [[-6.4, 3.4, 1.5, 0.95], [-6.5, 5.1, 1.6, 0.95], [3.4, -7, 0.1, 0.95], [1.7, -7.1, 0.05, 0.95]], shrub: [[6.6, 2, 0, 1], [-7.2, -4.8, 1, 1.3], [5.4, -6.6, 2, 1], [-5.6, 6.6, 3, 0.8]],
    },
    light: { sky: "day", sun: { azimuth: 312, elevation: 40, color: "#ffe4bd", strength: 3.6 }, dome: 1.0, sky_level: 0.62, exposure: 0.98, haze: "#a9b0b2", far: [19, 44] },
  },
  rome: {
    board: { light: { map: "plaster", tint: "#b8a78a" }, dark: { map: "slate", tint: "#c07358" }, frame: { map: "plaster", tint: "#9d8b72" }, inlay: "#a8803a", polish: 0.4 },
    ground: { base: { map: "sand", tint: "#d8c3a0", scale: 0.2 }, patch: { map: "grass", tint: "#c6b684", scale: 0.2 }, bare: { map: "soil", tint: "#d8c0a0", scale: 0.24 }, relief: 0.16, hills: 1.3 },
    scatter: { grass: 2300, tall: 0.15, color: "#8a7d43", pebbles: 620 },
    scenery: {
      ...ROCKS, ...each(["cypress", "olive"], GROVE), pillar: [[-6.5, -5.6, 0, 1], [-6.5, -1.7, 0, 1], [6.6, -5.6, 0, 1]], broken: [[6.6, -1.6, 0.7, 1], [-6.6, 3, 2.6, 0.9]],
      ruin: [[8.8, 3.6, -1.2, 1.1], [0.2, -8.2, 0.1, 1.2]], standard: [[-2.2, -7.2, 0, 0.95], [2.6, -7.2, 0, 0.95]], shrub: [[7.4, 1.4, 0, 0.9], [-7.6, 0.4, 1, 1.1], [-5.8, 6, 2, 0.8]],
    },
    light: { sky: "day", sun: { azimuth: 322, elevation: 46, color: "#ffe2b4", strength: 4.0 }, dome: 0.95, sky_level: 0.6, exposure: 0.9, haze: "#b9b3a4", far: [19, 44] },
  },
  japan: {
    board: { light: { map: "oak", tint: "#efe0cc" }, dark: { map: "oak", tint: "#7c5347" }, frame: { map: "oak", tint: "#33292a" }, inlay: "#7c2320", polish: 0.52 },
    ground: { base: { map: "moss", tint: "#a9a98a", scale: 0.16 }, patch: { map: "turf", tint: "#b7bf97", scale: 0.24 }, bare: { map: "soil", tint: "#c2b0a2", scale: 0.24 }, relief: 0.2, hills: 1.7 },
    scatter: { grass: 3600, tall: 0.13, color: "#5a6a33", pebbles: 520, petals: 1500, petal: "#c98f97" },
    scenery: {
      ...ROCKS, ...each(["cherry", "pine", "cherry2"], GROVE), torii: [[0, -7.4, 0, 1]], lantern: [[-5.9, 3.4, 0, 0.85], [5.9, 3.4, 0, 0.85], [-5.9, -2.4, 0, 0.85], [5.9, -2.4, 0, 0.85]],
      shrub: [[7, 1, 0, 1], [-7.2, 0.2, 1, 1.2], [3.6, -7.2, 2, 1.1], [-3.8, -7.6, 2, 1]],
    },
    paint: { locks: "#c98a95" },
    light: { sky: "day", sun: { azimuth: 40, elevation: 38, color: "#ffdcc0", strength: 3.4 }, dome: 1.05, sky_level: 0.66, exposure: 1.0, haze: "#b9aeb0", far: [19, 44] },
  },
  china: {
    board: { light: { map: "plaster", tint: "#a7a483" }, dark: { map: "slate", tint: "#79988a" }, frame: { map: "oak", tint: "#662f28" }, inlay: "#a8823a", polish: 0.45 },
    ground: { base: { map: "soil", tint: "#d6c6aa", scale: 0.24 }, patch: { map: "grass", tint: "#b6b88e", scale: 0.2 }, bare: { map: "sand", tint: "#cdbb9a", scale: 0.2 }, relief: 0.17, hills: 1.8 },
    scatter: { grass: 3000, tall: 0.16, color: "#6c6f38", pebbles: 520 },
    scenery: {
      ...ROCKS, ...each(["bamboo", "pine", "bamboo2"], GROVE.filter(([x, z]) => z > -9 || Math.abs(x) > 8)), wall: [[-4.6, -10.4, 0.05, 1.1], [-0.2, -10.4, -0.04, 1.1], [4.2, -10.6, -0.06, 1.1]],
      lantern: [[-6.1, -4.4, 0, 0.95], [6.1, -4.4, 3.14, 0.95], [-6.1, 2.4, 0, 0.95], [6.1, 2.4, 3.14, 0.95]], shrub: [[7.2, 0.6, 0, 1], [-7.2, -1, 1, 1.2]],
    },
    light: { sky: "day", sun: { azimuth: 318, elevation: 42, color: "#ffdfb0", strength: 3.6 }, dome: 1.0, sky_level: 0.62, exposure: 0.95, haze: "#b3b1a3", far: [19, 44] },
  },
  egypt: {
    board: { light: { map: "plaster", tint: "#c4a873" }, dark: { map: "slate", tint: "#c78d50" }, frame: { map: "plaster", tint: "#8f7347" }, inlay: "#2c5f78", polish: 0.6 },
    ground: { base: { map: "sand", tint: "#efd3a0", scale: 0.17 }, patch: { map: "sand", tint: "#dcb985", scale: 0.26 }, bare: { map: "soil", tint: "#e0bd8b", scale: 0.24 }, relief: 0.12, hills: 1.5, dunes: true },
    scatter: { grass: 260, tall: 0.15, color: "#8f8347", pebbles: 760 },
    scenery: {
      ...ROCKS, ...each(["palm", "palm2"], GROVE.filter((_, i) => i % 3 !== 2)), obelisk: [[-6.5, -6, 0, 1], [6.5, -6, 0, 1]],
      pillar: [[-6.7, -1.4, 0, 0.95], [6.7, -1.4, 0, 0.95]], ruin: [[8.4, 3.4, -1.1, 1.15], [-8.2, 2.2, 1.2, 1.1], [1.4, -8.4, 0.1, 1.2]],
    },
    light: { sky: "day", sun: { azimuth: 325, elevation: 52, color: "#ffe0a8", strength: 4.4 }, dome: 0.85, sky_level: 0.55, exposure: 0.84, haze: "#c5b089", far: [19, 44] },
  },
  fantasy: {
    board: { light: { map: "plaster", tint: "#8d8499" }, dark: { map: "slate", tint: "#7b6a78" }, frame: { map: "slate", tint: "#3b3444" }, inlay: "#5a3f86", polish: 0.5 },
    ground: { base: { map: "soil", tint: "#8f8798", scale: 0.24 }, patch: { map: "moss", tint: "#857f92", scale: 0.16 }, bare: { map: "slate", tint: "#a59cb4", scale: 0.2 }, relief: 0.26, hills: 2.4 },
    scatter: { grass: 1700, tall: 0.15, color: "#575248", pebbles: 800 },
    scenery: {
      ...ROCKS, ...each(["dead", "crystals", "dead2", "crystals2"], GROVE), ruin: [[8.4, 3.2, -1.1, 1.1], [-8.4, 1, 1.3, 1.1], [0.6, -8.2, 0.1, 1.2]],
      crystals: [[-6.4, 3.8, 0, 0.8], [6.5, -3.6, 2, 0.95], [-6.6, -4.4, 4, 1.05], [4.4, -9.8, 1, 1.3]],
    },
    paint: { glow: "#8a63d8", accent: "#5b3f97", rock: "#6d6878", masonry: "#6a6474", timber: "#3b3036", grass: "#575248" },
    light: { sky: "night", sun: { azimuth: 330, elevation: 42, color: "#b9c8f5", strength: 3.0 }, dome: 0.8, sky_level: 1.5, backdrop: 0.22, exposure: 1.25, haze: "#23222f", far: [16, 40] },
  },
};
export const dioramaOf = ({ id }) => DIORAMAS[id] ?? DIORAMAS.classic;
