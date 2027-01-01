// The way from the flat board to 3D and back. Seen from straight above, the 3D board covers
// the flat one exactly. On the way there the flat board zooms in on the piece that will move, 3D
// fades in up close, the soldiers rise from the board, and the camera comes down and backs off.
import * as THREE from "../../../../vendor/three.module.min.js";
import { NOTHING } from "./timing.js";

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const FLAT = 0.03; // how high a piece is that is still a picture on the board
const WAVE = 0.3; // part of the time by which the furthest pieces follow the first
const FURTHEST = 8; // squares
const CLOSE = 3; // how many times larger the piece gets
// When each part happens, as shares of the time. They overlap, so that the picture never stands still.
const ARRIVE = { zoom: [0, 0.46], fade: [0.3, 0.46], rise: [0.38, 0.9], descend: [0.46, 1] };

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
  stage.overhead = { zoom: 1, on: null };
  stage.unseen = false;
}

export const PASSAGE = {
  /**
   * `closeUp` is an enlargeable copy of the flat board: { square, zoom(factor), remove() }. The
   * 3D board behaves the same from above, so one can turn into the other at any moment.
   */
  arrive(stage, { from, to, closeUp, covered }) {
    const piece = stage.pieceOn(to);
    if (!piece) return NOTHING;
    if (from) piece.position.copy(stage.placeOf(from)); // it hasn't moved yet
    stage.showBadge(false);
    let hidden = false;
    const show = (p) => {
      const zoom = lerp(1, CLOSE, smoothstep(p, ...ARRIVE.zoom));
      closeUp.zoom(zoom);
      stage.overhead = { zoom, on: closeUp.square };
      const shown = smoothstep(p, ...ARRIVE.fade);
      stage.element.style.opacity = shown;
      stage.unseen = shown === 0; // so that the flat board can zoom smoothly
      raise(stage, closeUp.square, clamp(THREE.MathUtils.inverseLerp(...ARRIVE.rise, p), 0, 1));
      flatten(stage, 1 - smoothstep(p, ...ARRIVE.descend));
    };
    stage.container.style.opacity = 1;
    // Up close the pieces have finer models. Drawing them once now avoids a hitch on the way.
    show(ARRIVE.zoom[1]);
    stage.renderNow();
    show(0);
    return {
      update(p) {
        show(p);
        if (p < ARRIVE.fade[1] || hidden) return;
        hidden = true;
        covered?.();
        closeUp.remove();
      },
      // Skipped before 3D appeared, the copy of the flat board stays until all of it has faded out.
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
