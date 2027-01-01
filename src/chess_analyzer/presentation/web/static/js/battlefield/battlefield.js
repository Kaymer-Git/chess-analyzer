// The one thing the rest of the app talks to. It connects a scene (what is on the board) and
// a theme (how it looks) to a renderer (how it is drawn), and starts cinematics.
//
// A renderer has setTheme(theme), draw(scene), render() and dispose(). One that can play
// cinematics also has `effects`, and one that has to load something a static prepare(theme). See docs/battlefields.md.
import { TAGS, tagColors } from "../score.js";
import { SPECIAL } from "../cinematics/rules.js";
import { resolveTheme } from "./loadout.js";
import { FlatRenderer } from "./renderers/flat.js";
import { Visit } from "./visit.js";

/** 3D is loaded on demand, because it is large. */
const RENDERERS = {
  "2d": () => FlatRenderer,
  "3d": async () => (await import("./renderers/three/renderer.js")).ThreeRenderer,
};

const SETTLED = 400; // milliseconds
const once = (action) => () => {
  action?.();
  action = null;
};

export class Battlefield {
  scene = null;
  renderer = null;

  /**
   * `viewMode` says whether to draw in 2D or 3D. `cinematics` is an optional
   * CinematicController. `onDraw` is called when another position is shown. `canVisit` tells
   * whether the 2D board may turn to 3D for a verdict's cinematic.
   */
  constructor(elements, loadout, { viewMode, cinematics = null, onDraw = () => {}, canVisit = () => false, renderers = RENDERERS }) {
    Object.assign(this, { elements, loadout, viewMode, cinematics, onDraw, canVisit, renderers });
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
    this.visit?.forget();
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
    if (mode === "3d") this.leaveVisits();
    this.renderer.setTheme(resolveTheme(this.loadout));
    if (!this.scene) return;
    const { lastMove } = this.scene;
    this.renderer.draw({ ...this.scene, lastMove: lastMove && { ...lastMove, animate: false } });
    this.prepareVisits();
  }

  draw(scene) {
    this.cinematics?.cancel();
    this.visit?.forget();
    this.scene = scene;
    const { lastMove } = scene;
    // For a cinematic, the flat board keeps the position before the move until 3D covers it.
    const drawFlat = once(() => { if (this.scene === scene) this.renderer.draw(scene); });
    if (lastMove?.animate && this.visits(lastMove.tag)) this.playInVisit(lastMove, drawFlat);
    else {
      this.renderer?.draw(scene);
      if (lastMove?.animate) this.play(lastMove);
    }
    this.prepareVisits();
    this.onDraw(scene);
  }

  /** Whether the board is 2D, and shows this verdict's cinematic in 3D nevertheless. */
  visits(tag) {
    const flat = this.renderer && this.drawnMode === "2d" && this.mode === "2d";
    return Boolean(flat && this.cinematics && !this.viewMode.unavailable && tag && this.canVisit(tag));
  }

  /** Whether a cinematic is playing in 3D over the 2D board. */
  get visiting() {
    return this.visit?.active ?? false;
  }

  /** Load 3D before it is needed, once there is a position and the page has settled. */
  prepareVisits() {
    clearTimeout(this.preparing);
    if (!this.scene || !SPECIAL.some((tag) => this.visits(tag))) return;
    this.preparing = setTimeout(() => {
      if (SPECIAL.some((tag) => this.visits(tag))) this.visitor().prepare(resolveTheme(this.loadout), this.scene);
    }, SETTLED);
  }

  visitor() {
    return (this.visit ??= new Visit({
      board: this.elements.board, cinematics: this.cinematics, load: this.renderers["3d"],
      onFail: () => this.viewMode.markUnavailable(),
    }));
  }

  playInVisit(move, covered) {
    const theme = resolveTheme(this.loadout);
    return this.visitor().play(this.eventFor(move), this.scene, theme, covered);
  }

  leaveVisits() {
    this.visit?.dispose();
    this.visit = null;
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
    if (this.visits(move.tag)) this.playInVisit(move);
    else if (move.tag) this.cinematics?.play(this.eventFor(move), this.renderer);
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
