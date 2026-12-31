// What plays for each verdict: a list of cues, each an effect with a start and a length in
// seconds. To add an animation, add a cue or a sequence here. The effects are in the
// renderer (effects.js) and in sound.js.
import { gestureFor } from "./gestures.js";
import { SPECIAL } from "./rules.js";
import { INTENSITIES } from "./settings.js";
import { travelTime } from "./travel.js";

const SILVER = "#e8f1ff";

const SEQUENCES = {
  best: () => [cue("pulse", 0, 0.9, { strength: 0.7 })],
  excellent: () => [cue("particles", 0, 1.1, { style: "rise", count: 22 })],
  good: () => [],
  inaccuracy: () => [cue("pulse", 0, 1.2, { beats: 2 })],
  mistake: () => [cue("pulse", 0, 1, { beats: 1 }), cue("particles", 0, 1, { style: "burst", count: 26 })],
  blunder: () => [cue("pulse", 0, 1.2, { beats: 2 }), cue("shockwave", 0, 0.9, { reach: 2.4 }), cue("shockwave", 0.2, 0.9, { reach: 1.7 })],

  great: (event) => [
    cue("sound", 0, 2, { name: "great" }),
    cue("camera", 0, 2, { closeness: 0.5, attack: 0.35, release: 0.35 }),
    cue("glow", 0, 2, { strength: 1.2 }),
    cue("particles", 0.1, 1.8, { style: "rise", count: 80 }),
    cue("sign", 0.15, 1.75, { size: 1.35 }),
    ...heroics(event, 0.1, 1.8, 0.8),
  ],

  brilliant: (event) => [
    cue("sound", 0, 4, { name: "brilliant" }),
    // Discovery
    cue("dim", 0, 4, { amount: 0.62 }),
    cue("glow", 0, 3.9, { strength: 1.25 }),
    cue("particles", 0.1, 2.3, { style: "swirl", count: 110 }),
    cue("sign", 0.4, 3.3, { size: 1.75 }),
    // Heroic moment
    cue("camera", 0.35, 3.6, { closeness: 0.86, orbit: 0.9, attack: 0.3, release: 0.24 }),
    ...heroics(event, 0.8, 2.4, 1.3),
    // The battlefield reacts
    cue("shockwave", 2, 1.2, { reach: 5.2 }),
    cue("shockwave", 2.2, 1.1, { reach: 3.6 }),
    cue("allies", 2.05, 1.2),
    cue("particles", 2, 1.8, { style: "burst", count: 140, accent: SILVER }),
  ],
};

/** What the piece itself does. */
function heroics({ army, type, classification }, at, length, strength) {
  const frames = gestureFor(army, type, classification);
  return [
    ...(frames ? [cue("gesture", at, length, { frames })] : []),
    ...(type === "R" ? [cue("beacon", at, length, { strength, pulses: classification === "brilliant" ? 4 : 1 })] : []),
    ...(type === "B" ? [cue("staffLight", at, length, { strength })] : []),
  ];
}

const cue = (effect, at, length, options = {}) => ({ effect, at, length, options });

/**
 * The cues for a move, with the player's settings applied.
 * The event is { classification, from, to, side, type, army }.
 */
export function sequenceFor(event, settings) {
  const { classification } = event;
  const wanted = !SPECIAL.includes(classification) || settings[classification];
  if (settings.reducedMotion) return wanted ? withoutMotion(event, settings) : [];
  const cues = wanted ? SEQUENCES[classification](event) : []; // the piece still moves
  const travel = travelTime(event); // before anything else
  return [
    ...(travel ? [cue("move", 0, travel)] : []),
    ...cues.map((item) => ({ ...item, at: item.at + travel, options: scaled(item, INTENSITIES[settings.intensity]) })),
  ].filter(({ effect }) => (effect !== "camera" || settings.camera) && (effect !== "sound" || settings.sound));
}

/** Nothing moves or flashes: the symbol appears, with a soft light on the square. */
function withoutMotion({ classification }, { sound }) {
  if (!SPECIAL.includes(classification)) return [];
  return [
    cue("pulse", 0, 1.6, { strength: 0.6 }),
    ...(sound ? [cue("sound", 0, 1.6, { name: classification })] : []),
  ];
}

function scaled({ options }, intensity) {
  const result = { ...options };
  for (const name of ["strength", "amount", "closeness"]) {
    if (name in options) result[name] = options[name] * (name === "strength" ? intensity : Math.min(1.15, intensity));
  }
  if ("count" in options) result.count = Math.round(options.count * intensity);
  return result;
}
