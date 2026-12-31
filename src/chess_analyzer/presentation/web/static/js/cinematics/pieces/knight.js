// The knight: a horse first. Hooves, weight, and steel over it.

export const knight = {
  great: ({ manner }) => ({
    name: "The proud step",
    duration: 3.5,
    movement: [
      [0.25, { step: 0, "mount.x": -0.05 }], [1.25, { step: 1, "rightArm.x": -1.2 }], [1.75, { ...manner.raised, step: 1, "mount.x": -0.1, "body.y": 0.12 }],
      [2.6, { ...manner.raised, step: 1 }],
    ],
    advance: 0.24,
    classic: [[0.8, { "mount.x": -0.2, "body.lift": 0.1 }], [1.3, { "mount.x": 0 }], [1.75, { "mount.x": -0.24, "body.lift": 0.1 }], [2.5, { "mount.x": -0.18, "body.lift": 0.08 }]],
    // Alongside, and closing in.
    camera: [{ at: 0 }, { at: 1.1, near: 0.69, elevation: 0.32, distance: 4.6, turn: 0.4 }, { at: 1.9, near: 0.94, elevation: 0.2, distance: 3.9, turn: 0.2 }, { at: 2.6, near: 0.95, elevation: 0.2, distance: 3.7, turn: 0.12 }, { at: 3.5 }],
    lighting: { dim: [[0, 0], [1.2, 0.24], [2.6, 0.24], [3.5, 0]], lamp: [[0, 0], [1.75, 4.2], [2.6, 3.4], [3.5, 0]] },
    aura: [["glow", 0.8, 2.6, { strength: 0.9 }]],
    particles: [["particles", 0.3, 1.3, { style: "ground", count: 26, accent: "#cdbb98" }], ["particles", 1.3, 2, { style: "embers", count: 50 }]],
    sign: { at: 1.75, size: 1.3 },
    sound: [
      ...[0.4, 0.68, 0.96, 1.24].map((at, i) => [at, "hoof", { level: 0.6 + (i % 2) * 0.15 }]), [0.5, "armour"], [1.05, "armour"], [1.4, "snort"],
      [1.5, "draw"], [1.75, "strike", { level: 0.8 }], [1.75, "horn", { pitch: 293.66, length: 1.4, level: 0.34 }], [1.75, "horn", { pitch: 440, length: 1.4, level: 0.28 }], [1.75, "drum", { pitch: 60, level: 0.6 }],
    ],
  }),

  brilliant: ({ manner }) => ({
    name: "The horse rears",
    duration: 6.6,
    // It gathers itself, rises, strikes at the air, and comes down like a hammer.
    movement: [
      [0.8, { "mount.x": 0.07, "body.x": 0.12, "head.x": 0.1 }], [1.7, { ...manner.raised, "mount.x": -0.62 }], [2.3, { ...manner.raised, "mount.x": -0.5 }],
      [2.95, { ...manner.raised, "mount.x": -0.66, "body.x": -0.06 }], [3.35, { ...manner.raised, "mount.x": -0.6 }], [3.75, { ...manner.pointing, "mount.x": 0.05, "body.x": 0.1 }],
      [4.6, { ...manner.raised, "mount.x": 0 }], [5.6, { ...manner.raised, "mount.x": -0.04 }],
    ],
    classic: [[0.8, { "mount.x": 0.08 }], [1.7, { "mount.x": -0.5, "body.lift": 0.2 }], [3.35, { "mount.x": -0.56, "body.lift": 0.24 }], [3.75, { "mount.x": 0.05, "body.lift": 0 }]],
    // From the ground, under the hooves.
    camera: [
      { at: 0 }, { at: 1.5, near: 0.95, elevation: 0.09, distance: 3.9, height: 0.95, turn: -0.5 }, { at: 3.3, near: 1, elevation: 0.07, distance: 3.5, height: 1.05, turn: -0.25 },
      { at: 3.95, near: 0.85, elevation: 0.16, distance: 4.2, height: 0.75, turn: -0.15 }, { at: 5.3, near: 0.65, elevation: 0.34, distance: 5, height: 0.8, turn: 0.15 }, { at: 6.6 },
    ],
    lighting: { dim: [[0, 0], [1.2, 0.55], [3.6, 0.62], [3.85, -0.1], [4.7, 0.3], [6.6, 0]], lamp: [[0, 0], [1.7, 5], [3.5, 5], [3.8, 15], [4.7, 5], [6.6, 0]], reach: 8 },
    aura: [["glow", 0.5, 5.8, { strength: 1.1 }], ["ribbons", 1.1, 2.8, { turns: 1, climb: 1.2, radius: 0.72, count: 3 }], ["shockwave", 3.75, 1.7, { reach: 6 }], ["tremor", 3.72, 0.6, { strength: 0.8, others: true }]],
    particles: [["particles", 0.9, 2.8, { style: "swirl", count: 80 }], ["particles", 3.75, 1.7, { style: "ground", count: 130, accent: "#cdbb98" }]],
    sign: { at: 3.95, size: 1.6 },
    sound: [
      [0.35, "hoof", { level: 0.6 }], [0.6, "hoof", { level: 0.7 }], [0.75, "snort"], [0.9, "strings", { pitch: 73.42, length: 2.9, level: 0.3, attack: 2 }], [1.1, "draw"], [1.45, "neigh"],
      [1.5, "armour"], [1.7, "strike", { level: 0.6 }], [2.2, "strings", { pitch: 110, length: 1.6, level: 0.24, attack: 1.2 }], [2.4, "armour"], [2.6, "whoosh", { length: 1.15 }], [2.7, "roll", { length: 1, level: 0.45 }],
      [3.72, "hoof", { level: 1 }], [3.78, "hoof", { level: 1 }], [3.75, "boom", { level: 1 }], [3.75, "strike", { level: 0.9 }], [3.8, manner.voice, { level: 0.6 }],
      ...[146.83, 220, 293.66, 440, 587.33].map((pitch, i) => [3.78, "horn", { pitch, length: 2.4, level: 0.3 - i * 0.035 }]), [4.6, "armour"],
    ],
  }),
};
