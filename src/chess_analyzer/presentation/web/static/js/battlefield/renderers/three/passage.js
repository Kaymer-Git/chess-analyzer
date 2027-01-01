// The way from the flat board to 3D and back. Seen from straight above, the 3D board covers
// the flat one exactly: it fades in, the soldiers rise from the board, and the camera comes down.
import * as THREE from "../../../../vendor/three.module.min.js";
import { NOTHING } from "./timing.js";

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const FLAT = 0.03; // how high a piece is that is still a picture on the board
const WAVE = 0.3; // part of the time by which the furthest pieces follow the first
const FURTHEST = 8; // squares

/** The pieces stand up one after the other, from `square` outwards. `up` goes from 0 to 1. */
function raise(stage, square, up) {
  const center = stage.placeOf(square);
  for (const piece of stage.pieces.values()) {
    const late = Math.min(1, piece.position.distanceTo(center) / FURTHEST) * WAVE;
    piece.scale.y = lerp(FLAT, 1, smoothstep(up, late, late + 1 - WAVE));
  }
}

/** From 0, the player's view in 3D, to 1, the flat board. If that is tilted, so is the picture then: see battlefield.css. */
function flatten(stage, share) {
  stage.above = share;
  stage.container.style.setProperty("--flat", share);
}

function settle(stage) {
  for (const piece of stage.pieces.values()) piece.scale.y = 1;
  flatten(stage, 0);
}

export const PASSAGE = {
  arrive(stage, { from, to, covered }) {
    const piece = stage.pieceOn(to);
    if (!piece) return NOTHING;
    if (from) piece.position.copy(stage.placeOf(from)); // it hasn't moved yet
    stage.showBadge(false);
    let hidden = false;
    return {
      update(p) {
        const shown = smoothstep(p, 0, 0.3);
        stage.container.style.opacity = shown;
        if (shown === 1 && !hidden) {
          hidden = true;
          covered?.();
        }
        raise(stage, from ?? to, clamp((p - 0.26) / 0.66, 0, 1));
        flatten(stage, 1 - smoothstep(p, 0.3, 1));
      },
      dispose() {
        settle(stage);
        piece.position.copy(stage.placeOf(to));
        stage.showBadge(true);
      },
    };
  },

  depart(stage, { to }) {
    return {
      update(p) {
        flatten(stage, smoothstep(p, 0, 0.72));
        raise(stage, to, 1 - clamp((p - 0.1) / 0.66, 0, 1));
        stage.container.style.opacity = 1 - smoothstep(p, 0.72, 1);
      },
      dispose: () => settle(stage),
    };
  },
};
