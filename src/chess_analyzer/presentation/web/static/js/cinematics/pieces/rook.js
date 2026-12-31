// The rook: a fortress can't gesture, so it answers with light and weight.

export const rook = {
  great: ({ manner }) => ({
    name: "The watch fires are lit",
    duration: 3.3,
    movement: null,
    classic: [[1.1, { "body.lift": 0.12 }], [1.35, { "body.lift": 0 }]],
    camera: [{ at: 0 }, { at: 1.3, near: 0.78, elevation: 0.38, distance: 4.4, height: 0.6 }, { at: 2.4, near: 0.95, elevation: 0.26, distance: 3.6, height: 0.6, turn: 0.12 }, { at: 3.3 }],
    lighting: { dim: [[0, 0], [1, 0.4], [2.4, 0.4], [3.3, 0]], lamp: [[0, 0], [1.4, 2.6], [2.4, 2.4], [3.3, 0]], height: 0.4 },
    aura: [["glow", 0.2, 3, { strength: 0.35 }], ["fortress", 0.25, 3, { windows: 1, veins: 0 }], ["groundLight", 0.8, 2.4, { reach: 1.2, strength: 0.65 }]],
    particles: [["particles", 1, 2.2, { style: "embers", count: 30 }]],
    sign: { at: 1.25, size: 1.25 },
    sound: [
      [0.1, "stone", { length: 1.1, level: 0.5 }], [1.2, "drum", { pitch: 46, level: 0.9 }], [1.22, "strike", { pitch: 330, level: 0.5 }],
      [1.25, "horn", { pitch: 130.81, length: 1.7, level: 0.34 }], [1.25, "horn", { pitch: 196, length: 1.7, level: 0.24 }], [1.6, manner.voice, { level: 0.35 }],
    ],
  }),

  brilliant: ({ manner }) => ({
    name: "The fortress wakes",
    duration: 6,
    movement: null,
    classic: [[1.4, { "body.lift": 0.3, "body.y": 0.4 }], [3, { "body.lift": 0.42, "body.y": -0.2 }], [3.35, { "body.lift": 0 }]],
    // A crane shot: from the gate up along the walls, as the light climbs them.
    camera: [
      { at: 0 }, { at: 1.1, near: 0.95, elevation: 0.13, distance: 3.1, height: 0.4, turn: -0.35 }, { at: 3.1, near: 1, elevation: 0.3, distance: 3.3, height: 0.85, turn: 0.2 },
      { at: 3.9, near: 0.6, elevation: 0.62, distance: 5.6, height: 0.5, turn: 0.35 }, { at: 4.8, near: 0.5, elevation: 0.66, distance: 6, height: 0.4, turn: 0.4 }, { at: 6 },
    ],
    lighting: { dim: [[0, 0], [0.9, 0.6], [3.1, 0.64], [3.4, 0], [4.4, 0.3], [6, 0]], lamp: [[0, 0], [1, 1.5], [3.1, 5], [3.4, 14], [4.4, 5], [6, 0]], height: 0.5, reach: 8 },
    aura: [
      ["glow", 0.3, 5.4, { strength: 0.45 }], ["fortress", 0.3, 5.5, { windows: 1.3, veins: 1.2, climbs: 3 }], ["tremor", 0.6, 3, { strength: 1 }],
      ["shockwave", 3.35, 1.7, { reach: 5.5 }], ["shockwave", 3.6, 1.6, { reach: 3.6 }], ["groundLight", 3.3, 2.3, { reach: 2.2, strength: 0.8 }],
    ],
    particles: [["particles", 0.9, 2.5, { style: "dust", count: 50, accent: "#a89a86" }], ["particles", 3.35, 1.9, { style: "ground", count: 120, accent: "#c9bda8" }]],
    sign: { at: 3.45, size: 1.55 },
    sound: [
      [0.1, "rumble", { length: 3.5, level: 0.8 }], [0.5, "stone", { length: 1.3, level: 0.5 }], [1.9, "stone", { length: 1.3, level: 0.6 }],
      [0.4, "strings", { pitch: 55, length: 3.2, level: 0.32, attack: 2.4 }], [1.8, "strings", { pitch: 82.41, length: 1.8, level: 0.26, attack: 1.4 }],
      [3.35, "boom", { level: 1.1, pitch: 72 }], [3.37, "drum", { pitch: 40, level: 0.8 }], [3.35, "strike", { pitch: 260, level: 0.6 }], [3.4, manner.voice, { level: 0.5 }],
      ...[82.41, 123.47, 164.81, 246.94].map((pitch) => [3.35, "horn", { pitch, length: 2.3, level: 0.24 }]), [3.9, "rumble", { length: 1.9, level: 0.4 }],
    ],
  }),
};
