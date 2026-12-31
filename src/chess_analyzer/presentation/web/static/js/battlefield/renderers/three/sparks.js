// Effects made of many small things, and of ribbons of energy.
import * as THREE from "../../../../vendor/three.module.min.js";
import { spotTexture } from "./textures.js";
import { easeOut, envelope, NOTHING, temporary } from "./timing.js";

const { clamp, smoothstep } = THREE.MathUtils;
const MOST = 180;
const random = (seed) => Math.abs(Math.sin(seed * 127.1 + 11.7) * 43758.5453) % 1;
const circle = (angle, radius, y, alpha) => [Math.cos(angle) * radius, y, Math.sin(angle) * radius, alpha];
/** Each has its own time, starting up to `spread` later than the first. */
const own = (p, late, spread) => clamp((p - late * spread) / (1 - spread), 0, 1);

/** How a particle travels: its size, and where it is, relative to the square, and how visible: [x, y, z, alpha]. */
const STYLES = {
  rise: { size: 0.2, at(p, { turn, near, speed, late }) {
    const q = own(p, late, 0.45);
    return circle(turn + q, 0.25 + near * 0.35, 0.1 + q * (1.1 + speed * 1.3), Math.sin(q * Math.PI) * 0.95);
  } },
  /** Slow and warm, as over a fire. */
  embers: { size: 0.12, at(p, { turn, near, speed, late }) {
    const q = own(p, late, 0.55);
    return circle(turn + Math.sin(q * 4 + speed * 6) * 0.35, 0.2 + near * 0.5, 0.05 + q ** 0.8 * (0.8 + speed * 1.1), Math.sin(q * Math.PI) ** 0.7);
  } },
  swirl: { size: 0.17, at(p, { turn, near, speed, late }) {
    const q = own(p, late, 0.2);
    return circle(turn + p * (6 + speed * 5), (0.75 - q * 0.25) * (0.75 + near * 0.35), 0.1 + ((near + p * (0.6 + speed * 0.5)) % 1) * 1.7, Math.sin(q * Math.PI));
  } },
  /** A tilted ring around the shoulders that widens. */
  ring: { size: 0.15, at(p, { turn, near, speed, late }) {
    const q = own(p, late, 0.3);
    const angle = turn + q * (5 + near * 1.5);
    return circle(angle, 0.38 + easeOut(q) * 0.3 + near * 0.06, 0.85 + Math.sin(angle) * 0.22 + (speed - 0.5) * 0.12, Math.sin(q * Math.PI) ** 0.8);
  } },
  /** From all around to the end of what the piece holds. */
  gather: { size: 0.15, at(p, { turn, near, speed, late }, [x, y, z]) {
    const q = own(p, late, 0.5);
    const pull = q * q * (3 - 2 * q);
    const [fromX, , fromZ] = circle(turn + q * 2.2, 0.8 + near * 0.7, 0);
    return [fromX * (1 - pull) + x * pull, (0.1 + speed * 0.9) * (1 - pull) + y * pull, fromZ * (1 - pull) + z * pull, Math.min(1, q * 4) * (q < 1 ? 1 : 0)];
  } },
  /** Up around the piece and far above it. */
  column: { size: 0.15, at(p, { turn, near, speed, late }) {
    const q = own(p, late, 0.6);
    return circle(turn + q * 7, (0.42 - q * 0.22) * (0.8 + near * 0.4), 0.05 + q * (2.2 + speed * 0.9), Math.sin(q * Math.PI) ** 0.8);
  } },
  burst: { size: 0.2, at(p, { turn, near, speed, late }) {
    return circle(turn, easeOut(p) * (1 + speed * 1.7), 0.6 + p * (1.6 + near * 2.4) - p * p * 1.6, (1 - p) * Math.min(1, p * 12) * (0.6 + late * 0.4));
  } },
  /** Dust thrown out low over the board. */
  ground: { size: 0.24, at(p, { turn, near, speed, late }) {
    return circle(turn + near * 0.3, 0.2 + easeOut(p) * (0.7 + speed * 1.9), 0.04 + Math.sin(Math.min(1, p * 1.3) * Math.PI) * (0.08 + near * 0.3), (1 - p) ** 1.5 * Math.min(1, p * 14) * (0.35 + late * 0.4));
  } },
  /** Trickling down from the walls. */
  dust: { size: 0.1, at(p, { turn, near, speed, late }) {
    const q = own(p, late, 0.6);
    return circle(turn, 0.29 + near * 0.05 + q * 0.05, Math.max(0.02, 0.75 * (0.4 + speed * 0.6) - q * q * 1.1), Math.sin(q * Math.PI) * 0.6);
  } },
  /** High up and down again all around. */
  fountain: { size: 0.17, at(p, { turn, near, speed, late }) {
    const q = own(p, late, 0.35);
    return circle(turn + q * 0.4, q * (0.5 + near * 1.5), 1.1 + q * (2.6 + speed * 1.6) - q * q * (3.2 + speed * 1.4), Math.min(1, q * 9) * (1 - smoothstep(q, 0.6, 1)));
  } },
};

export const SPARKS = {
  /** `style` is one of STYLES. Every second one has the colour `accent`. */
  particles(stage, { to, color }, { style, count = 60, strength = 1, accent }) {
    const total = Math.round(clamp(count * strength, 8, MOST));
    const center = stage.placeOf(to);
    const piece = stage.pieceOn(to);
    const [positions, colors] = [new Float32Array(total * 3), new Float32Array(total * 4)];
    const tints = [new THREE.Color(color), accent ? new THREE.Color(accent) : new THREE.Color(color).lerp(new THREE.Color("#fff"), 0.5)];
    const seeds = Array.from({ length: total }, (_, i) => ({ turn: i * 2.399, near: random(i), speed: random(i + 0.37), late: random(i + 0.71) }));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 4));
    const { size, at } = STYLES[style];
    const points = new THREE.Points(geometry, new THREE.PointsMaterial({ size, map: spotTexture(), vertexColors: true, transparent: true, depthWrite: false }));
    points.frustumCulled = false;
    const tip = new THREE.Vector3(0, 1.2, 0);
    return temporary(stage, points, (p) => {
      if (style === "gather" && piece) piece.tip(tip).sub(center);
      const end = tip.toArray();
      seeds.forEach((seed, i) => {
        const [x, y, z, alpha] = at(p, seed, end);
        positions.set([center.x + x, y, center.z + z], i * 3);
        const tint = tints[i % 2];
        colors.set([tint.r, tint.g, tint.b, clamp(alpha, 0, 1)], i * 4);
      });
      geometry.attributes.position.needsUpdate = geometry.attributes.color.needsUpdate = true;
    });
  },

  /** Bands of energy that wind around the piece `turns` times while they climb. */
  ribbons(stage, { to, color }, { turns = 2, climb = 1.4, radius = 0.5, count = 3 }) {
    const LENGTH = 0.42; // of the whole way
    const strips = Array.from({ length: count }, () => strip(56));
    const group = new THREE.Group();
    const material = energy(color);
    group.add(...strips.map(({ geometry }) => new THREE.Mesh(geometry, material)));
    const piece = stage.pieceOn(to);
    const place = stage.placeOf(to);
    const shown = temporary(stage, group, (p) => {
      group.position.copy(piece?.position ?? place);
      strips.forEach(({ set, points }, k) => {
        const head = p * (1 + LENGTH);
        for (let i = 0; i < points; i++) {
          const q = head - (i / (points - 1)) * LENGTH;
          const on = clamp(q, 0, 1);
          const angle = (k / count + on * turns) * Math.PI * 2;
          const far = radius * (1.12 - 0.3 * on) * (1 + 0.06 * Math.sin(on * 19 + k));
          const y = 0.1 + on * climb + 0.1 * Math.sin(on * 8 + k * 2);
          const fade = i / (points - 1);
          const wide = 0.05 * Math.sin(Math.min(1, fade * 3 + 0.05) * Math.PI * 0.5) * (1 - fade * 0.7);
          const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
          set(i, [x, y - wide, z], [x, y + wide, z], q === on ? (1 - fade) * envelope(on, 0.1, 0.2) * 0.8 : 0);
        }
      });
    });
    return { update: shown.update, dispose() { shown.dispose(); material.dispose(); for (const { geometry } of strips) geometry.dispose(); } };
  },

  /** What the piece holds draws a line of light in the air. */
  trail(stage, { to, color }, { strength = 1 }) {
    const piece = stage.pieceOn(to);
    if (!piece?.holdsSomething) return NOTHING;
    const LASTS = 0.32; // seconds
    const { geometry, set, points } = strip(40);
    const mesh = new THREE.Mesh(geometry, energy(color));
    mesh.frustumCulled = false;
    let past = [];
    return temporary(stage, mesh, (p, seconds) => {
      const tip = piece.tip();
      past = [{ tip, low: piece.grip().lerp(tip, 0.55), seconds }, ...past.filter((spot) => seconds - spot.seconds < LASTS)].slice(0, points);
      for (let i = 0; i < points; i++) {
        const spot = past[Math.min(i, past.length - 1)];
        set(i, spot.low.toArray(), spot.tip.toArray(), i < past.length ? (1 - (seconds - spot.seconds) / LASTS) * envelope(p, 0.1, 0.2) * 0.55 * strength : 0);
      }
    });
  },
};

const energy = (color) => new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });

/** A band through pairs of points. `set` places a pair and says how visible it is. */
function strip(points) {
  const geometry = new THREE.BufferGeometry();
  const [positions, colors] = [new Float32Array(points * 6), new Float32Array(points * 8).fill(1)];
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 4));
  geometry.setIndex(Array.from({ length: points - 1 }, (_, i) => [0, 1, 2, 1, 3, 2].map((k) => i * 2 + k)).flat());
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50);
  return {
    geometry, points,
    set(i, low, high, alpha) {
      positions.set(low, i * 6);
      positions.set(high, i * 6 + 3);
      colors[i * 8 + 3] = colors[i * 8 + 7] = alpha;
      geometry.attributes.position.needsUpdate = geometry.attributes.color.needsUpdate = true;
    },
  };
}
