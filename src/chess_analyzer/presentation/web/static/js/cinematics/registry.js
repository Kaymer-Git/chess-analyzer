// Which cinematic belongs to a move: by the type of piece, the verdict and the army.
//
// A cinematic is plain data, in seconds from its start:
//   name, duration    it ends when its last effect has ended
//   movement          what the piece does: [[time, pose], ...], or null if it can't move
//   advance           squares that it steps forward while the pose's `step` goes to 1
//   classic           the same for the turned pieces, which have no arms or legs
//   camera            keys { at, near, elevation, distance, height, turn, follow }, see shots.js
//   lighting          `dim` for the world and `lamp` for a light at the piece, as [[time, value], ...]
//   aura, particles, reactions   effects as [effect, start, length, options]
//   sign              when the symbol appears, and its size
//   sound             a score: [[time, instrument, options], ...], see instruments.js
import { mannerOf } from "./manners.js";
import { bishop } from "./pieces/bishop.js";
import { king } from "./pieces/king.js";
import { knight } from "./pieces/knight.js";
import { pawn } from "./pieces/pawn.js";
import { queen } from "./pieces/queen.js";
import { rook } from "./pieces/rook.js";
import { canPlaySpecial } from "./rules.js";

export const PIECES = { K: king, Q: queen, R: rook, B: bishop, N: knight, P: pawn };

/** The cinematic for { type, classification, army }, or null. `state` is { is3D, settings }: nothing plays in 2D. */
export function cinematicFor({ type, classification, army }, state) {
  if (!canPlaySpecial(state, classification)) return null;
  return PIECES[type]?.[classification]?.({ army, manner: mannerOf(army, type) }) ?? null;
}

const FULL_TURN = Math.PI * 2;

/** What the piece does, as frames for the `gesture` effect. Times are parts of the duration. */
export function framesOf({ movement, classic, duration }, army, type) {
  const keys = army === "classic" ? classic : movement;
  if (!keys) return null;
  const lasting = army === "classic" ? {} : mannerOf(army, type).lasting;
  let kept = {}; // from the first moment that a pose has it
  const frames = keys.map(([time, pose]) => {
    for (const joint of Object.keys(lasting)) if (pose[joint] === lasting[joint]) kept = lasting;
    return { at: time / duration, pose: { ...pose, ...kept } };
  });
  // After full turns, jump to the same look without them, so that nothing unwinds on the way to rest.
  const last = frames.at(-1);
  const turned = Object.keys(last.pose).filter((joint) => last.pose[joint] && last.pose[joint] % FULL_TURN === 0);
  if (!turned.length) return frames;
  return [...frames, { at: last.at + 1e-4, pose: { ...last.pose, ...Object.fromEntries(turned.map((joint) => [joint, 0])) } }];
}

/** The cinematic as cues for the controller: effects, each with a start and a length. */
export function cuesOf(cinematic, { army, type }) {
  const { duration, camera, lighting, aura, particles, reactions = [], sign, sound, advance = 0 } = cinematic;
  const frames = framesOf(cinematic, army, type);
  const cue = ([effect, at, length, options = {}]) => ({ effect, at, length, options });
  return [
    ["sound", 0, duration, { score: sound }],
    ["camera", 0, duration, { keys: camera }],
    ["lighting", 0, duration, lighting],
    ...(frames ? [["gesture", 0, duration, { frames, advance: army === "classic" ? 0 : advance, turns: type !== "R" }]] : []),
    ...aura, ...particles, ...reactions,
    ["sign", sign.at, duration - sign.at, { size: sign.size }],
  ].map(cue);
}
