// The one thing the rest of the app talks to. It connects a scene (what is on the board) and
// a theme (how it looks) to a renderer (how it is drawn), and starts cinematics.
//
// A renderer has setTheme(theme), draw(scene), render() and dispose(). One that can play
// cinematics also has `effects`, and one that has to load something a static prepare(theme). See docs/battlefields.md.
import { TAGS, tagColors } from "../score.js";
import { resolveTheme } from "./loadout.js";
import { FlatRenderer } from "./renderers/flat.js";

/** 3D is loaded on demand, because it is large. */
const RENDERERS = {
  "2d": () => FlatRenderer,
  "3d": async () => (await import("./renderers/three/renderer.js")).ThreeRenderer,
};

export class Battlefield {
  scene = null;
  renderer = null;

  /**
   * `viewMode` says whether to draw in 2D or 3D. `cinematics` is an optional
   * CinematicController. `onDraw` is called when another position is shown.
   */
  constructor(elements, loadout, { viewMode, cinematics = null, onDraw = () => {}, renderers = RENDERERS }) {
    Object.assign(this, { elements, loadout, viewMode, cinematics, onDraw, renderers });
    viewMode.subscribe(() => this.refresh());
    this.refresh();
  }

  /** Change the look. What is on the board stays as it is. */
  use(loadout) {
    this.loadout = loadout;
    return this.refresh();
  }

  /** Draw again after the look or the view mode changed. Nothing is replayed. */
  async refresh() {
    this.cinematics?.cancel();
    const { mode } = this.viewMode;
    if (mode !== this.mode) {
      this.mode = mode;
      try {
        let Renderer = this.renderers[mode]();
        // The old picture stays up while 3D is loading.
        if (Renderer instanceof Promise) Renderer = await Renderer;
        if (Renderer.prepare) await Renderer.prepare(resolveTheme(this.loadout));
        if (this.mode !== mode) return; // changed again meanwhile
        this.renderer?.dispose();
        this.renderer = null;
        this.renderer = new Renderer(this.elements);
      } catch (error) {
        if (mode !== "3d") throw error;
        console.warn("3D isn't available, so the board is drawn in 2D:", error);
        return this.viewMode.markUnavailable(); // which refreshes again
      }
      this.drawnMode = mode;
    }
    if (this.drawnMode !== mode) return; // still loading, and will use the latest look
    this.renderer.setTheme(resolveTheme(this.loadout));
    if (!this.scene) return;
    const { lastMove } = this.scene;
    this.renderer.draw({ ...this.scene, lastMove: lastMove && { ...lastMove, animate: false } });
  }

  draw(scene) {
    this.cinematics?.cancel();
    this.scene = scene;
    this.renderer?.draw(scene);
    if (scene.lastMove?.animate) this.play(scene.lastMove);
    this.onDraw(scene);
  }

  /** Play the current move's cinematic again. */
  replay() {
    if (this.scene?.lastMove) this.play(this.scene.lastMove);
  }

  /** The types of piece on the board. */
  get types() {
    return new Set(Object.values(this.scene?.pieces ?? {}).map(({ type }) => type));
  }

  /** Show a verdict's cinematic with a type of piece: the one just moved, or else one nearest to the middle. */
  preview(tag, type) {
    const { lastMove, pieces } = this.scene;
    const fromMiddle = (square) => Math.hypot("abcdefgh".indexOf(square[0]) - 3.5, Number(square[1]) - 4.5);
    const all = Object.keys(pieces).filter((square) => pieces[square].type === type);
    const nearest = all.sort((a, b) => fromMiddle(a) - fromMiddle(b))[0];
    const to = all.includes(lastMove?.to) ? lastMove.to : nearest;
    if (to) this.play({ from: null, to, tag });
  }

  /** The controller decides whether it may play. */
  play(move) {
    if (move.tag) this.cinematics?.play(this.eventFor(move), this.renderer);
  }

  /** Closer by a factor above 1, back to the whole board without one. Only 3D can do it. */
  zoom(factor) {
    this.renderer?.zoom?.(factor);
  }

  eventFor({ from, to, tag }) {
    const { side, type } = this.scene.pieces[to];
    const { color } = tagColors(tag);
    return { classification: tag, from, to, side, type, army: resolveTheme(this.loadout).armies[side].id, color, symbol: TAGS[tag].symbol };
  }
}
