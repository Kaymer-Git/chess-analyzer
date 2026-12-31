// A piece as a miniature with a skeleton. Joints are moved with named channels, so gestures
// (see js/cinematics/gestures.js) don't need to know how a miniature is built.
import * as THREE from "../../../../vendor/three.module.min.js";
import { PAINTS } from "../../armies/miniatures.js";
import { loadArmy, loadSurfaces } from "./assets.js";
import { bend, sinkFor } from "./gait.js";
import { prepareGeometry, surfaceMaterial } from "./surfaces.js";

// Horses are hard to recognise from the front, so they stand at an angle.
const KNIGHT_ANGLE = 0.75;

/** The joints' values at ease. Arms swing forward with negative x; tilts turn what they hold. */
export const REST = {
  "rightArm.x": -0.75, "rightArm.z": -0.25, "rightTilt.x": 0.12, "rightTilt.z": 0,
  "leftArm.x": -0.7, "leftArm.z": 0.2, "head.x": 0, "head.y": 0,
  "body.x": 0, "body.y": 0, "body.lift": 0, "mount.x": 0,
  "chest.y": 0, "cloth.x": 0,
  step: 0, // forward, as a part of the way: see the `gesture` effect
};

// Which joints make a leg, by the foot (0 right, 1 left) it steps with. Horses trot: the
// fore leg of one side goes with the hind leg of the other.
const LEGS = {
  person: [["thighR", "shinR", "footR", 0], ["thighL", "shinL", "footL", 1]],
  horse: [["legFR", "kneeFR", "hoofFR", 0], ["legHL", "kneeHL", "hoofHL", 0, "hind"], ["legFL", "kneeFL", "hoofFL", 1], ["legHR", "kneeHR", "hoofHR", 1, "hind"]],
};
const STEP_HEIGHT = 0.085;
const HIND_FORWARD = 0.05; // a horse stands with its hind legs stretched back, and walks with them under it

/** The models and paints of one army on one side. */
export class Troop {
  static async load(id, side) {
    const [models, textures] = await Promise.all([loadArmy(id), loadSurfaces()]);
    return new Troop(id, side, models, textures);
  }

  constructor(id, side, models, textures) {
    Object.assign(this, { id, side, models });
    this.material = surfaceMaterial(textures, PAINTS[id][side]);
  }

  /** The parts for one piece: its own bones, and geometry shared with all pieces of its type. */
  muster(type) {
    const [near, far] = [type, `${type}_far`].map((name) => this.models.getObjectByName(name));
    const root = this.models.getObjectByName(`${type}_base`).clone();
    const byName = {};
    root.traverse((bone) => { byName[bone.name] = bone; });
    const skeleton = new THREE.Skeleton(near.skeleton.bones.map(({ name }) => byName[name]), near.skeleton.boneInverses);
    const [close, distant] = [near, far].map((model) => {
      const mesh = new THREE.SkinnedMesh(prepareGeometry(model.geometry), this.material);
      mesh.bind(skeleton, new THREE.Matrix4());
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false; // finding the bounds of something that bends costs more than drawing it
      return mesh;
    });
    const joints = Object.fromEntries(Object.entries(byName).map(([name, bone]) => [name.slice(2), bone]));
    return { root, skeleton, close, distant, joints, ...near.userData };
  }

  dispose() {
    this.material.dispose();
  }
}

export class Miniature extends THREE.Group {
  constructor(troop, type) {
    super();
    const { root, skeleton, close, distant, joints, height, tip } = troop.muster(type);
    Object.assign(this, { side: troop.side, type, armyId: troop.id, material: troop.material, skeleton, close, distant, joints, height, top: tip });
    this.add(root, close, distant);
    this.places = Object.fromEntries(Object.entries(joints).map(([name, bone]) => [name, bone.position.clone()]));
    this.facing = (this.side === "white" ? Math.PI : 0) + (type === "N" ? KNIGHT_ANGLE : 0);
    this.rotation.y = this.facing;
    this.showDetail(false);
    this.pose(REST);
  }

  /** The finer model is only worth drawing up close. */
  showDetail(fine) {
    this.close.visible = fine;
    this.distant.visible = !fine;
  }

  /**
   * Set some joints; the others stay as they are. `late` are the values of a moment ago,
   * for what follows a movement rather than leading it: forearms, cloth, a horse's tail.
   */
  pose(values, late = values) {
    this.values = { ...this.values, ...values };
    this.late = { ...this.late, ...late };
    // How far each joint is from rest.
    const now = (name) => this.values[name] - REST[name];
    const then = (name) => this.late[name] - REST[name];
    const { root, spine, head, armR, foreR, handR, gripR, armL, foreL, gripL, handL, cloth, mount, neck, tail, legFL, legFR, kneeFL, kneeFR } = this.joints;
    const { riding } = this;
    const lift = now("body.lift");

    // The back bends in the waist, and the feet stay where they are.
    spine.rotation.set(now("body.x"), riding ? now("body.y") : now("chest.y"), 0);
    root.position.copy(this.places.root).y += riding ? 0 : lift;
    root.rotation.y = riding ? 0 : now("body.y");
    head.rotation.set(then("head.x") - now("body.x") * 0.4, then("head.y"), 0);
    // Skirts and capes lag behind and swing out in a turn.
    const turning = clamp(now("body.y") - then("body.y"), -0.5, 0.5);
    cloth.rotation.set(-now("body.x") * 0.3 + (now("body.lift") - then("body.lift")) * 1.6 + now("cloth.x"), -turning * 0.8, 0);
    cloth.scale.set(1 + Math.abs(turning) * 0.22, 1, 1 + Math.abs(turning) * 0.22);

    for (const [arm, fore, hand, grip, side] of [[armR, foreR, handR, gripR, "right"], [armL, foreL, handL, gripL, "left"]]) {
      const swing = now(`${side}Arm.x`);
      arm.rotation.set(swing, 0, now(`${side}Arm.z`));
      // Raising an arm also stretches it.
      fore.rotation.x = -Math.min(0, then(`${side}Arm.x`)) * 0.5;
      if (side === "left") continue; // a shield goes with the arm
      // Turning back by the arm's angle keeps what is held upright, whatever the arm does.
      const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(now("rightTilt.x"), 0, now("rightTilt.z")));
      grip.quaternion.copy(arm.quaternion).multiply(fore.quaternion).multiply(hand.quaternion).invert().multiply(tilt);
    }

    const rear = now("mount.x"); // negative when the horse rises
    const falling = then("mount.x");
    mount.rotation.x = rear;
    mount.position.copy(this.places.mount);
    mount.position.y += riding ? lift : 0;
    neck.rotation.x = -rear * 0.3;
    for (const [leg, knee, early] of [[legFL, kneeFL, 1], [legFR, kneeFR, 0.72]]) {
      leg.rotation.x = rear * 0.75 * early;
      knee.rotation.x = -falling * 2 * early;
    }
    tail.rotation.x = -falling * 0.7;
    if (riding) {
      // A rising horse brings its weight over its hind legs, which stay on the ground.
      const [over, down] = [-rear * 0.17, rear * 0.05];
      mount.position.z += over;
      mount.position.y += down;
      for (const leg of LEGS.horse) if (leg[4]) this.reach(leg, [0, -down, -over], -rear);
    } else {
      for (const leg of LEGS.person) this.reach(leg, [0, 0, 0]);
    }
    if (riding) spine.rotation.x -= rear * 0.55; // the rider leans in
  }

  get walks() {
    return this.type !== "R" && this.armyId !== "classic";
  }

  get riding() {
    return this.type === "N" && this.armyId !== "classic";
  }

  /** From the hip to where the ankle is at rest: how long a leg is. */
  get legLength() {
    const [[, middle, end]] = this.riding ? LEGS.horse : LEGS.person;
    return this.places[middle].length() + this.places[end].length();
  }

  /**
   * Put the feet somewhere, after `pose`. Each of the two is { x, z, lift, phase }: how far it is from
   * where it is at rest, seen from the piece, and where in its step.
   */
  stride(feet) {
    const reach = Math.max(...feet.map(({ x, z, lift }) => Math.hypot(x, z) * (1 - lift)));
    const down = sinkFor(this.legLength, reach) + (this.riding ? 0.004 : 0.008) * Math.min(1, reach * 12);
    this.joints[this.riding ? "mount" : "root"].position.y -= down;
    const going = Math.min(1, reach * 8);
    for (const leg of this.riding ? LEGS.horse : LEGS.person) {
      const { x, z, lift, phase } = feet[leg[3]];
      const under = leg[4] ? HIND_FORWARD * going : 0;
      this.reach(leg, [x, down + lift * STEP_HEIGHT, z + under]);
      // Heel first at the end of a step, toes last at the start.
      this.joints[leg[2]].rotation.x += lift * (1 - 2 * phase) * 0.8;
    }
  }

  /** Bend a leg so that its foot moves by `offset`. `turned` is how far the body above is not upright. */
  reach([upper, lower, foot, , hind], offset, turned = 0) {
    const [a, b] = [this.places[lower].toArray(), this.places[foot].toArray()];
    if (!offset.some((value) => Math.abs(value) > 1e-5)) {
      for (const name of [upper, lower, foot]) this.joints[name].rotation.set(0, 0, 0);
      this.joints[upper].rotation.x = turned;
      return;
    }
    const { side, hip, knee } = bend(a, b, a.map((value, i) => value + b[i] + offset[i]), hind ? -1 : 1);
    this.joints[upper].rotation.set(hip + turned, 0, side, "ZXY");
    this.joints[lower].rotation.x = knee;
    this.joints[foot].rotation.x = -hip - knee;
  }

  /** Legs in the air: `gather` from 0 to 1 pulls them in, `stretch` from -1, back, to 1, forward. */
  leap(gather, stretch) {
    for (const [upper, lower, foot, , hind] of LEGS.horse) {
      this.joints[upper].rotation.set(hind ? 0.55 * gather - 0.3 * stretch : -0.75 * gather - 0.35 * stretch, 0, 0);
      this.joints[lower].rotation.x = hind ? 0.5 * gather : 1.25 * gather;
      this.joints[foot].rotation.x = 0.5 * gather;
    }
  }

  /** Where the held thing ends, or the top of the piece, in world coordinates. */
  tip(target = new THREE.Vector3()) {
    this.updateWorldMatrix(true, true);
    if (!this.top || this.top <= 0.1) return this.localToWorld(target.set(0, this.height, 0));
    // In the grip's own place, which was at this height when the model was made.
    const grip = this.joints.gripR;
    let made = 0;
    for (let bone = grip; bone?.isBone; bone = bone.parent) made += this.places[bone.name.slice(2)].y;
    return grip.localToWorld(target.set(0, this.top - made, 0));
  }

  get holdsSomething() {
    return this.top > 0.1;
  }

  /** Where the right hand is, in world coordinates. */
  grip(target = new THREE.Vector3()) {
    return this.joints.gripR.getWorldPosition(target);
  }

  /** A material of its own, for effects that make it shine. Every call needs an `unlight` in the end. */
  light() {
    this.lit ??= { material: this.material.clone(), users: 0 };
    this.lit.users++;
    this.close.material = this.distant.material = this.lit.material;
    return this.lit.material;
  }

  unlight() {
    if (!this.lit || --this.lit.users) return;
    this.close.material = this.distant.material = this.material;
    this.lit.material.dispose();
    this.lit = null;
  }

  dispose() {
    this.skeleton.dispose();
  }
}

const { clamp } = THREE.MathUtils;
