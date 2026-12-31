// The one thing the rest of the app talks to. It connects a scene (what is on the board) and
// a theme (how it looks) to a renderer (how it is drawn), and starts cinematics.
//
// A renderer has setTheme(theme), draw(scene), render() and dispose(). One that can play
// cinematics also has `effects`. See docs/battlefields.md.
import { TAGS, tagColors } from "../score.js";
import { resolveTheme } from "./loadout.js";
import { FlatRenderer } from "./renderers/flat.js";

/** 3D is loaded on demand, because it is large. */
const RENDERERS = {
  flat: (elements) => new FlatRenderer(elements),
  "3d": async (elements) => {
    const { ThreeRenderer } = await import("./renderers/three/renderer.js");
    return new ThreeRenderer(elements);
  },
};

export class Battlefield {
  scene = null;
  renderer = null;
  fallback = false; // whether 3D was asked for but doesn't work here

  /** `cinematics` is an optional CinematicController. `onFallback` is called if 3D fails. */
  constructor(elements, loadout, { cinematics = null, onFallback = () => {}, renderers = RENDERERS } = {}) {
    Object.assign(this, { elements, cinematics, onFallback, renderers });
    this.use(loadout);
  }

  /** Change the look. What is on the board stays as it is. */
  async use(loadout) {
    this.loadout = loadout;
    this.cinematics?.cancel();
    const kind = loadout.view === "3d" && !this.fallback ? "3d" : "flat";
    if (kind !== this.kind) {
      this.kind = kind;
      this.renderer?.dispose();
      this.renderer = null;
      let renderer;
      try {
        renderer = this.renderers[kind](this.elements);
        if (renderer instanceof Promise) renderer = await renderer;
      } catch (error) {
        if (kind !== "3d") throw error;
        console.warn("3D isn't available, so the board is drawn flat:", error);
        this.fallback = true;
        this.onFallback();
        return this.use(this.loadout);
      }
      if (this.kind !== kind || this.renderer) return renderer.dispose(); // changed again meanwhile
      this.renderer = renderer;
    }
    if (!this.renderer) return; // still loading, and will use this loadout
    this.renderer.setTheme(resolveTheme(this.loadout));
    if (this.scene) this.renderer.draw(withoutAnimation(this.scene));
  }

  draw(scene) {
    this.cinematics?.cancel();
    this.scene = scene;
    if (!this.renderer) return;
    const animated = scene.lastMove?.animate && (this.cinematics?.settings().enabled ?? false);
    const calm = this.cinematics?.settings().reducedMotion;
    this.renderer.draw(animated && !calm ? scene : withoutAnimation(scene));
    if (animated && scene.lastMove.tag) this.cinematics.play(this.eventFor(scene.lastMove), this.renderer);
  }

  replay() {
    if (this.scene?.lastMove) this.draw({ ...this.scene, lastMove: { ...this.scene.lastMove, animate: true } });
  }

  /** Show a verdict's cinematic on the last piece moved, or on White's king. */
  preview(tag) {
    const { lastMove, pieces } = this.scene;
    const king = Object.keys(pieces).find((square) => pieces[square].side === "white" && pieces[square].type === "K");
    this.cinematics.play(this.eventFor({ from: null, to: king, ...lastMove, tag }), this.renderer);
  }

  eventFor({ from, to, tag }) {
    const { side, type } = this.scene.pieces[to];
    const { color } = tagColors(tag);
    return { classification: tag, from, to, side, type, army: resolveTheme(this.loadout).armies[side].id, color, symbol: TAGS[tag].symbol };
  }
}

const withoutAnimation = (scene) =>
  scene.lastMove ? { ...scene, lastMove: { ...scene.lastMove, animate: false } } : scene;
