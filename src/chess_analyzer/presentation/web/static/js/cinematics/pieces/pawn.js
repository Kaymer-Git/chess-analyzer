// The pawn: nobody expected it, least of all the pawn.
import { raisedOf } from "../manners.js";

export const pawn = {
  great: ({ manner }) => ({
    name: "Shield and spear",
    duration: 2.4,
    movement: [[0.35, { ...manner.opening, "body.x": 0.1 }], [0.8, { ...manner.raised, "body.lift": 0.03 }], [1.6, manner.raised]],
    classic: [[0.35, { "body.lift": 0.2 }], [0.65, { "body.lift": 0 }], [1, { "body.lift": 0.12 }], [1.3, { "body.lift": 0 }]],
    camera: [{ at: 0 }, { at: 0.9, near: 0.72, elevation: 0.48, distance: 5 }, { at: 1.6, near: 0.78, elevation: 0.45, distance: 4.8 }, { at: 2.4 }],
    lighting: { dim: [[0, 0], [0.6, 0.16], [1.6, 0.16], [2.4, 0]], lamp: [[0, 0], [0.8, 4], [1.6, 3], [2.4, 0]] },
    aura: [["glow", 0.1, 2.2, { strength: 0.95 }], ["groundLight", 0.5, 1.8, { reach: 0.9, strength: 0.6 }]],
    particles: [["particles", 0.7, 1.5, { style: "rise", count: 34 }]],
    sign: { at: 0.8, size: 1.15 },
    sound: [
      [0.08, "step"], [0.32, "shield"], [0.55, "step"], [0.8, "shield", { level: 0.9 }], [0.8, "drum", { pitch: 72, level: 0.5 }],
      [0.82, "horn", { pitch: 392, length: 0.2, level: 0.3 }], [1.02, "horn", { pitch: 523.25, length: 1.1, level: 0.36 }],
    ],
  }),

  brilliant: ({ manner, army }) => ({
    name: "One of us",
    duration: 5.2,
    // A step out of the line, a breath, and three times up, louder each time.
    movement: [
      [0.2, { step: 0 }], [1.05, { step: 1, "head.x": 0.05 }], [1.5, { ...manner.opening, step: 1, "body.x": 0.1 }], [1.9, { ...manner.raised, step: 1 }],
      [2.2, { ...manner.raised, step: 1, "rightArm.x": -1.8 }], [2.5, { ...manner.raised, step: 1 }], [2.8, { ...manner.raised, step: 1, "rightArm.x": -1.7, "body.x": 0.06 }],
      [3.15, { ...manner.raised, step: 1, "rightArm.x": -2.9, "leftArm.x": -2, "leftArm.z": 0.6, "body.x": -0.1, "head.x": -0.35 }], [4.3, { ...manner.raised, step: 1, "leftArm.x": -1.8, "leftArm.z": 0.6, "body.x": -0.06 }],
    ],
    advance: 0.26,
    classic: [[0.8, { "body.lift": 0.14 }], [1.1, { "body.lift": 0 }], [1.9, { "body.lift": 0.24 }], [2.2, { "body.lift": 0 }], [2.5, { "body.lift": 0.3 }], [2.8, { "body.lift": 0 }], [3.15, { "body.lift": 0.42, "body.y": Math.PI * 2 }], [4.2, { "body.lift": 0.34, "body.y": Math.PI * 2 }]],
    // At eye level with a small man, and at the end the whole army is in the picture.
    camera: [
      { at: 0 }, { at: 1, near: 0.95, elevation: 0.2, distance: 3.4, height: 0.7, turn: 0.35 }, { at: 2.6, near: 1, elevation: 0.14, distance: 3, height: 0.8, turn: 0.1 },
      { at: 3.4, near: 0.7, elevation: 0.32, distance: 4.6, height: 0.8, turn: -0.05 }, { at: 4.3, near: 0.5, elevation: 0.46, distance: 5.6, height: 0.7, turn: -0.15 }, { at: 5.2 },
    ],
    lighting: { dim: [[0, 0], [1, 0.5], [2.9, 0.5], [3.2, -0.2], [4.2, 0.1], [5.2, 0]], lamp: [[0, 0], [1.9, 3], [2.5, 4.5], [3.2, 12], [4.2, 4], [5.2, 0]], reach: 9 },
    aura: [["glow", 0.6, 4.4, { strength: 1.15 }], ["ribbons", 1.4, 1.9, { turns: 1, climb: 0.9, radius: 0.38, count: 2 }], ["shell", 3.15, 1.4, { reach: 2.6, strength: 0.9 }], ["shockwave", 3.15, 1.8, { reach: 7.5 }]],
    particles: [["particles", 0.9, 2.3, { style: "gather", count: 60 }], ["particles", 3.15, 2, { style: "fountain", count: 110, accent: "#ffe2a0" }]],
    reactions: [["allies", 1.95, 3, { poses: raisedOf(army), radius: 3.4, beats: 3 }]],
    sign: { at: 3.2, size: 1.7 },
    sound: [
      ...[0.3, 0.62, 0.95].map((at) => [at, "step", { level: 0.7 }]), [0.3, "drum", { pitch: 80, level: 0.35 }], [0.62, "drum", { pitch: 80, level: 0.35 }], [0.95, "drum", { pitch: 66, level: 0.5 }],
      [0.4, "strings", { pitch: 98, length: 2.8, level: 0.2, attack: 2.2 }],
      ...[1.9, 2.5, 3.15].flatMap((at, i) => [[at, "shield", { level: 0.6 + i * 0.15 }], [at, "drum", { pitch: 66 - i * 6, level: 0.5 + i * 0.2 }], [at + 0.06, "shield", { level: 0.35 }], [at + 0.13, "shield", { level: 0.25 }]]),
      [1.9, "horn", { pitch: 392, length: 0.45, level: 0.28 }], [2.5, "horn", { pitch: 523.25, length: 0.5, level: 0.32 }], [2.3, "whoosh", { length: 0.85, level: 0.16 }], [3.15, "boom", { level: 0.7 }], [3.2, manner.voice, { level: 0.6 }],
      ...[196, 392, 523.25, 659.25, 783.99].map((pitch, i) => [3.15, "horn", { pitch, length: 0.55, level: 0.28 - i * 0.02 }]),
      ...[261.63, 392, 659.25, 783.99, 1046.5].map((pitch, i) => [3.75, "horn", { pitch, length: 1.4, level: 0.3 - i * 0.025 }]),
      ...[1567.98, 2093, 2637].map((pitch, i) => [3.8 + i * 0.1, "chime", { pitch, level: 0.07 }]),
    ],
  }),
};
