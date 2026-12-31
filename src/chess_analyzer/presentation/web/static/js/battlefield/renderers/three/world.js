// Everything around the pieces: board, ground, horizon, props and light.
import * as THREE from "../../../../vendor/three.module.min.js";
import { Sculpt } from "./sculpt.js";
import { CLASSIC_FRAME, RIM_WIDTH, boardTexture, horizonTexture } from "./textures.js";

const BOARD_SIZE = 8 + 2 * RIM_WIDTH;
const DEFAULT_LIGHTING = {
  sun: { azimuth: 320, elevation: 50, color: "#ffffff", intensity: 0.8 },
  ambient: { color: "#ffffff", intensity: 0.8 },
};

export class World extends THREE.Group {
  /** `onReady` is called when a picture has finished loading. */
  constructor({ id, board, surroundings, lighting = DEFAULT_LIGHTING }, onReady) {
    super();
    const { frame = CLASSIC_FRAME } = board;
    const top = new THREE.MeshStandardMaterial({ map: boardTexture(board, onReady), roughness: 0.75 });
    const side = new THREE.MeshStandardMaterial({ color: frame.edge, roughness: 0.8 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(BOARD_SIZE, 0.5, BOARD_SIZE), [side, side, top, side, side, side]);
    slab.position.y = -0.25;
    slab.receiveShadow = slab.castShadow = true;
    this.add(slab);

    this.unlit = []; // materials that have to be dimmed by hand
    if (surroundings) this.addSurroundings(id, surroundings, onReady);
    this.addLights(lighting);
  }

  addSurroundings(id, surroundings, onReady) {
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(34, 48),
      new THREE.MeshStandardMaterial({ color: mix(surroundings.ground, 0.4), roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.5;
    ground.receiveShadow = true;
    const sky = new THREE.MeshBasicMaterial({ map: horizonTexture(surroundings, onReady), side: THREE.BackSide });
    const horizon = new THREE.Mesh(new THREE.CylinderGeometry(33, 33, 26, 48, 1, true), sky);
    horizon.position.y = 12.3;
    this.unlit.push(sky);

    const props = new Sculpt();
    PROPS[id]?.(props);
    const scenery = new THREE.Mesh(props.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }));
    scenery.position.y = -0.5;
    scenery.castShadow = scenery.receiveShadow = true;
    this.add(ground, horizon, scenery);
  }

  addLights({ sun, ambient }) {
    const [azimuth, elevation] = [sun.azimuth, sun.elevation].map(THREE.MathUtils.degToRad);
    this.sun = new THREE.DirectionalLight(sun.color, 1.2 + sun.intensity * 1.6);
    // Azimuth 0 is behind the board, seen from White's side.
    this.sun.position.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), -Math.cos(azimuth) * Math.cos(elevation)).multiplyScalar(16);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.radius = 4;
    this.sun.shadow.normalBias = 0.03;
    Object.assign(this.sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 2, far: 32 });
    this.ambient = new THREE.HemisphereLight(new THREE.Color(ambient.color).lerp(new THREE.Color("#fff"), 0.45), "#8a7f72", 1.35 + ambient.intensity * 0.8);
    // Light from the players' side keeps faces and outlines readable.
    this.fill = new THREE.DirectionalLight("#ffffff", 0.9);
    this.add(this.sun, this.ambient, this.fill);
    this.levels = [this.sun, this.ambient, this.fill].map((light) => [light, light.intensity]);
  }

  /** 0 is normal light, 1 is dark. */
  dim(amount) {
    for (const [light, level] of this.levels) light.intensity = level * (1 - amount);
    for (const material of this.unlit) material.color.setScalar(1 - amount);
  }

  dispose() {
    this.traverse((node) => {
      node.geometry?.dispose();
      for (const material of [node.material ?? []].flat()) {
        material.map?.dispose();
        material.dispose();
      }
    });
    this.sun.dispose();
  }
}

const mix = ([from, to], amount) => new THREE.Color(from).lerp(new THREE.Color(to), amount);
const each = (places, draw) => places.forEach((place, i) => draw(...place, i));

// Scenery beside and behind the board, built from simple shapes. Placed on y = 0, outside
// the board's own space (5 squares from the centre).
const PROPS = {
  medieval(s) {
    const tree = (x, z, h) => s.tube(0.1, 0.14, 0.6, "#5a4028", { at: [x, 0.3, z] }, 6)
      .tube(0, 0.75, h, "#4b6b38", { at: [x, 0.5 + h / 2, z] }, 7).tube(0, 0.55, h * 0.7, "#5b7d43", { at: [x, 0.5 + h * 0.85, z] }, 7);
    each([[-7, -7, 2.2], [-8.6, -4.5, 1.8], [7.4, -7.6, 2.3], [8.8, -5, 1.9], [-9, 2, 2], [9, 2.8, 2.2], [0, -10, 2.4], [-3.5, -9.4, 1.9]], tree);
    each([[-6.4, -1], [6.4, -1], [-6.4, 4], [6.4, 4]], (x, z) => s.tube(0.04, 0.05, 2.6, "#5a4028", { at: [x, 1.3, z] }, 6)
      .box(0.7, 1.2, 0.03, "#b3262e", { at: [x + 0.36, 1.9, z] }).box(0.7, 0.2, 0.04, "#e3c26a", { at: [x + 0.36, 1.9, z] }));
    each([[3.8, -8.8], [-6.2, -9]], (x, z) => s.tube(0, 1, 1.5, "#d8cfb8", { at: [x, 0.95, z] }, 8).tube(1, 1, 0.3, "#b3262e", { at: [x, 0.15, z] }, 8));
  },
  rome(s) {
    each([[-6.6, -6, 2.8], [-6.6, -1.5, 2.8], [-6.6, 3, 1.3], [6.6, -6, 2.8], [6.6, -1.5, 1.7], [6.6, 3, 2.8]], (x, z, h) => {
      s.box(0.9, 0.2, 0.9, "#e4d6ba", { at: [x, 0.1, z] }).tube(0.28, 0.33, h, "#f1e7d2", { at: [x, 0.2 + h / 2, z] }, 14);
      if (h > 2) s.box(0.85, 0.22, 0.85, "#e4d6ba", { at: [x, h + 0.3, z] });
    });
    each([[-3, -8], [3, -8], [-8.8, 1], [8.8, 1]], (x, z) => s.lathe([[0.25, 0], [0.42, 0.8], [0.3, 1.8], [0, 3]], "#4d6a3c", { at: [x, 0.1, z] }, 8));
    s.tube(0.08, 0.1, 2.6, "#5e4026", { at: [0, 1.3, -7.4] }, 6).box(1.1, 0.9, 0.05, "#a8322f", { at: [0, 1.9, -7.4] }).box(0.9, 0.1, 0.07, "#e0b24a", { at: [0, 2.05, -7.4] }).ball(0.16, "#e0b24a", { at: [0, 2.7, -7.4] }, 8);
  },
  japan(s) {
    [-1.6, 1.6].forEach((x) => s.tube(0.16, 0.2, 3.2, "#c8363a", { at: [x, 1.6, -7.6] }, 10));
    s.box(4.8, 0.26, 0.4, "#2b1d20", { at: [0, 3.35, -7.6] }).box(4.5, 0.22, 0.34, "#c8363a", { at: [0, 3.1, -7.6] }).box(3.8, 0.2, 0.26, "#c8363a", { at: [0, 2.5, -7.6] });
    each([[-7, -5.5, 1.2], [7.2, -5.5, 1.3], [-8.4, 1.5, 1], [8.4, 2, 1.1], [-4.6, -9.4, 1.2], [5, -9.4, 1]], (x, z, r) => {
      s.tube(0.12, 0.2, 1.7, "#4d3530", { at: [x, 0.85, z], turn: [0, 0, 0.12] }, 7);
      [[0, 2, 0, 1], [0.6, 1.7, 0.3, 0.7], [-0.6, 1.8, -0.2, 0.75], [0.1, 1.8, 0.6, 0.6]].forEach(([dx, y, dz, k]) => s.ball(r * k * 0.8, k > 0.72 ? "#f3b3c0" : "#eb9bad", { at: [x + dx, y, z + dz], scale: [1, 0.75, 1] }, 9));
    });
    each([[-6, 3.4], [6, 3.4], [-6, -2.4], [6, -2.4]], (x, z) => s.box(0.5, 0.14, 0.5, "#8b8b85", { at: [x, 0.07, z] }).tube(0.1, 0.13, 0.7, "#9a9a93", { at: [x, 0.45, z] }, 8)
      .box(0.36, 0.28, 0.36, "#ffe2a0", { at: [x, 0.93, z] }).tube(0.05, 0.42, 0.24, "#7d7d78", { at: [x, 1.18, z], turn: [0, Math.PI / 4, 0] }, 4));
  },
  china(s) {
    s.box(17, 1.5, 0.9, "#b79a68", { at: [0, 0.75, -9.4] });
    for (let x = -8; x <= 8; x += 0.8) s.box(0.42, 0.34, 0.95, "#a58a5a", { at: [x, 1.66, -9.4] });
    each([[-6.6, -9.4], [0, -9.4], [6.6, -9.4]], (x, z) => s.box(1.7, 2.3, 1.5, "#c3a672", { at: [x, 1.15, z] }).box(1.3, 0.6, 1.1, "#a5302a", { at: [x, 2.6, z] })
      .tube(0.35, 1.45, 0.6, "#d99b2b", { at: [x, 3.15, z], turn: [0, Math.PI / 4, 0] }, 4));
    each([[-6.8, -4], [6.8, -4], [-7.6, 0], [7.6, 0], [-6.8, 4], [6.8, 4]], (x, z) => [[0, 0, 2.7], [0.3, 0.2, 2.2], [-0.25, 0.3, 2.4], [0.1, -0.35, 1.9]].forEach(([dx, dz, h]) =>
      s.tube(0.055, 0.07, h, "#6f9a55", { at: [x + dx, h / 2, z + dz] }, 6).tube(0, 0.3, 0.7, "#4f8350", { at: [x + dx, h, z + dz] }, 5)));
    each([[-6, -7], [6, -7]], (x, z) => s.tube(0.06, 0.06, 1.7, "#5a1712", { at: [x, 0.85, z] }, 6).ball(0.36, "#d5372c", { at: [x, 1.7, z], scale: [1, 0.85, 1] }).tube(0.12, 0.12, 0.7, "#e0ae3c", { at: [x, 1.7, z] }, 8));
  },
  egypt(s) {
    each([[-5, -14, 5], [2.5, -17, 7], [10, -13, 3.6]], (x, z, h) => s.tube(0, h, h * 0.95, "#d8aa5e", { at: [x, h * 0.475, z], turn: [0, Math.PI / 4, 0] }, 4));
    each([[-6.4, -6], [6.4, -6]], (x, z) => s.box(0.95, 0.2, 0.95, "#b98a48", { at: [x, 0.1, z] }).tube(0.26, 0.42, 3.4, "#d9b06a", { at: [x, 1.9, z], turn: [0, Math.PI / 4, 0] }, 4).tube(0, 0.26, 0.4, "#e8c14f", { at: [x, 3.8, z], turn: [0, Math.PI / 4, 0] }, 4));
    each([[-8, -2.5, 0.15], [8, -1.5, -0.15], [-7.4, 3.6, -0.1], [7.6, 4, 0.12]], (x, z, lean) => {
      s.tube(0.1, 0.16, 2.6, "#8a623a", { at: [x, 1.3, z], turn: [0, 0, lean] }, 7);
      for (let a = 0; a < 7; a++) s.tube(0, 0.16, 1.4, "#5f8445", { at: [x - lean * 1.3 + Math.sin(a * 0.9) * 0.55, 2.55, z + Math.cos(a * 0.9) * 0.55], turn: [Math.cos(a * 0.9) * 1.85, 0, -Math.sin(a * 0.9) * 1.85], scale: [1, 1, 1] }, 4);
    });
    [-1, 1].forEach((x) => s.box(0.8, 0.5, 1.9, "#c99a50", { at: [x * 2.2, 0.25, -7.4] }).ball(0.42, "#d8aa5e", { at: [x * 2.2, 0.75, -7.6], scale: [0.9, 0.9, 1.7] })
      .box(0.24, 0.24, 0.8, "#d8aa5e", { at: [x * 2.2 - 0.24, 0.62, -6.7] }).box(0.24, 0.24, 0.8, "#d8aa5e", { at: [x * 2.2 + 0.24, 0.62, -6.7] })
      .drape(0.3, 0.46, 0.7, 5, "#2b7a99", { at: [x * 2.2, 1.35, -7.05] }).ball(0.27, "#e3b96e", { at: [x * 2.2, 1.5, -6.95] }));
  },
  fantasy(s) {
    each([[-6.8, -6], [6.8, -5.5], [-7.8, 0], [7.8, 0.5], [-3.6, -8.6], [3.8, -8.8], [-6.8, 4.2], [6.8, 4.4]], (x, z, i) => {
      const h = 1.6 + ((i * 7) % 5) * 0.4;
      s.tube(0, 0.42, h, "#3a2a55", { at: [x, h / 2, z], turn: [0, i, 0.15] }, 5).tube(0, 0.26, h * 0.7, "#8a4fd6", { at: [x + 0.45, h * 0.33, z + 0.2], turn: [0.1, i, -0.3] }, 5)
        .tube(0, 0.2, h * 0.5, "#b06cff", { at: [x - 0.4, h * 0.24, z + 0.3], turn: [0.2, i, 0.4] }, 5);
    });
    each([[-9.5, -6.5], [9.5, -7], [0, -10.5], [-10, 3], [10, 3.5]], (x, z, i) => {
      s.tube(0.08, 0.24, 2.6, "#1d1426", { at: [x, 1.3, z], turn: [0, 0, i % 2 ? 0.12 : -0.1] }, 6);
      [[0.9, 0.9, 2.3], [-0.9, 0.7, 2.1], [0.4, 1.1, 2.9], [-0.5, 1, 2.8]].forEach(([lean, length, y]) => s.tube(0.02, 0.07, length, "#1d1426", { at: [x + Math.sin(lean) * length * 0.5, y, z], turn: [0, 0, -lean] }, 5));
    });
  },
};
