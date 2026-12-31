// How each army handles its weapons, as plain poses of named joints (listed as REST in
// renderers/three/miniature.js). The pieces' own cinematics (pieces/*.js) are written with
// these, so the same scene looks different with a Roman spear than with a katana.

/** What each soldier holds in the right hand. */
const HOLDS = {
  medieval: { P: "spear", N: "sword", B: "staff", Q: "scepter", K: "sword" },
  rome: { P: "spear", N: "spear", B: "staff", Q: "scepter", K: "sword" },
  japan: { P: "spear", N: "katana", B: "staff", Q: "fan", K: "katana" },
  china: { P: "spear", N: "spear", B: "staff", Q: "fan", K: "sword" },
  egypt: { P: "spear", N: "sword", B: "staff", Q: "scepter", K: "sword" },
  fantasy: { P: "axe", N: "sword", B: "staff", Q: "staff", K: "axe" },
};

/** High over the head, as suits its length and weight. */
const RAISED = {
  sword: { "rightArm.x": -2.9, "rightArm.z": -0.1, "rightTilt.x": 0 },
  katana: { "rightArm.x": -2.75, "rightArm.z": 0.12, "rightTilt.x": -0.7, "leftArm.x": -1.35, "leftArm.z": -0.1 }, // the blade sloping back over the head, the other hand before the chest
  spear: { "rightArm.x": -2.5, "rightArm.z": -0.3, "rightTilt.x": 0.12 },
  axe: { "rightArm.x": -2.8, "rightArm.z": -0.35, "rightTilt.x": -0.15, "rightTilt.z": 0.25 },
  staff: { "rightArm.x": -2.3, "rightArm.z": -0.2, "rightTilt.x": 0.05 },
  scepter: { "rightArm.x": -2.6, "rightArm.z": -0.35, "rightTilt.z": 0.15 },
  fan: { "rightArm.x": -2.35, "rightArm.z": -0.7, "rightTilt.z": 0.55 },
};

/** Pointed at the enemy. A long spear is lowered less, or it would sweep the neighbours off the board. */
const LEVEL = { sword: 1.35, katana: 1.3, spear: 0.65, axe: 1, staff: 0.4, scepter: 1.1, fan: 0.9 };

const TURN = Math.PI * 2;
const ARMIES = {
  medieval: {
    // The blade upright before the face, a knight's salute.
    opening: { "rightArm.x": -1.7, "rightArm.z": 0.45, "leftArm.x": -0.4, "head.x": 0.15 },
    salute: { "rightArm.x": -1.7, "rightArm.z": 0.42, "head.x": 0.18 },
    accent: { "leftArm.x": -0.95, "leftArm.z": 0.45 },
    voice: "bell",
  },
  rome: {
    // Shield forward, weapon drawn back.
    opening: { "leftArm.x": -1.75, "leftArm.z": 0.1, "rightArm.x": 0.4, "rightTilt.x": 0.8, "body.y": -0.25 },
    salute: { "rightArm.x": -1.95, "rightArm.z": -0.2, "leftArm.x": -0.95, "head.x": -0.1 },
    accent: { "rightTilt.x": 0.4, "leftArm.x": -1.35, "leftArm.z": 0.15 },
    voice: "buccina",
  },
  japan: {
    // A bow, with the weapon held level.
    opening: { "rightArm.x": -1.5, "rightTilt.z": 1.2, "leftArm.x": -1.4, "leftArm.z": -0.35, "body.x": 0.3, "head.x": 0.25 },
    salute: { "body.x": 0.34, "head.x": 0.28, "rightArm.x": -0.95, "leftArm.x": -1 },
    accent: { "body.x": -0.05 },
    voice: "taiko",
  },
  china: {
    // The weapon whirls once around.
    opening: { "rightArm.x": -1.6, "rightArm.z": -0.5, "rightTilt.z": TURN, "leftArm.x": -1.5, "body.y": 0.35 },
    lasting: { "rightTilt.z": TURN }, // or it would whirl back
    // The fist against the palm before the chest.
    salute: { "rightArm.x": -1.45, "rightArm.z": 0.4, "leftArm.x": -1.45, "leftArm.z": -0.4, "body.x": 0.14, "head.x": 0.12 },
    accent: { "leftArm.x": -1.5, "leftArm.z": 0.75, "body.y": 0.2 },
    voice: "gong",
  },
  egypt: {
    // Arms crossed over the chest, like a pharaoh.
    opening: { "rightArm.x": -1.15, "rightArm.z": 0.75, "leftArm.x": -1.15, "leftArm.z": -0.75, "head.x": -0.1 },
    salute: { "rightArm.x": -1.15, "rightArm.z": 0.6, "leftArm.x": -1.1, "leftArm.z": -0.6, "head.x": 0.2 },
    accent: { "leftArm.x": -1.7, "leftArm.z": 0.1 },
    voice: "sistrum",
  },
  fantasy: {
    // Arms spread wide, breathing in power.
    opening: { "rightArm.x": -1.2, "rightArm.z": -1.2, "leftArm.x": -1.2, "leftArm.z": 1.2, "head.x": -0.35, "body.x": -0.08 },
    salute: { "rightArm.x": -1.9, "rightArm.z": -0.7, "leftArm.x": -1.2, "leftArm.z": 0.8, "head.x": -0.2 },
    accent: { "leftArm.x": -1.2, "leftArm.z": 1.1 },
    voice: "shimmer",
  },
};

/** An army's way for one type of piece: poses to open with, to greet, to raise and to point. */
export function mannerOf(armyId, type) {
  const army = ARMIES[armyId] ?? ARMIES.medieval;
  const weapon = (HOLDS[armyId] ?? HOLDS.medieval)[type];
  return {
    weapon,
    voice: ARMIES[armyId]?.voice ?? "wood",
    opening: army.opening,
    salute: army.salute,
    lasting: army.lasting ?? {},
    raised: { ...army.accent, ...RAISED[weapon], ...(armyId === "rome" && weapon !== "staff" && { "rightTilt.x": 0.35 }), "head.x": -0.25 },
    pointing: { ...army.accent, "rightArm.x": -1.6, "rightArm.z": -0.12, "rightTilt.x": LEVEL[weapon], "head.x": -0.02 },
  };
}

/** The salutes of a whole army, by type. Fortresses don't salute. */
export const salutesOf = (armyId) => Object.fromEntries([..."PNBQK"].map((type) => [type, mannerOf(armyId, type).salute]));
export const raisedOf = (armyId) => Object.fromEntries([..."PNBQK"].map((type) => [type, mannerOf(armyId, type).raised]));
