// A piece as a miniature with a skeleton. Joints are moved with named channels, so gestures
// (see js/cinematics/gestures.js) don't need to know how a miniature is built.
import * as THREE from "../../../../vendor/three.module.min.js";
import { PAINTS } from "../../armies/miniatures.js";
import { loadArmy, loadSurfaces } from "./assets.js";
import { prepareGeometry, surfaceMaterial } from "./surfaces.js";

// Horses are hard to recognise from the front, so they stand at an angle.
const KNIGHT_ANGLE = 0.75;

/** The joints' values at ease. Arms swing forward with negative x; tilts turn what they hold. */
export const REST = {
  "rightArm.x": -0.75, "rightArm.z": -0.25, "rightTilt.x": 0.12, "rightTilt.z": 0,
  "leftArm.x": -0.7, "leftArm.z": 0.2, "head.x": 0, "head.y": 0,
  "body.x": 0, "body.y": 0, "body.lift": 0, "mount.x": 0,
};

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
    const riding = this.type === "N" && this.armyId !== "classic";
    const lift = now("body.lift");

    // The back bends in the waist, and the feet stay where they are.
    spine.rotation.set(now("body.x"), riding ? now("body.y") : 0, 0);
    root.position.copy(this.places.root).y += riding ? 0 : lift;
    root.rotation.y = riding ? 0 : now("body.y");
    head.rotation.set(then("head.x") - now("body.x") * 0.4, then("head.y"), 0);
    // Skirts and capes lag behind and swing out in a turn.
    const turning = clamp(now("body.y") - then("body.y"), -0.5, 0.5);
    cloth.rotation.set(-now("body.x") * 0.3 + (now("body.lift") - then("body.lift")) * 1.6, -turning * 0.8, 0);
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
    // A rising horse sinks onto its hind legs, which stay on the ground, and brings its weight over them.
    mount.position.copy(this.places.mount);
    mount.position.y += riding ? lift + rear * 0.05 : 0;
    mount.position.z -= rear * 0.17;
    neck.rotation.x = -rear * 0.3;
    for (const [leg, knee, early] of [[legFL, kneeFL, 1], [legFR, kneeFR, 0.72]]) {
      leg.rotation.x = rear * 0.75 * early;
      knee.rotation.x = -falling * 2 * early;
    }
    tail.rotation.x = -falling * 0.7;
    if (riding) spine.rotation.x -= rear * 0.55; // the rider leans in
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

  setMaterial(material) {
    this.close.material = this.distant.material = material;
  }

  dispose() {
    this.skeleton.dispose();
  }
}

const { clamp } = THREE.MathUtils;
