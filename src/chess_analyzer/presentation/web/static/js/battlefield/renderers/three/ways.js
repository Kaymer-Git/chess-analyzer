// Ways to get to a square: on foot, over the others, or by hand. Each returns a function that
// puts the piece where it is at a moment, from 0 to 1.
import * as THREE from "../../../../vendor/three.module.min.js";
import { feetAt, pace, stepsFor } from "./gait.js";
import { REST } from "./miniature.js";
import { envelope, FOLLOWING, shortestTurn } from "./timing.js";

const { clamp, smoothstep } = THREE.MathUtils;

const BACKWARDS = { angle: 2.2, distance: 2.1 }; // short ways back are walked without turning round
const TURNING = 0.22; // the part of the time for turning into the way, and again for turning back
const SHOULDERS = 0.62; // squares between two pieces that pass each other
const JUMP_HEIGHT = 1.15;

/** Whether somebody stands in the way. That happens to knights only. */
export function isBlocked(stage, piece, start, end) {
  const way = new THREE.Line3(start, end);
  const nearest = new THREE.Vector3();
  return [...stage.pieces.values()].some((other) => other !== piece
    && way.closestPointToPoint(other.position, true, nearest).distanceTo(other.position) < SHOULDERS);
}

/** Which way the piece looks: into its direction on the way, and as usual before and after. */
function headingOf(piece, start, end) {
  let ahead = shortestTurn(piece.facing, Math.atan2(end.x - start.x, end.z - start.z));
  const backwards = !piece.riding && Math.abs(ahead) > BACKWARDS.angle && start.distanceTo(end) < BACKWARDS.distance;
  if (backwards) ahead = shortestTurn(0, ahead + Math.PI);
  return (p) => piece.facing + ahead * Math.min(smoothstep(p, 0, TURNING), 1 - smoothstep(p, 1 - TURNING, 1));
}

export function walk(piece, start, end) {
  const distance = start.distanceTo(end);
  const way = end.clone().sub(start).normalize();
  // Robes and horses take shorter steps.
  const steps = stepsFor(distance, piece.riding ? 0.66 : "BQ".includes(piece.type) ? 0.78 : 1);
  const heading = headingOf(piece, start, end);
  const swingAt = (p) => {
    const [right, left] = feetAt(pace(p) * distance, distance, steps);
    return (right.at - left.at) / steps.length;
  };
  const poseAt = (p) => {
    const swing = swingAt(p); // 1 when the right foot is in front
    const going = envelope(p, 0.15, 0.15);
    return {
      ...REST,
      "body.x": 0.05 * going, "head.x": -0.03 * going,
      "chest.y": swing * 0.07, "cloth.x": 0.13 * going + 0.03 * Math.abs(swing),
      "rightArm.x": REST["rightArm.x"] + swing * 0.1, "leftArm.x": REST["leftArm.x"] - swing * 0.16,
    };
  };
  return (p) => {
    const s = pace(p) * distance;
    piece.position.copy(start).addScaledVector(way, s);
    piece.rotation.set(0, heading(p), 0);
    piece.pose(poseAt(p), poseAt(Math.max(0, p - FOLLOWING)));
    // Along the way, as seen by the piece, which may still be turning.
    const angle = Math.atan2(way.x, way.z) - heading(p);
    piece.stride(feetAt(s, distance, steps).map(({ at, lift, phase }) => ({
      x: (at - s) * Math.sin(angle), z: (at - s) * Math.cos(angle), lift, phase: Math.cos(angle) < 0 ? 1 - phase : phase,
    })));
  };
}

/** Over the others, as a horse does it: it rises, pushes off, gathers its legs, and lands on the fore legs. */
export function jump(piece, start, end) {
  const heading = headingOf(piece, start, end);
  const poseAt = (p) => {
    const rise = smoothstep(p, 0.08, 0.26) * (1 - smoothstep(p, 0.32, 0.56));
    const land = smoothstep(p, 0.5, 0.74) * (1 - smoothstep(p, 0.78, 0.94));
    return { ...REST, "mount.x": -0.42 * rise + 0.24 * land, "body.x": 0.16 * rise - 0.12 * land, "cloth.x": 0.2 * rise };
  };
  return (p) => {
    const air = clamp((p - 0.24) / 0.54, 0, 1);
    piece.position.lerpVectors(start, end, air).y = 4 * air * (1 - air) * JUMP_HEIGHT;
    piece.rotation.set(0, heading(p), 0);
    piece.pose(poseAt(p), poseAt(Math.max(0, p - FOLLOWING)));
    if (air > 0 && air < 1) piece.leap(Math.sin(air * Math.PI) ** 0.7, air * 2 - 1);
  };
}

/** Pieces without legs are moved as if by a hand. Fortresses are too heavy to be lifted much. */
export function carry(piece, start, end) {
  const heavy = piece.type === "R" && piece.armyId !== "classic";
  const across = new THREE.Vector3(end.z - start.z, 0, start.x - end.x).normalize();
  return (p) => {
    const eased = smoothstep(p, 0, 1);
    piece.position.lerpVectors(start, end, eased);
    piece.position.y = Math.sin(eased * Math.PI) ** 0.8 * (heavy ? 0.03 : piece.type === "N" ? 0.9 : 0.25);
    piece.setRotationFromAxisAngle(across, -Math.sin(eased * Math.PI * 2) * (heavy ? 0.02 : 0.09));
    piece.rotateY(piece.facing);
  };
}
