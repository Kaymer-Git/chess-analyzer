// The queen: one flowing line, from the wrist to the camera.

export const queen = {
  great: ({ manner }) => ({
    name: "The flourish",
    duration: 3,
    // Across, out, and round over the head.
    movement: [
      [0.4, { "rightArm.x": -1.35, "rightArm.z": 0.6, "rightTilt.z": 0.9, "leftArm.z": 0.7, "body.y": -0.45, "head.y": 0.3 }],
      [0.85, { "rightArm.x": -1.75, "rightArm.z": -1.1, "rightTilt.z": -1.1, "leftArm.x": -0.9, "leftArm.z": 0.9, "body.y": 0.5, "head.y": -0.25 }],
      [1.35, { "rightArm.x": -2.7, "rightArm.z": -0.2, "rightTilt.z": 0.7, "leftArm.x": -1.1, "leftArm.z": 1, "body.y": 0.1, "head.x": -0.25 }],
      [2.2, { "leftArm.x": -1.05, "leftArm.z": 1.1, ...manner.raised, "body.y": 0.25 }],
    ],
    classic: [[0.5, { "body.lift": 0.14, "body.y": -0.8 }], [1.5, { "body.lift": 0.24, "body.y": Math.PI * 2 }], [2.2, { "body.lift": 0.2, "body.y": Math.PI * 2 }]],
    camera: [{ at: 0 }, { at: 0.6, near: 0.8, elevation: 0.36, distance: 4.2, follow: 0.5, turn: -0.15 }, { at: 1.4, near: 0.95, elevation: 0.24, distance: 3.9, follow: 0.6, turn: 0.2 }, { at: 2.2, near: 0.9, elevation: 0.28, distance: 4, follow: 0.35, turn: 0.25 }, { at: 3 }],
    lighting: { dim: [[0, 0], [0.8, 0.22], [2.2, 0.22], [3, 0]], lamp: [[0, 0], [0.85, 3], [1.4, 4.5], [3, 0]] },
    aura: [["glow", 0.1, 2.8, { strength: 0.9 }], ["trail", 0.3, 2.1, { strength: 1 }]],
    particles: [["particles", 0.3, 2.5, { style: "ring", count: 64 }]],
    sign: { at: 1.35, size: 1.25 },
    sound: [
      [0.35, "blade", { length: 0.5, up: true }], [0.8, "blade", { length: 0.45 }], [0.85, "strike", { level: 0.55 }], [1.15, "blade", { length: 0.4, up: true }], [1.4, "strike", { level: 0.8, pitch: 1480 }],
      ...[783.99, 987.77, 1174.66, 1567.98].map((pitch, i) => [1.4 + i * 0.09, "chime", { pitch, level: 0.13 }]),
      [1.4, "strings", { pitch: 392, length: 1.5, level: 0.16, attack: 0.15 }], [1.4, "strings", { pitch: 587.33, length: 1.5, level: 0.12, attack: 0.15 }],
    ],
  }),

  brilliant: ({ manner }) => ({
    name: "The battlefield is hers",
    duration: 5.6,
    // She gathers the battlefield with both arms, turns it, and lets go.
    movement: [
      [0.7, { "rightArm.x": -1.3, "rightArm.z": -1.2, "leftArm.x": -1.3, "leftArm.z": 1.2, "body.x": 0.08, "head.x": 0.12 }],
      [1.5, { ...manner.opening, "body.x": 0.12 }],
      [2.3, { "rightArm.x": -1.9, "rightArm.z": 0.35, "leftArm.x": -1.9, "leftArm.z": -0.35, "body.y": -0.5, "body.x": -0.02 }],
      [3.05, { "rightArm.x": -1.5, "rightArm.z": 0.55, "rightTilt.z": 0.6, "leftArm.x": -1.5, "leftArm.z": -0.6, "body.y": 0.35, "body.x": 0.14, "head.x": 0.18 }],
      [3.4, { "rightArm.x": -2.5, "rightArm.z": -0.95, "leftArm.x": -2.3, "leftArm.z": 1, "body.x": -0.12, "head.x": -0.38 }],
      [4.7, { "rightArm.x": -2.35, "rightArm.z": -1, "leftArm.x": -2, "leftArm.z": 1.05, "body.x": -0.08, "head.x": -0.25 }],
    ],
    classic: [[1.2, { "body.lift": 0.2, "body.y": Math.PI }], [3, { "body.lift": 0.42, "body.y": Math.PI * 4 }], [4.6, { "body.lift": 0.36, "body.y": Math.PI * 4 }]],
    // Once around her.
    camera: [
      { at: 0 }, { at: 0.9, near: 0.85, elevation: 0.38, distance: 4.3, turn: 0.45 }, { at: 3.3, near: 1, elevation: 0.3, distance: 3.9, turn: 3.9 },
      { at: 4.7, near: 0.8, elevation: 0.36, distance: 4.4, turn: 5.95 }, { at: 5.6, turn: Math.PI * 2 },
    ],
    lighting: { dim: [[0, 0], [0.9, 0.5], [3.2, 0.62], [3.45, -0.3], [4.1, 0.3], [5.6, 0]], lamp: [[0, 0], [1, 3], [3.2, 5], [3.45, 18], [4.1, 5], [5.6, 0]], reach: 8 },
    aura: [["glow", 0.3, 5, { strength: 1.15 }], ["ribbons", 0.6, 3.1, { turns: 1.5, climb: 0.7, radius: 0.55, count: 3 }], ["flare", 3.35, 1.2, { size: 3 }], ["groundLight", 3.35, 1.9, { reach: 2.6, strength: 0.9 }]],
    particles: [["particles", 0.5, 2.9, { style: "swirl", count: 90 }], ["particles", 3.4, 1.9, { style: "burst", count: 120 }]],
    sign: { at: 3.45, size: 1.6 },
    sound: [
      ...[293.66, 349.23, 440, 523.25, 587.33, 698.46, 880].map((pitch, i) => [0.5 + i * 0.36, "chime", { pitch, level: 0.1 }]),
      [0.2, "strings", { pitch: 146.83, length: 3.3, level: 0.22, attack: 2 }], [1, "strings", { pitch: 220, length: 2.5, level: 0.2, attack: 2 }], [1.8, "strings", { pitch: 349.23, length: 1.7, level: 0.18, attack: 1.4 }],
      [0.6, "blade", { length: 0.9 }], [2.1, "blade", { length: 0.8, up: true }], [2.3, "whoosh", { length: 1.1 }],
      [3.4, "boom", { level: 0.8, pitch: 110 }], [3.4, "strike", { level: 0.7 }], [3.4, manner.voice, { level: 0.7 }],
      ...[146.83, 293.66, 369.99, 440, 587.33, 880].map((pitch, i) => [3.4, "strings", { pitch, length: 2.1, level: 0.22 - i * 0.02, attack: 0.03 }]),
      ...[1174.66, 1479.98, 1760].map((pitch, i) => [3.55 + i * 0.11, "chime", { pitch, level: 0.08 }]),
    ],
  }),
};
