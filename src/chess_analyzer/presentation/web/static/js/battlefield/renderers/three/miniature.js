// A piece as a jointed miniature. Joints are moved with named channels, so gestures
// (see js/cinematics/gestures.js) don't need to know how a miniature is built.
import * as THREE from "../../../../vendor/three.module.min.js";
import { MINIATURES } from "../../armies/miniatures.js";
import { HEADS, HELD, SHIELDS, TOWERS } from "./equipment.js";
import { Sculpt } from "./sculpt.js";

const CLASSIC_PALETTES = {
  white: { fill: "#f2e8d2", shade: "#d9c9a6", accent: "#c2a15c", line: "#3a3024" },
  black: { fill: "#3a322e", shade: "#26201d", accent: "#8a6b3d", line: "#0f0c0a" },
};
// How large each type stands, so that ranks can be told apart at a glance.
const SIZES = { P: 0.8, N: 0.95, B: 0.98, R: 1, Q: 1.06, K: 1.14 };

// Horses are hard to recognise from the front, so they stand at an angle.
const KNIGHT_ANGLE = 0.75;

/** The joints' values at ease. Arms swing forward with negative x; tilts turn what they hold. */
export const REST = {
  "rightArm.x": -0.75, "rightArm.z": -0.25, "rightTilt.x": 0.12, "rightTilt.z": 0,
  "leftArm.x": -0.7, "leftArm.z": 0.2, "head.x": 0, "head.y": 0,
  "body.x": 0, "body.y": 0, "body.lift": 0, "mount.x": 0,
};

const models = new Map(); // geometry is shared by all pieces that look the same

function modelOf(army, side, type) {
  const key = `${army.id}/${side}/${type}`;
  if (!models.has(key)) models.set(key, buildModel(army, side, type));
  return models.get(key);
}

export class Miniature extends THREE.Group {
  constructor(army, side, type, material) {
    super();
    Object.assign(this, { side, type, armyId: army.id, materials: [material] });
    const model = modelOf(army, side, type);
    this.height = model.height;
    this.joints = {};
    for (const [name, { geometry, parent, at, scale = 1 }] of Object.entries(model.joints)) {
      const joint = new THREE.Group();
      joint.position.set(...at);
      joint.scale.setScalar(scale);
      if (geometry) {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = mesh.receiveShadow = true;
        joint.add(mesh);
      }
      (this.joints[parent] ?? this).add(joint);
      this.joints[name] = joint;
    }
    this.facing = (side === "white" ? Math.PI : 0) + (type === "N" ? KNIGHT_ANGLE : 0);
    this.rotation.y = this.facing;
    this.pose(REST);
  }

  /** Set some joints; the others stay as they are. */
  pose(values) {
    this.values = { ...this.values, ...values };
    const v = this.values;
    const { body, head, rightArm, leftArm, rightHand, leftHand, mount } = this.joints;
    if (rightArm) {
      rightArm.rotation.set(v["rightArm.x"], 0, v["rightArm.z"]);
      // Turning back by the arm's angle keeps what is held upright, whatever the arm does.
      rightHand.quaternion.copy(rightArm.quaternion).invert().multiply(tilt(v["rightTilt.x"], v["rightTilt.z"]));
    }
    if (leftArm) {
      leftArm.rotation.set(v["leftArm.x"], 0, v["leftArm.z"]);
      leftHand.quaternion.copy(leftArm.quaternion).invert();
    }
    if (head) head.rotation.set(v["head.x"], v["head.y"], 0);
    body.rotation.set(v["body.x"], v["body.y"], 0);
    body.position.y = body.userData.y ??= body.position.y;
    body.position.y += v["body.lift"];
    if (mount) mount.rotation.x = v["mount.x"];
  }

  /** Where the held thing ends, or the top of the piece, in world coordinates. */
  tip(target = new THREE.Vector3()) {
    const { rightHand } = this.joints;
    this.updateWorldMatrix(true, true);
    if (!rightHand) return this.localToWorld(target.set(0, this.height, 0));
    return rightHand.localToWorld(target.set(0, modelOf({ id: this.armyId }, this.side, this.type).tip, 0));
  }

  setMaterial(material) {
    this.traverse((node) => { if (node.isMesh) node.material = material; });
  }
}

const tilt = (x, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, 0, z));

function buildModel(army, side, type) {
  const palette = army.palettes?.[side] ?? CLASSIC_PALETTES[side];
  const spec = MINIATURES[army.id];
  const size = SIZES[type];
  const c = {
    main: palette.fill, shade: palette.shade, accent: palette.accent, line: palette.line,
    skin: spec?.skin, metal: side === "white" ? "#cfd4da" : "#7f8792", gold: "#d8a93c",
    wood: "#5e4026", glow: side === "white" ? "#6fd6e8" : "#ffb347",
  };
  const base = new Sculpt()
    .tube(0.36, 0.39, 0.05, c.line, { at: [0, 0.025, 0] }, 28)
    .tube(0.345, 0.36, 0.035, side === "white" ? c.main : c.accent, { at: [0, 0.067, 0] }, 28)
    .tube(0.32, 0.32, 0.01, c.shade, { at: [0, 0.087, 0] }, 28).build();
  const joints = { base: { geometry: base, at: [0, 0, 0] } };
  let top;
  let tip = 0;
  if (!spec) {
    const { sculpt, height } = classicPiece(type, c);
    joints.body = { geometry: sculpt.build(), at: [0, 0.09, 0], scale: size };
    top = height;
  } else if (type === "R") {
    const tower = new Sculpt();
    TOWERS[spec.rook](tower, c);
    joints.body = { geometry: tower.build(), at: [0, 0.09, 0], scale: size };
    top = 1.05;
  } else if (type === "N") {
    joints.mount = { geometry: horse(c), at: [0, 0.09, -0.22], scale: size };
    tip = addFigure(joints, spec.N, c, { parent: "mount", at: [0, 0.4, 0.2], scale: 0.82, riding: true });
    top = 1.35;
  } else {
    tip = addFigure(joints, spec[type], c, { at: [0, 0.09, 0], scale: size });
    top = 1.15;
  }
  return { joints, tip, height: 0.09 + top * size };
}

/** A person with a body, a head and two arms. Returns the height of what the right hand holds. */
function addFigure(joints, { body, head, right, left, beard }, c, { parent, at, scale, riding }) {
  const torso = new Sculpt();
  if (riding) {
    [-1, 1].forEach((x) => torso.tube(0.06, 0.05, 0.3, c.shade, { at: [x * 0.17, 0.22, 0.05], turn: [-0.2, 0, x * 0.25] }, 8)
      .box(0.07, 0.06, 0.14, c.line, { at: [x * 0.21, 0.06, 0.09] }));
  } else if (body === "armor") {
    [-1, 1].forEach((x) => torso.tube(0.06, 0.05, 0.32, c.shade, { at: [x * 0.075, 0.16, 0] }, 8).box(0.09, 0.06, 0.15, c.line, { at: [x * 0.075, 0.03, 0.02] }));
  }
  if (body === "armor") {
    torso.lathe([[0.19, 0.27], [0.13, 0.47], [0.17, 0.62], [0.15, 0.71], [0.05, 0.75]], c.main)
      .tube(0.145, 0.145, 0.045, c.accent, { at: [0, 0.46, 0] }).box(0.12, 0.24, 0.05, c.accent, { at: [0, 0.34, 0.145], turn: [-0.2, 0, 0] })
      .tube(0.165, 0.14, 0.17, c.metal, { at: [0, 0.6, 0] });
    [-1, 1].forEach((x) => torso.ball(0.075, c.metal, { at: [x * 0.18, 0.68, 0], scale: [1, 0.8, 1] }, 8));
  } else if (body === "robe") {
    torso.lathe([[0.25, 0], [0.22, 0.12], [0.14, 0.46], [0.17, 0.64], [0.05, 0.75]], c.main)
      .tube(0.148, 0.155, 0.05, c.accent, { at: [0, 0.45, 0] }).box(0.09, 0.4, 0.03, c.accent, { at: [0, 0.24, 0.19], turn: [-0.24, 0, 0] })
      .ring(0.14, 0.035, c.shade, { at: [0, 0.69, 0], turn: [Math.PI / 2, 0, 0] });
  } else if (body === "gown") {
    torso.lathe([[0.31, 0], [0.27, 0.08], [0.16, 0.3], [0.095, 0.48], [0.14, 0.62], [0.12, 0.7], [0.04, 0.75]], c.main, {}, 22)
      .lathe([[0.315, 0], [0.285, 0.07]], c.accent, {}, 22).tube(0.1, 0.105, 0.04, c.gold, { at: [0, 0.48, 0] })
      .drape(0.13, 0.33, 0.62, 1.7, c.shade, { at: [0, 0.34, -0.02] }).ring(0.1, 0.018, c.gold, { at: [0, 0.7, 0], turn: [Math.PI / 2, 0, 0] });
  } else {
    torso.lathe([[0.26, 0], [0.22, 0.14], [0.15, 0.46], [0.19, 0.64], [0.06, 0.76]], c.main)
      .tube(0.158, 0.162, 0.055, c.gold, { at: [0, 0.45, 0] }).tube(0.18, 0.155, 0.15, c.metal, { at: [0, 0.58, 0] })
      .drape(0.21, 0.36, 0.7, Math.PI * 1.05, c.accent, { at: [0, 0.36, -0.03] }).ring(0.155, 0.05, "#efe9dc", { at: [0, 0.71, 0], turn: [Math.PI / 2, 0, 0] });
  }
  joints.body = { geometry: torso.build(), parent, at, scale };

  const skull = new Sculpt().ball(0.115, c.skin, { at: [0, 0.11, 0] }).tube(0.05, 0.05, 0.08, c.skin, { at: [0, 0.01, 0] }, 8);
  [-1, 1].forEach((x) => skull.ball(0.014, c.line, { at: [x * 0.042, 0.125, 0.107] }, 5));
  if (beard) skull.tube(0.08, 0.015, 0.17, c.main === "#f1efe6" ? "#8a8478" : c.line, { at: [0, 0.0, 0.085], turn: [-0.15, 0, 0] }, 8);
  HEADS[head](skull, c);
  joints.head = { geometry: skull.build(), parent: "body", at: [0, 0.75, 0] };

  const sleeve = () => new Sculpt().tube(0.055, 0.045, 0.27, c.main, { at: [0, -0.13, 0] }, 8).ball(0.048, c.skin, { at: [0, -0.29, 0] }, 8).build();
  const held = new Sculpt();
  const tip = HELD[right](held, c);
  joints.rightArm = { geometry: sleeve(), parent: "body", at: [-0.18, 0.67, 0] };
  joints.rightHand = { geometry: held.build(), parent: "rightArm", at: [0, -0.29, 0] };
  joints.leftArm = { geometry: sleeve(), parent: "body", at: [0.18, 0.67, 0] };
  let shield = null;
  if (left) SHIELDS[left](shield = new Sculpt(), c);
  joints.leftHand = { geometry: shield?.build(), parent: "leftArm", at: [0, -0.29, 0] };
  return tip;
}

/** Origin under the hind legs, so that turning it makes the horse rear. */
function horse(c) {
  const s = new Sculpt();
  const coat = c.shade;
  s.ball(0.17, coat, { at: [0, 0.44, 0.2], scale: [0.92, 0.95, 1.75] }, 14);
  for (const [x, z] of [[-0.09, 0], [0.09, 0], [-0.09, 0.4], [0.09, 0.4]]) {
    s.tube(0.045, 0.03, 0.36, coat, { at: [x, 0.19, z] }, 7).tube(0.036, 0.045, 0.06, c.line, { at: [x, 0.03, z] }, 7);
  }
  s.tube(0.075, 0.13, 0.36, coat, { at: [0, 0.65, 0.47], turn: [0.55, 0, 0] }, 9)
    .ball(0.085, coat, { at: [0, 0.82, 0.6], scale: [0.85, 0.95, 1.1] }).tube(0.045, 0.075, 0.2, coat, { at: [0, 0.77, 0.71], turn: [Math.PI / 2 + 0.45, 0, 0] }, 8)
    .box(0.025, 0.36, 0.11, c.accent, { at: [0, 0.74, 0.4], turn: [0.55, 0, 0] })
    .box(0.13, 0.025, 0.025, c.gold, { at: [0, 0.745, 0.75] }).tube(0.02, 0.05, 0.34, c.accent, { at: [0, 0.38, -0.12], turn: [0.35, 0, 0] }, 7);
  [-1, 1].forEach((x) => s.tube(0, 0.025, 0.08, coat, { at: [x * 0.045, 0.92, 0.57] }, 5).ball(0.013, c.line, { at: [x * 0.07, 0.83, 0.64] }, 5));
  // The cloth over its back.
  s.add(new THREE.CylinderGeometry(0.175, 0.22, 0.36, 14, 1, true), c.main, { at: [0, 0.42, 0.18], scale: [0.98, 1, 1.35] })
    .add(new THREE.CylinderGeometry(0.221, 0.226, 0.04, 14, 1, true), c.accent, { at: [0, 0.25, 0.18], scale: [0.98, 1, 1.35] })
    .box(0.2, 0.05, 0.22, c.line, { at: [0, 0.61, 0.18] });
  return s.build();
}

/** The familiar turned pieces. */
function classicPiece(type, c) {
  const s = new Sculpt();
  const foot = [[0.31, 0], [0.31, 0.06], [0.24, 0.1], [0.2, 0.16]];
  const column = (height, collar) => s.lathe([...foot, [0.1, height * 0.55], [0.09, height], [collar, height + 0.02], [collar, height + 0.05], [0.09, height + 0.08]], c.main, {}, 24);
  switch (type) {
    case "P": column(0.45, 0.17); s.ball(0.16, c.main, { at: [0, 0.65, 0] }, 18); return { sculpt: s, height: 0.85 };
    case "B":
      column(0.62, 0.18);
      s.lathe([[0.09, 0], [0.16, 0.1], [0.13, 0.25], [0.03, 0.36], [0, 0.37]], c.main, { at: [0, 0.68, 0] }).ball(0.04, c.accent, { at: [0, 1.07, 0] }, 8)
        .box(0.03, 0.2, 0.2, c.line, { at: [0.08, 0.9, 0.08], turn: [0, 0, -0.5] });
      return { sculpt: s, height: 1.12 };
    case "R":
      s.lathe([...foot, [0.16, 0.5], [0.24, 0.6], [0.24, 0.76], [0.17, 0.76], [0.17, 0.68], [0, 0.68]], c.main, {}, 24);
      around6((x, z, a) => s.box(0.12, 0.1, 0.07, c.main, { at: [x * 0.205, 0.8, z * 0.205], turn: [0, a, 0] }));
      return { sculpt: s, height: 0.9 };
    case "Q":
      column(0.78, 0.2); s.lathe([[0.09, 0], [0.13, 0.12], [0.2, 0.24], [0.13, 0.26], [0, 0.28]], c.main, { at: [0, 0.84, 0] });
      around6((x, z) => s.ball(0.045, c.accent, { at: [x * 0.17, 1.12, z * 0.17] }, 8)); s.ball(0.055, c.main, { at: [0, 1.16, 0] });
      return { sculpt: s, height: 1.22 };
    case "K":
      column(0.84, 0.2); s.lathe([[0.09, 0], [0.12, 0.1], [0.19, 0.24], [0.08, 0.31], [0, 0.32]], c.main, { at: [0, 0.9, 0] })
        .box(0.05, 0.2, 0.05, c.accent, { at: [0, 1.3, 0] }).box(0.16, 0.05, 0.05, c.accent, { at: [0, 1.32, 0] });
      return { sculpt: s, height: 1.42 };
    default:
      s.lathe([...foot, [0.17, 0.2], [0, 0.22]], c.main, {}, 24)
        .plate([[-0.16, 0], [0.18, 0], [0.2, 0.3], [0.1, 0.62], [-0.02, 0.76], [-0.05, 0.66], [-0.28, 0.46], [-0.27, 0.36], [-0.17, 0.34], [-0.06, 0.4], [-0.16, 0.18]].map(([x, y]) => [-x, y]), 0.17, c.main, { at: [0, 0.16, 0], turn: [0, -Math.PI / 2, 0] })
        .plate([[-0.18, 0.05], [-0.23, 0.32], [-0.12, 0.66], [-0.08, 0.6], [-0.17, 0.3]], 0.06, c.accent, { at: [0, 0.16, 0], turn: [0, -Math.PI / 2, 0] });
      return { sculpt: s, height: 0.95 };
  }
}

const around6 = (draw) => Array.from({ length: 6 }, (_, i) => draw(Math.sin((i * Math.PI) / 3), Math.cos((i * Math.PI) / 3), (i * Math.PI) / 3));
