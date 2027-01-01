// What plays for a move, as a list of cues: an effect with a start and a length in seconds.
// Great and brilliant moves have a cinematic of their own per piece, from registry.js. The
// other verdicts have a short one here. The effects are in the renderer (effects.js) and
// in sound.js.
import { cinematicFor, cuesOf } from "./registry.js";
import { SPECIAL } from "./rules.js";
import { INTENSITIES } from "./settings.js";
import { travelTime } from "./travel.js";

const cue = (effect, at, length, options = {}) => ({ effect, at, length, options });

const REMARKS = {
  best: [cue("pulse", 0, 0.9, { strength: 0.7 })],
  excellent: [cue("particles", 0, 1.1, { style: "rise", count: 22 })],
  good: [],
  inaccuracy: [cue("pulse", 0, 1.2, { beats: 2 })],
  mistake: [cue("pulse", 0, 1, { beats: 1 }), cue("particles", 0, 1, { style: "burst", count: 26 })],
  blunder: [cue("pulse", 0, 1.2, { beats: 2 }), cue("shockwave", 0, 0.9, { reach: 2.4 }), cue("shockwave", 0.2, 0.9, { reach: 1.7 })],
};

const PASSAGE = { arrive: 1.7, depart: 1.3 }; // seconds to 3D and back to 2D

/** The cues of a cinematic in 3D, with the way there and back around them. */
function asVisit(cues, { visit }) {
  const before = visit === "arrive" ? PASSAGE.arrive : 0; // otherwise the board is in 3D already
  const end = before + Math.max(...cues.map(({ at, length }) => at + length));
  return [
    ...(before ? [cue("arrive", 0, before)] : []),
    ...cues.map((item) => ({ ...item, at: item.at + before })),
    cue("depart", end, PASSAGE.depart),
  ];
}

/**
 * The cues for a move, with the player's settings applied. The event is
 * { classification, from, to, side, type, army }. The controller asks only in 3D.
 */
export function sequenceFor(event, settings) {
  const cinematic = cinematicFor(event, { is3D: true, settings });
  if (settings.reducedMotion) return cinematic ? withoutMotion(cinematic, settings) : [];
  const cues = cinematic ? cuesOf(cinematic, event) : REMARKS[event.classification] ?? []; // else the piece still moves
  const travel = travelTime(event); // before anything else
  const all = [
    ...(travel ? [cue("move", 0, travel)] : []),
    ...cues.map((item) => ({ ...item, at: item.at + travel, options: scaled(item, INTENSITIES[settings.intensity]) })),
  ].filter(({ effect }) => (effect !== "camera" || settings.camera) && (effect !== "sound" || settings.sound));
  return event.visit && all.length ? asVisit(all, event) : all;
}

/** Nothing moves or flashes: a soft light on the square, and the piece's sound. */
function withoutMotion({ duration, sound }, settings) {
  return [cue("pulse", 0, 1.6, { strength: 0.6 }), ...(settings.sound ? [cue("sound", 0, duration, { score: sound })] : [])];
}

const DARKEST = 0.72;

function scaled({ options }, intensity) {
  const result = { ...options };
  if ("strength" in options) result.strength = options.strength * intensity;
  if ("count" in options && "style" in options) result.count = Math.round(options.count * intensity);
  if (options.keys) result.keys = options.keys.map((key) => ({ ...key, near: Math.min(1, (key.near ?? 0) * intensity) }));
  if (options.dim) result.dim = options.dim.map(([at, value]) => [at, Math.min(DARKEST, value * intensity)]);
  if (options.lamp) result.lamp = options.lamp.map(([at, value]) => [at, value * intensity]);
  return result;
}
