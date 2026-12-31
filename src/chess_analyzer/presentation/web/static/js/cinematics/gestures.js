// What the soldiers do in great and brilliant moves, as plain poses of named joints
// (listed as REST in renderers/three/miniature.js). `at` is the time, from 0 to 1. Every
// gesture starts and ends at rest.
//
// A gesture has two parts: how the army opens it, and what the type of piece then does.

/** Each army's own manner. */
const OPENINGS = {
  // The blade upright before the face, a knight's salute.
  medieval: { "rightArm.x": -1.7, "rightArm.z": 0.45, "leftArm.x": -0.4, "head.x": 0.15 },
  // Shield forward, weapon drawn back.
  rome: { "leftArm.x": -1.75, "leftArm.z": 0.1, "rightArm.x": 0.5, "rightTilt.x": 1.1, "body.y": -0.25 },
  // A bow, with the weapon held level.
  japan: { "rightArm.x": -1.5, "rightTilt.z": 1.5, "leftArm.x": -1.4, "leftArm.z": -0.35, "body.x": 0.3, "head.x": 0.25 },
  // The weapon whirls once around.
  china: { "rightArm.x": -1.6, "rightArm.z": -0.5, "rightTilt.z": Math.PI * 2, "leftArm.x": -1.5, "body.y": 0.35 },
  // Arms crossed over the chest, like a pharaoh.
  egypt: { "rightArm.x": -1.15, "rightArm.z": 0.75, "leftArm.x": -1.15, "leftArm.z": -0.75, "head.x": -0.1 },
  // Rising off the ground, arms spread.
  fantasy: { "body.lift": 0.22, "rightArm.x": -1.2, "rightArm.z": -1.3, "leftArm.x": -1.2, "leftArm.z": 1.3, "head.x": -0.35 },
  // Turned pieces have no arms, so they rise and spin.
  classic: { "body.lift": 0.2, "body.y": Math.PI },
};
/** Joints that the opening sets and later poses should keep, so nothing turns back. */
const LASTING = { china: { "rightTilt.z": Math.PI * 2 }, fantasy: { "body.lift": 0.16 } };

const RAISED = { "rightArm.x": -2.9, "rightArm.z": -0.1, "rightTilt.x": 0, "head.x": -0.3 };
const LOWER = { ...RAISED, "rightArm.x": -2.2 };
const CLIMAX = {
  great: {
    P: [{ ...RAISED, "body.lift": 0.06 }],
    N: [{ ...RAISED, "mount.x": -0.12 }],
    B: [{ ...RAISED, "leftArm.x": -1.3, "leftArm.z": 0.6 }],
    Q: [{ "rightArm.x": -2.3, "rightArm.z": -0.7, "leftArm.x": -1, "leftArm.z": 1, "body.y": 0.5, "head.y": -0.3 }],
    K: [{ "rightArm.x": -1.65, "rightTilt.x": 1.35, "body.y": -0.1, "head.x": -0.05 }],
  },
  brilliant: {
    P: [{ ...RAISED, "body.lift": 0.16 }, LOWER, { ...RAISED, "body.lift": 0.16 }, { ...RAISED, "leftArm.x": -2.2 }],
    N: [{ ...RAISED, "mount.x": -0.75 }, { ...RAISED, "rightArm.z": -0.5, "mount.x": -0.62 }, { ...RAISED, "mount.x": -0.75 }, { ...RAISED, "mount.x": 0 }],
    B: [{ ...RAISED, "leftArm.x": -2.4, "leftArm.z": 0.5 }, { ...RAISED, "leftArm.x": -2.6, "leftArm.z": 0.9, "body.lift": 0.08 }],
    Q: [{ "rightArm.x": -2.6, "rightArm.z": -0.6, "leftArm.x": -2.4, "leftArm.z": 0.6, "body.y": Math.PI, "body.lift": 0.08, "head.x": -0.3 },
      { "rightArm.x": -2.7, "rightArm.z": -0.9, "leftArm.x": -1.4, "leftArm.z": 1.2, "body.y": Math.PI * 2, "head.x": -0.3 }],
    K: [{ ...RAISED, "leftArm.x": -0.9, "leftArm.z": 0.9, "body.lift": 0.05 }, { ...RAISED, "body.y": 0.5 }, { ...RAISED, "body.y": -0.5 },
      { "rightArm.x": -1.65, "rightTilt.x": 1.35, "leftArm.z": 0.6 }],
  },
};
const FULL_TURN = Math.PI * 2; // looks the same as none, so ending on it needs no turning back

/** Frames for the `gesture` effect, or null for pieces that can't move, such as fortresses. */
export function gestureFor(armyId, type, classification) {
  if (armyId === "classic") {
    const spin = { "body.lift": classification === "brilliant" ? 0.45 : 0.25, "body.y": FULL_TURN };
    return settle([{ at: 0.35, pose: OPENINGS.classic }, { at: 0.75, pose: spin }]);
  }
  const climax = CLIMAX[classification]?.[type];
  if (!climax) return null;
  const opening = OPENINGS[armyId] ?? OPENINGS.medieval;
  const [start, end] = [0.26, 0.86];
  return settle([
    { at: 0.18, pose: opening },
    ...climax.map((pose, i) => ({
      at: climax.length === 1 ? 0.45 : start + 0.12 + ((end - start - 0.12) * i) / (climax.length - 1),
      pose: { ...LASTING[armyId], ...pose },
    })),
    ...(climax.length === 1 ? [{ at: 0.78, pose: { ...LASTING[armyId], ...climax[0] } }] : []),
  ]);
}

/** After a full turn, jump to the same look without the turn, just before returning to rest. */
function settle(frames) {
  const last = frames.at(-1);
  const turned = Object.keys(last.pose).filter((joint) => last.pose[joint] === FULL_TURN);
  if (!turned.length) return frames;
  const unturned = { ...last.pose, ...Object.fromEntries(turned.map((joint) => [joint, 0])) };
  return [...frames, { at: last.at + 0.0001, pose: unturned }];
}
