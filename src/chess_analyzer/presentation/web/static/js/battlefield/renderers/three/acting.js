// Effects that pieces perform themselves.
import * as THREE from "../../../../vendor/three.module.min.js";
import { feetAt, stepsFor } from "./gait.js";
import { REST } from "./miniature.js";
import { envelope, FOLLOWING, heave, NOTHING, shortestTurn } from "./timing.js";
import { carry, isBlocked, jump, walk } from "./ways.js";

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const BREATH = { "body.x": 0.01, "head.x": -0.012, "rightArm.x": 0.018, "leftArm.x": 0.022 }; // nobody holds quite still

export const ACTING = {
  /** The piece goes from where it came from to its square. */
  move(stage, { from, to }) {
    const piece = stage.pieceOn(to);
    if (!piece || !from) return NOTHING;
    const [start, end] = [stage.placeOf(from), stage.placeOf(to)];
    const update = !piece.walks ? carry(piece, start, end) : isBlocked(stage, piece, start, end) ? jump(piece, start, end) : walk(piece, start, end);
    stage.showBadge(false); // the verdict is given on arrival
    return {
      update,
      dispose() {
        stage.showBadge(true);
        piece.position.copy(end);
        piece.rotation.set(0, piece.facing, 0);
        piece.pose(REST);
      },
    };
  },

  /**
   * The piece performs. `frames` are poses over time, made in js/cinematics/. It turns to the
   * viewer, unless `turns` is false, and steps `advance` squares forward while the pose's
   * `step` goes to 1.
   */
  gesture(stage, { to }, { frames, advance = 0, turns = true }) {
    const piece = stage.pieceOn(to);
    if (!piece) return NOTHING;
    const place = stage.placeOf(to);
    const viewer = stage.vantage ?? Math.atan2(stage.camera.position.x - place.x, stage.camera.position.z - place.z);
    const toViewer = turns ? shortestTurn(piece.facing, viewer + (piece.riding ? 0.75 : 0.35)) : 0;
    const keys = [{ at: 0, pose: {} }, ...frames, { at: 1, pose: {} }];
    const poseAt = (p, seconds) => {
      const next = Math.max(1, keys.findIndex(({ at }) => at >= p));
      const [a, b] = [keys[next - 1], keys[next]];
      const mix = heave(clamp((p - a.at) / (b.at - a.at), 0, 1));
      const breath = Math.sin(seconds * 2.6) * envelope(p, 0.1, 0.1);
      return Object.fromEntries(Object.entries(REST).map(([name, rest]) =>
        [name, lerp(a.pose[name] ?? rest, b.pose[name] ?? rest, mix) + (BREATH[name] ?? 0) * breath]));
    };
    const steps = stepsFor(advance || 1, piece.riding ? 0.66 : 1);
    const ahead = piece.facing + toViewer;
    return {
      update(p, seconds) {
        const pose = poseAt(p, seconds);
        piece.rotation.y = piece.facing + toViewer * envelope(p, 0.14, 0.14);
        piece.pose(pose, poseAt(Math.max(0, p - FOLLOWING), seconds));
        if (!advance) return;
        const s = clamp(pose.step, 0, 1) * advance;
        piece.position.set(place.x + Math.sin(ahead) * s, piece.position.y, place.z + Math.cos(ahead) * s);
        if (s <= 0 || s >= advance) return;
        const angle = ahead - piece.rotation.y; // it may still be turning
        piece.stride(feetAt(s, advance, steps).map(({ at, lift, phase }) => ({ x: (at - s) * Math.sin(angle), z: (at - s) * Math.cos(angle), lift, phase })));
      },
      dispose() {
        piece.position.copy(place);
        piece.rotation.y = piece.facing;
        piece.pose(REST);
      },
    };
  },

  /**
   * Soldiers of the same side nearby turn to the piece and take their `poses`, by type, the closest
   * first. With `beats` they do it that many times, as in a cheer.
   */
  allies(stage, { to, side }, { poses, radius = 3, beats = 1 }) {
    const center = stage.placeOf(to);
    const group = [...stage.pieces.entries()]
      .filter(([square, piece]) => square !== to && piece.side === side && poses[piece.type])
      .map(([, piece]) => ({ piece, distance: piece.position.distanceTo(center), toward: shortestTurn(piece.facing, Math.atan2(center.x - piece.position.x, center.z - piece.position.z)) }))
      .filter(({ distance }) => distance <= radius);
    return {
      update(p) {
        for (const { piece, distance, toward } of group) {
          const own = clamp((p - (distance / radius) * 0.14) / 0.86, 0, 1);
          const present = envelope(own, 0.16, 0.18);
          // Down a little between two cheers, and up on the beat.
          const raised = present * (beats > 1 ? 0.6 + 0.4 * Math.cos(clamp(own / 0.62, 0, 1) * (beats - 1) * Math.PI * 2) : 1);
          const pose = piece.armyId === "classic" ? { "body.lift": 0.14 } : poses[piece.type];
          const values = Object.fromEntries(Object.entries({ ...REST, ...pose }).map(([name, value]) => [name, lerp(REST[name], value, raised)]));
          piece.rotation.y = piece.facing + clamp(toward, -0.6, 0.6) * present;
          piece.pose(values);
        }
      },
      dispose() {
        for (const { piece } of group) {
          piece.rotation.y = piece.facing;
          piece.pose(REST);
        }
      },
    };
  },

  /** The ground shakes: under the piece, or with `others` under its neighbours. */
  tremor(stage, { to }, { strength = 1, others = false }) {
    const center = stage.placeOf(to);
    const shaken = [...stage.pieces].filter(([square]) => (square === to) !== others)
      .map(([square, piece]) => ({ piece, place: stage.placeOf(square), distance: stage.placeOf(square).distanceTo(center) })).filter(({ distance }) => distance < 3.2);
    return {
      update(p, seconds) {
        for (const { piece, place, distance } of shaken) {
          const level = others ? (1 - distance / 3.2) * (1 - p) ** 2 * 0.035 : smoothstep(p, 0, 0.8) * (1 - smoothstep(p, 0.92, 1)) * 0.006;
          const wave = seconds * 47 + distance * 5;
          piece.position.set(place.x + Math.sin(wave) * level * strength * (others ? 0.15 : 1), others ? Math.abs(Math.sin(p * 9 + distance)) * level * strength : 0, place.z + Math.cos(wave * 1.3) * level * strength * (others ? 0.15 : 1));
        }
      },
      dispose: () => shaken.forEach(({ piece, place }) => piece.position.copy(place)),
    };
  },
};
