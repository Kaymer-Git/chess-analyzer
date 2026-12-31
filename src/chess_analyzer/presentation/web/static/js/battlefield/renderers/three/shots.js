// The cinematic camera: keys over time, and finding a place from which the piece can be seen.
import { along } from "../../../tracks.js";

/** Between a player's view (near = 0) and a close-up (near = 1). */
const USUAL = { near: 0, elevation: 0.4, distance: 4, height: 0.95, turn: 0, follow: 0 };
const CROWDED = { shifts: [0, 0.2, -0.2, 0.4, -0.4, 0.65, -0.65, 0.9, -0.9, 1.2, -1.2, 1.5, -1.5, 1.8, -1.8], raises: [0, 0.1, 0.22, 0.36, 0.5] };

/** Keys { at, near, elevation, distance, height, turn, follow } as one track for each value. */
export function tracksOf(keys) {
  return Object.fromEntries(Object.entries(USUAL).map(([name, usual]) => {
    const said = keys.filter((key) => name in key);
    // What a key leaves out follows from the others. Only `near` and `turn` always start and end at rest.
    const own = name === "near" || name === "turn" ? keys.map((key) => [key.at, key[name] ?? usual]) : said.map((key) => [key.at, key[name]]);
    return [name, own.length ? own : [[0, usual]]];
  }));
}

export function shotAt(tracks, time, { shift = 0, raise = 0 } = {}) {
  const shot = Object.fromEntries(Object.entries(tracks).map(([name, track]) => [name, along(track, time)]));
  return { ...shot, turn: shot.turn + shift * shot.near, elevation: shot.elevation + raise * shot.near };
}

/**
 * How badly a close-up is blocked by `others`, a list of { x, z, height, radius } as seen from the piece.
 * The camera is at the angle `turn`.
 */
export function blockage({ turn, elevation, distance, height }, others) {
  const out = Math.cos(elevation) * distance;
  const [x, z, rise] = [Math.sin(turn) * out, Math.cos(turn) * out, Math.sin(elevation) * distance];
  return others.reduce((sum, other) => {
    const part = (other.x * x + other.z * z) / (out * out);
    const aside = Math.hypot(other.x - x * part, other.z - z * part);
    const atCamera = Math.hypot(other.x - x, other.z - z) < 0.75 && height + rise < other.height + 0.3 ? 2 : 0;
    if (part <= 0.05 || part >= 1 || aside > other.radius) return sum + atCamera;
    const over = other.height - (height * 0.75 + rise * part); // how far it reaches into the line of sight
    return sum + atCamera + (over > 0 ? Math.min(1, over * 3) * (1 - (aside / other.radius) * 0.5) : 0);
  }, 0);
}

/** The smallest change to a sequence of shots with which the piece is seen best. `facing` is the player's angle. */
export function clearView(tracks, duration, others, facing) {
  const samples = Array.from({ length: 11 }, (_, i) => (duration * (i + 0.5)) / 11);
  let best = { cost: Infinity };
  for (const raise of CROWDED.raises) for (const shift of CROWDED.shifts) {
    let cost = Math.abs(shift) * 0.5 + raise * 2.4;
    for (const time of samples) {
      const shot = shotAt(tracks, time, { shift, raise });
      if (shot.near > 0.5) cost += (blockage({ ...shot, turn: shot.turn + facing }, others) * shot.near * 9) / samples.length;
    }
    if (cost < best.cost) best = { shift, raise, cost };
  }
  return best;
}

export const SHOTS = {
  /** Goes through its keys and back. The player's own view is never changed. */
  camera(stage, { to }, { keys }) {
    const duration = keys.at(-1).at;
    const tracks = tracksOf(keys);
    const place = stage.placeOf(to);
    const width = stage.pieceOn(to)?.riding ? 0.32 : 0.08;
    const others = [...stage.pieces].filter(([square]) => square !== to)
      .map(([, piece]) => ({ x: piece.position.x - place.x, z: piece.position.z - place.z, height: piece.height, radius: (piece.riding ? 0.45 : 0.34) + width }));
    const clear = clearView(tracks, duration, others, stage.turn);
    // Whoever performs, performs for the camera.
    const closest = Math.max(...keys.map(({ near = 0 }) => near));
    const main = keys.find(({ near = 0 }) => near >= closest * 0.9);
    stage.vantage = stage.turn + (main.turn ?? 0) + clear.shift;
    return {
      update: (p) => stage.focus({ on: to, ...shotAt(tracks, p * duration, clear) }),
      dispose() {
        stage.vantage = null;
        stage.focus(null);
      },
    };
  },
};
