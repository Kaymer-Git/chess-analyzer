// The building blocks of cinematics in 3D: glow, particles, camera and so on. Each function
// starts an effect on a stage and returns { update(progress, seconds), dispose() }, with
// progress from 0 to 1. dispose() puts everything back as it was, at any moment.
//
// The stage is the renderer. Which effects play when is decided in js/cinematics/.
import * as THREE from "../../../../vendor/three.module.min.js";
import { REST } from "./miniature.js";
import { beamTexture, signTexture, spotTexture, waveTexture } from "./textures.js";

const { clamp, lerp, smoothstep } = THREE.MathUtils;
/** Rises to 1, stays there and falls back to 0. */
const envelope = (p, attack = 0.2, release = 0.3) => Math.min(smoothstep(p, 0, attack), 1 - smoothstep(p, 1 - release, 1));
const shortestTurn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const easeOut = (p) => 1 - (1 - p) ** 3;
/** Weight has to be set in motion: a slow start, and a quicker, softly caught end. */
const heave = (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 2.4 / 2);
/** How far cloth and forearms trail behind, as a part of the gesture. */
const FOLLOWING = 0.03;
const NOTHING = { update() {}, dispose() {} };

/** Add an object for as long as the effect lasts. */
function temporary(stage, object, update, { on = stage.scene } = {}) {
  on.add(object);
  return {
    update,
    dispose() {
      on.remove(object);
      if (!object.isSprite) object.geometry?.dispose();
      object.material?.dispose();
    },
  };
}

export const EFFECTS = {
  /** The piece travels from where it came from. */
  move(stage, { from, to }) {
    const piece = stage.pieceOn(to);
    if (!piece || !from) return NOTHING;
    const [start, end] = [stage.placeOf(from), stage.placeOf(to)];
    const jump = piece.type === "N" ? 0.9 : 0.25;
    const way = new THREE.Vector3(end.z - start.z, 0, start.x - end.x).normalize();
    return {
      update(p) {
        const eased = smoothstep(p, 0, 1);
        piece.position.lerpVectors(start, end, eased);
        piece.position.y = Math.sin(eased * Math.PI) ** 0.8 * jump;
        // As if a hand carried it: leaning into the way, and set down upright.
        const lean = Math.sin(eased * Math.PI * 2) * 0.09;
        piece.setRotationFromAxisAngle(way, -lean);
        piece.rotateY(piece.facing);
      },
      dispose() {
        piece.position.copy(end);
        piece.rotation.set(0, piece.facing, 0);
      },
    };
  },

  /** The piece turns to the viewer and performs. `frames` come from gestures.js. */
  gesture(stage, { to }, { frames }) {
    const piece = stage.pieceOn(to);
    if (!piece) return NOTHING;
    const toViewer = shortestTurn(piece.facing, Math.atan2(stage.camera.position.x - piece.position.x, stage.camera.position.z - piece.position.z) + 0.35);
    const keys = [{ at: 0, pose: {} }, ...frames, { at: 1, pose: {} }];
    const poseAt = (p) => {
      const next = Math.max(1, keys.findIndex(({ at }) => at >= p));
      const [a, b] = [keys[next - 1], keys[next]];
      const mix = heave(clamp((p - a.at) / (b.at - a.at), 0, 1));
      return Object.fromEntries(Object.entries(REST).map(([name, rest]) => [name, lerp(a.pose[name] ?? rest, b.pose[name] ?? rest, mix)]));
    };
    return {
      update(p) {
        piece.rotation.y = piece.facing + toViewer * envelope(p, 0.16, 0.14);
        piece.pose(poseAt(p), poseAt(Math.max(0, p - FOLLOWING)));
      },
      dispose() {
        piece.rotation.y = piece.facing;
        piece.pose(REST);
      },
    };
  },

  /** The piece itself lights up, and so does what is around it. */
  glow(stage, { to, color }, { strength = 1 }) {
    const piece = stage.pieceOn(to);
    if (!piece) return NOTHING;
    const material = piece.material.clone();
    material.emissive.set(color);
    piece.setMaterial(material);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: spotTexture(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.setScalar(piece.height * 2.4);
    stage.scene.add(halo);
    const { lamp } = stage;
    lamp.color.set(color);
    return {
      update(p, seconds) {
        const level = envelope(p) * strength * (0.88 + 0.12 * Math.sin(seconds * 9));
        material.emissiveIntensity = level * 0.5;
        halo.material.opacity = level * 0.2;
        halo.position.copy(piece.position).y += piece.height * 0.5;
        lamp.position.copy(piece.position).y += piece.height + 0.5;
        lamp.intensity = level * 5;
      },
      dispose() {
        piece.setMaterial(piece.material);
        stage.scene.remove(halo);
        material.dispose();
        halo.material.dispose();
        lamp.intensity = 0;
      },
    };
  },

  /** Light at the end of what the piece holds, such as a bishop's staff. */
  staffLight(stage, { to, color }, { strength = 1 }) {
    const piece = stage.pieceOn(to);
    if (!piece) return NOTHING;
    const light = new THREE.Sprite(new THREE.SpriteMaterial({ map: spotTexture(), color, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    return temporary(stage, light, (p, seconds) => {
      const level = envelope(p) * strength;
      piece.tip(light.position);
      light.scale.setScalar(0.7 + level * 0.7 + Math.sin(seconds * 12) * 0.08);
      light.material.opacity = Math.min(1, level);
    });
  },

  /** A column of light, with pulses climbing it. For fortresses, which can't gesture. */
  beacon(stage, { to, color }, { strength = 1, pulses = 1 }) {
    const place = stage.placeOf(to);
    const material = new THREE.MeshBasicMaterial({ map: beamTexture(), color, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 3, 28, 1, true), material);
    beam.position.copy(place).y = 1.5;
    const rings = Array.from({ length: 3 }, () => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.025, 6, 36), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }));
      ring.rotation.x = Math.PI / 2;
      ring.position.copy(place);
      stage.scene.add(ring);
      return ring;
    });
    const column = temporary(stage, beam, () => {});
    return {
      update(p) {
        const level = envelope(p, 0.25, 0.35) * strength;
        material.opacity = level * 0.3;
        rings.forEach((ring, i) => {
          const climb = (p * (1 + pulses) + i / 3) % 1;
          ring.position.y = 0.1 + climb * 1.5;
          ring.material.opacity = Math.min(1, level) * (1 - climb);
        });
      },
      dispose() {
        column.dispose();
        for (const ring of rings) {
          stage.scene.remove(ring);
          ring.geometry.dispose();
          ring.material.dispose();
        }
      },
    };
  },

  /** `style` is rise, swirl or burst. */
  particles(stage, { to, color }, { style, count = 60, strength = 1, accent }) {
    const total = Math.round(clamp(count * strength, 8, MAX_PARTICLES));
    const center = stage.placeOf(to);
    const [positions, colors] = [new Float32Array(total * 3), new Float32Array(total * 4)];
    const tints = [new THREE.Color(color), new THREE.Color(accent ?? color).lerp(new THREE.Color("#fff"), accent ? 0 : 0.5)];
    const seeds = Array.from({ length: total }, (_, i) => ({ turn: i * 2.399, near: random(i), speed: random(i + 0.37), late: random(i + 0.71) }));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 4));
    const material = new THREE.PointsMaterial({ size: 0.23, map: spotTexture(), vertexColors: true, transparent: true, depthWrite: false });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    const travel = TRAVEL[style];
    return temporary(stage, points, (p) => {
      seeds.forEach((seed, i) => {
        const [x, y, z, alpha] = travel(p, seed);
        positions.set([center.x + x, y, center.z + z], i * 3);
        const tint = tints[i % 2];
        colors.set([tint.r, tint.g, tint.b, clamp(alpha, 0, 1)], i * 4);
      });
      geometry.attributes.position.needsUpdate = geometry.attributes.color.needsUpdate = true;
    });
  },

  /** The symbol, large and glowing above the piece. */
  sign(stage, { to, color, symbol }, { size = 1 }) {
    const piece = stage.pieceOn(to);
    const base = stage.placeOf(to);
    const texture = signTexture(symbol, color);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false }));
    sprite.renderOrder = 5;
    stage.showBadge(false); // the sign stands in for it
    const shown = temporary(stage, sprite, (p, seconds) => {
      const grow = Math.min(1, p / 0.16);
      const overshoot = 1 + Math.sin(grow * Math.PI) * 0.35;
      // Up close it would fill the picture.
      const apparent = size * (stage.camera.position.distanceTo(sprite.position) / 15) ** 0.75;
      sprite.scale.setScalar(apparent * easeOut(grow) * overshoot * (1 - smoothstep(p, 0.88, 1) * 0.6) || 0.001);
      sprite.material.opacity = 1 - smoothstep(p, 0.88, 1);
      sprite.position.copy(base).y += (piece?.height ?? 1) + 0.2 + apparent * 0.5 + Math.sin(seconds * 3) * 0.04;
    }, { on: stage.overlay });
    return {
      update: shown.update,
      dispose() {
        shown.dispose();
        texture.dispose();
        stage.showBadge(true);
      },
    };
  },

  /** Moves in on the piece and back. The player's own view is never changed. */
  camera(stage, { to }, { closeness, orbit = 0, attack = 0.3, release = 0.3 }) {
    return {
      update: (p) => stage.focus({ on: to, amount: envelope(p, attack, release), closeness, orbit: orbit * (p - 0.5) }),
      dispose: () => stage.focus(null),
    };
  },

  dim(stage, event, { amount }) {
    return { update: (p) => stage.world.dim(envelope(p, 0.18, 0.22) * amount), dispose: () => stage.world.dim(0) };
  },

  /** A ring of light running outwards over the board. `reach` is in squares. */
  shockwave(stage, { to, color }, { reach = 3, strength = 1 }) {
    const material = new THREE.MeshBasicMaterial({ map: waveTexture(), color, transparent: true, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(stage.placeOf(to)).y = 0.05;
    return temporary(stage, ring, (p) => {
      ring.scale.setScalar(0.3 + easeOut(p) * reach);
      material.opacity = (1 - p * p) * 0.95 * Math.min(1, strength);
    });
  },

  /** Light on the piece's square. */
  pulse(stage, { to, color }, { beats = 1, strength = 1 }) {
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false });
    const square = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
    square.rotation.x = -Math.PI / 2;
    square.position.copy(stage.placeOf(to)).y = 0.02;
    return temporary(stage, square, (p) => { material.opacity = Math.sin(p * beats * Math.PI) ** 2 * 0.65 * strength; });
  },

  /** Soldiers of the same side nearby jump up and cheer, the closest first. */
  allies(stage, { to, side }, { radius = 2.9 }) {
    const center = stage.placeOf(to);
    const group = [...stage.pieces.entries()]
      .filter(([square, piece]) => square !== to && piece.side === side)
      .map(([, piece]) => ({ piece, distance: piece.position.distanceTo(center) }))
      .filter(({ distance }) => distance <= radius);
    return {
      update(p) {
        for (const { piece, distance } of group) {
          const own = clamp((p - (distance / radius) * 0.35) / 0.6, 0, 1);
          const lift = Math.sin(own * Math.PI);
          piece.pose({
            "body.lift": Math.abs(Math.sin(own * Math.PI * 2)) * 0.09,
            "rightArm.x": lerp(REST["rightArm.x"], -2.6, lift), "leftArm.x": lerp(REST["leftArm.x"], -1.5, lift), "head.x": -0.2 * lift,
          });
        }
      },
      dispose: () => group.forEach(({ piece }) => piece.pose(REST)),
    };
  },
};

const MAX_PARTICLES = 160;
const random = (seed) => Math.abs(Math.sin(seed * 127.1 + 11.7) * 43758.5453) % 1;

/** Where a particle is, relative to the square, and how visible: [x, y, z, alpha]. */
const TRAVEL = {
  rise(p, { turn, near, speed, late }) {
    const own = clamp((p - late * 0.45) / 0.55, 0, 1);
    const radius = 0.25 + near * 0.35;
    return [Math.cos(turn + own) * radius, 0.1 + own * (1.1 + speed * 1.3), Math.sin(turn + own) * radius, Math.sin(own * Math.PI) * 0.95];
  },
  swirl(p, { turn, near, speed, late }) {
    const own = clamp((p - late * 0.2) / 0.8, 0, 1);
    const angle = turn + p * (6 + speed * 5);
    const radius = (0.75 - own * 0.25) * (0.75 + near * 0.35);
    return [Math.cos(angle) * radius, 0.1 + ((near + p * (0.6 + speed * 0.5)) % 1) * 1.7, Math.sin(angle) * radius, Math.sin(own * Math.PI)];
  },
  burst(p, { turn, near, speed, late }) {
    const out = easeOut(p) * (1 + speed * 1.7);
    return [Math.cos(turn) * out, 0.6 + p * (1.6 + near * 2.4) - p * p * 1.6, Math.sin(turn) * out, (1 - p) * Math.min(1, p * 12) * (0.6 + late * 0.4)];
  },
};
