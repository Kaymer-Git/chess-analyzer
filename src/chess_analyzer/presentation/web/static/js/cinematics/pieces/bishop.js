// The bishop: quiet. Everything comes to the staff, or leaves from it.

export const bishop = {
  great: ({ manner }) => ({
    name: "The blessing",
    duration: 3.4,
    movement: [
      [0.7, { ...manner.salute, "body.x": 0.16, "head.x": 0.25 }],
      [1.6, { ...manner.raised, "leftArm.x": -1.35, "leftArm.z": 0.35, "head.x": -0.2 }],
      [2.5, { ...manner.raised, "leftArm.x": -1.5, "leftArm.z": 0.55, "head.x": -0.14 }],
    ],
    classic: [[0.7, { "mount.x": 0.16 }], [1.6, { "body.lift": 0.18, "mount.x": 0 }], [2.5, { "body.lift": 0.16 }]],
    camera: [{ at: 0 }, { at: 1.5, near: 0.79, elevation: 0.36, distance: 4.6, height: 1.05, turn: 0.3 }, { at: 2.5, near: 0.9, elevation: 0.3, distance: 4.2, height: 1.1, turn: 0.45 }, { at: 3.4 }],
    lighting: { dim: [[0, 0], [1.4, 0.34], [2.5, 0.34], [3.4, 0]], lamp: [[0, 0], [1.6, 3.4], [2.5, 3], [3.4, 0]], height: 1.5 },
    aura: [["glow", 0.5, 2.8, { strength: 0.55 }], ["staffLight", 0.9, 2.4, { strength: 0.7 }]],
    particles: [["particles", 0.3, 2.6, { style: "gather", count: 60 }]],
    sign: { at: 1.65, size: 1.2 },
    sound: [
      ...[523.25, 659.25, 783.99, 1046.5].map((pitch, i) => [0.35 + i * 0.32, "chime", { pitch, level: 0.13 }]),
      [0.5, "choir", { pitch: 261.63, length: 2.8, level: 0.2, attack: 1 }], [0.9, "choir", { pitch: 392, length: 2.4, level: 0.15, attack: 0.9 }],
      [1.6, "bell", { pitch: 523.25, level: 0.35, length: 1.9 }],
    ],
  }),

  brilliant: ({ manner }) => ({
    name: "The revelation",
    duration: 6.2,
    // A long bow over the staff, and then it goes up, all at once.
    movement: [
      [1.1, { ...manner.salute, "rightArm.x": -1, "leftArm.x": -1.35, "leftArm.z": -0.35, "body.x": 0.3, "head.x": 0.35 }],
      [1.9, { ...manner.salute, "rightArm.x": -1, "leftArm.x": -1.4, "leftArm.z": -0.35, "body.x": 0.3, "head.x": 0.35 }],
      [2.6, { ...manner.raised, "rightArm.x": -2.75, "leftArm.x": -2, "leftArm.z": 0.9, "body.x": -0.1, "head.x": -0.42 }],
      [5, { ...manner.raised, "rightArm.x": -2.7, "leftArm.x": -2.15, "leftArm.z": 0.8, "body.x": -0.07, "head.x": -0.36 }],
    ],
    classic: [[1.1, { "mount.x": 0.24 }], [1.9, { "mount.x": 0.24 }], [2.7, { "body.lift": 0.4, "body.y": Math.PI }], [5, { "body.lift": 0.36, "body.y": Math.PI * 2 }]],
    // A slow half circle.
    camera: [
      { at: 0 }, { at: 1.5, near: 0.9, elevation: 0.3, distance: 3.9, height: 0.9, turn: -0.75 }, { at: 2.7, near: 0.95, elevation: 0.2, distance: 4.1, height: 1.15, turn: -0.2 },
      { at: 4.9, near: 0.9, elevation: 0.26, distance: 4.7, height: 1.2, turn: 0.8 }, { at: 6.2 },
    ],
    lighting: { dim: [[0, 0], [1.5, 0.62], [2.5, 0.6], [4.8, 0.45], [6.2, 0]], lamp: [[0, 0], [1.5, 1.2], [2.6, 9], [4.8, 8], [6.2, 0]], height: 2, reach: 11 },
    aura: [
      ["glow", 1, 4.8, { strength: 0.9 }], ["staffLight", 0.8, 5, { strength: 1.3 }], ["ribbons", 2.2, 3.4, { turns: 2.5, climb: 2.4, radius: 0.42, count: 2 }],
      ["groundLight", 2.5, 3.5, { reach: 4.2, strength: 0.55 }],
    ],
    particles: [["particles", 0.5, 2.2, { style: "gather", count: 70 }], ["particles", 2.4, 3.4, { style: "column", count: 110 }]],
    sign: { at: 2.8, size: 1.5 },
    sound: [
      [0.2, "choir", { pitch: 130.81, length: 5.6, level: 0.2, attack: 2 }], [0.8, "bell", { pitch: 196, level: 0.3, length: 2.4 }],
      [1.5, "whoosh", { length: 1.1, level: 0.14 }], [2.6, "bell", { pitch: 130.81, level: 0.6, length: 3.6 }], [2.6, manner.voice, { level: 0.55 }],
      ...[261.63, 329.63, 392, 493.88].map((pitch, i) => [2.6 + i * 0.12, "choir", { pitch, length: 3.4, level: 0.17, attack: 0.5 }]),
      ...[1046.5, 1318.5, 1567.98, 1975.5, 2093].map((pitch, i) => [2.8 + i * 0.3, "chime", { pitch, level: 0.09 }]), [4.3, "bell", { pitch: 196, level: 0.25, length: 1.9 }],
    ],
  }),
};
