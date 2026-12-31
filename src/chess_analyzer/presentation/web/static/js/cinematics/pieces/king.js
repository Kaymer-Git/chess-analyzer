// The king: slow, upright, sure of being followed.
import { salutesOf } from "../manners.js";

export const king = {
  great: ({ manner }) => ({
    name: "The royal sword",
    duration: 3.5,
    movement: [[0.6, manner.opening], [1.35, manner.raised], [2.55, { ...manner.raised, "head.x": -0.12 }]],
    classic: [[1.3, { "body.lift": 0.16, "body.y": 0.5 }], [2.5, { "body.lift": 0.16, "body.y": -0.2 }]],
    camera: [{ at: 0 }, { at: 1.5, near: 0.79, elevation: 0.42, distance: 4.6 }, { at: 2.6, near: 0.95, elevation: 0.34, distance: 4.2 }, { at: 3.5 }],
    lighting: { dim: [[0, 0], [1.2, 0.28], [2.6, 0.28], [3.5, 0]], lamp: [[0, 0], [1.35, 4.5], [2.6, 3.8], [3.5, 0]] },
    aura: [["glow", 0.2, 3.3, { strength: 1 }], ["groundLight", 0.5, 2.9, { reach: 1.1, strength: 0.7 }]],
    particles: [["particles", 0.9, 2.4, { style: "embers", count: 46 }]],
    sign: { at: 1.25, size: 1.3 },
    sound: [
      [0.35, "drum", { pitch: 62, level: 0.5 }], [0.45, "horn", { pitch: 196, length: 0.55, level: 0.4 }], [0.45, "horn", { pitch: 293.66, length: 0.55, level: 0.3 }],
      [1.05, "draw"], [1.35, "strike", { level: 0.5 }], [1.35, "drum", { pitch: 55, level: 0.7 }],
      [1.35, "horn", { pitch: 261.63, length: 1.9, level: 0.42 }], [1.35, "horn", { pitch: 392, length: 1.9, level: 0.34 }], [1.35, "horn", { pitch: 523.25, length: 1.8, level: 0.26 }],
    ],
  }),

  brilliant: ({ manner, army }) => ({
    name: "The king commands",
    duration: 6.3,
    // He looks over his men, points along the line from one side to the other, and raises his weapon.
    movement: [
      [0.8, manner.opening], [1.7, { ...manner.pointing, "body.y": 0.45, "leftArm.x": -0.9, "leftArm.z": 0.6 }],
      [2.9, { ...manner.pointing, "body.y": -0.4, "leftArm.x": -0.9, "leftArm.z": 0.6 }], [3.9, { ...manner.raised, "body.x": -0.06 }], [5.2, manner.raised],
    ],
    classic: [[1.6, { "body.lift": 0.22, "body.y": 0.7 }], [2.9, { "body.lift": 0.22, "body.y": -0.7 }], [3.9, { "body.lift": 0.34 }], [5.2, { "body.lift": 0.3 }]],
    // Up at him from the ground, then back and up, to see the light cross the battlefield.
    camera: [
      { at: 0 }, { at: 1.6, near: 0.95, elevation: 0.12, distance: 3.7, turn: -0.3 }, { at: 3.7, near: 1, elevation: 0.1, distance: 3.4, turn: 0.25 },
      { at: 4.9, near: 0.4, elevation: 0.5, distance: 6, turn: 0.3 }, { at: 6.3 },
    ],
    lighting: { dim: [[0, 0], [1.2, 0.55], [3.7, 0.62], [4, -0.15], [4.8, 0.2], [6.3, 0]], lamp: [[0, 0], [1.6, 3], [3.7, 5], [4, 13], [4.9, 4], [6.3, 0]], reach: 9 },
    aura: [["glow", 0.4, 5.6, { strength: 1.1 }], ["shell", 1.6, 2.5, { reach: 1.5, strength: 0.8 }], ["shell", 3.9, 1.5, { reach: 4, strength: 1 }], ["shockwave", 3.95, 2, { reach: 10 }]],
    particles: [["particles", 0.8, 3.2, { style: "embers", count: 60 }], ["particles", 3.95, 1.9, { style: "burst", count: 80 }]],
    reactions: [["allies", 1.9, 3.6, { poses: salutesOf(army), radius: 4 }]],
    sign: { at: 4, size: 1.6 },
    sound: [
      [0.1, "strings", { pitch: 65.41, length: 4, level: 0.3, attack: 2.6 }], [0.9, "strings", { pitch: 98, length: 3.2, level: 0.26, attack: 2.4 }], [1.8, "strings", { pitch: 130.81, length: 2.3, level: 0.26, attack: 1.9 }],
      [1.7, "horn", { pitch: 196, length: 0.8, level: 0.3 }], [2.1, "armour"], [2.15, "drum", { pitch: 70, level: 0.5 }], [2.9, "horn", { pitch: 220, length: 0.8, level: 0.3 }],
      [2.9, "roll", { length: 1.05, level: 0.5 }], [2.9, "whoosh", { length: 1.05 }],
      [3.95, "boom", { level: 0.9 }], [3.95, manner.voice, { level: 0.8 }],
      ...[130.81, 261.63, 392, 523.25, 659.25].map((pitch, i) => [3.95, "horn", { pitch, length: 2.1, level: 0.3 - i * 0.035 }]),
      ...[130.81, 196, 329.63].map((pitch) => [3.95, "strings", { pitch, length: 2.3, level: 0.2, attack: 0.1 }]),
    ],
  }),
};
