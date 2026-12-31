// Small helpers for how effects begin, move and end.
import * as THREE from "../../../../vendor/three.module.min.js";

const { smoothstep } = THREE.MathUtils;
/** Rises to 1, stays there and falls back to 0. */
export const envelope = (p, attack = 0.2, release = 0.3) => Math.min(smoothstep(p, 0, attack), 1 - smoothstep(p, 1 - release, 1));
export const easeOut = (p) => 1 - (1 - p) ** 3;
/** Weight has to be set in motion: a slow start, and a quicker, softly caught end. */
export const heave = (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 2.4 / 2);
export const shortestTurn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** How far cloth and forearms trail behind, as a part of the movement. */
export const FOLLOWING = 0.03;
export const NOTHING = { update() {}, dispose() {} };

/** Add an object for as long as the effect lasts. */
export function temporary(stage, object, update, { on = stage.scene } = {}) {
  on.add(object);
  return {
    update,
    dispose() {
      on.remove(object);
      if (!object.isSprite) object.geometry?.dispose();
      object.material?.dispose();
    },
  };
}
