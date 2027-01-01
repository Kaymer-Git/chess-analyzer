// Takes the 2D board to 3D for a great or brilliant move, and back.
//
// A 3D board lies over the flat one, hidden until it is needed and made ready in advance. The
// way there and back are effects of the cinematic itself (`arrive` and `depart`, see
// renderers/three/passage.js), so they are skipped and cleaned up together with it.
import { el } from "../dom.js";
import { positionOf } from "./scene.js";

const PATIENCE = 6; // seconds that a move waits for 3D to load. Later, it would only surprise.
const FADE = 0.35; // seconds, when it is skipped. As in battlefield.css.

export class Visit {
  /** `load` returns a promise of the 3D renderer's class. `onFail` is called if 3D doesn't work. */
  constructor({ board, cinematics, load, onFail = () => {}, layer = makeLayer(board) }) {
    Object.assign(this, { board, cinematics, load, onFail, layer });
    this.active = false; // a cinematic is playing in it
    this.ready = false;
  }

  /** Load 3D for this look and draw it once, unseen, because the first picture takes longest. */
  prepare(theme, scene) {
    if (this.failed || this.disposed) return Promise.resolve();
    const key = keyOf(theme);
    if (key === this.key) return this.preparing;
    this.key = key;
    this.ready = false;
    this.preparing = this.warmUp(theme, scene, key).catch((error) => {
      console.warn("Great and brilliant moves stay in 2D, because 3D isn't available:", error);
      this.failed = true;
      this.hide();
      this.onFail();
    });
    return this.preparing;
  }

  async warmUp(theme, scene, key) {
    const Renderer = await this.load();
    await Renderer.prepare?.(theme);
    if (this.disposed || key !== this.key) return;
    this.place();
    this.layer.show(0);
    this.stage ??= new Renderer({ container: this.layer.container, board: this.layer.board });
    await this.stage.setTheme(theme);
    if (this.disposed || key !== this.key) return;
    this.stage.draw(scene);
    await this.layer.drawn();
    if (key !== this.key) return;
    if (!this.active) this.hide();
    this.ready = true;
  }

  /**
   * Play an event in 3D. `scene` is what is on the board then, and `covered` is called once the flat
   * board can't be seen, or right away if it is out of sight already.
   */
  async play(event, scene, theme, covered = () => {}) {
    const request = (this.request = {});
    const isReady = () => this.ready && this.key === keyOf(theme);
    if (!isReady()) {
      covered(); // don't keep the move waiting
      covered = () => {};
      let timer;
      const patience = new Promise((resolve) => { timer = setTimeout(resolve, PATIENCE * 1000); });
      await Promise.race([this.prepare(theme, scene), patience]);
      clearTimeout(timer);
      if (!isReady() || this.request !== request) return;
    }
    const there = this.layer.visible; // from one great move to the next
    this.cinematics.cancel();
    this.request = request;
    clearTimeout(this.leaving);
    this.place();
    this.layer.show(there ? 1 : 0);
    this.stage.draw({ ...scene, lastMove: scene.lastMove && { ...scene.lastMove, animate: false } });
    if (there) covered();
    this.active = true;
    const closeUp = there ? null : this.layer.closeUp(event, scene.flipped);
    this.cinematics.play({ ...event, visit: there ? "stay" : "arrive", covered, closeUp }, this.stage, () => this.end(covered));
    if (!this.cinematics.playing) this.end(covered); // it was switched off
  }

  /** The cinematic is over, or was skipped: the last picture fades out. */
  end(covered) {
    covered();
    this.active = false;
    this.stage.hold();
    this.layer.fade();
    this.leaving = setTimeout(() => this.hide(), FADE * 1000);
  }

  /** Another position is shown, so a cinematic that is still loading isn't wanted any more. */
  forget() {
    this.request = null;
  }

  hide() {
    clearTimeout(this.leaving);
    this.layer.hide();
  }

  place() {
    this.layer.place();
  }

  dispose() {
    this.disposed = true;
    this.forget();
    this.hide();
    this.stage?.dispose();
    this.layer.remove();
  }
}

/** What has to be loaded again when it changes. */
const keyOf = ({ environment, armies }) => [environment.id, armies.white.id, armies.black.id].join();

/** The element over the board. */
function makeLayer(board) {
  const inner = el("div", { className: "board" });
  const container = el("div", { className: "visit", hidden: true }, inner);
  container.setAttribute("aria-hidden", "true"); // the flat board says what is on it
  board.parentElement.append(container);
  let copy = null;
  const clear = () => {
    copy?.remove();
    copy = null;
    inner.style.opacity = 1;
  };
  const place = () => {
    const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = board;
    Object.assign(container.style, { left: `${offsetLeft}px`, top: `${offsetTop}px`, width: `${offsetWidth}px`, height: `${offsetHeight}px` });
  };
  const following = new ResizeObserver(place);
  following.observe(board);
  return {
    container, board: inner, place,
    /** Whether 3D can be seen, also while it has only begun to fade out. */
    get visible() {
      return !container.hidden && getComputedStyle(container).opacity * getComputedStyle(inner).opacity > 0.5;
    },
    show(opacity) {
      clear();
      container.hidden = false;
      container.classList.remove("leaving");
      container.style.opacity = opacity;
    },
    fade() {
      container.classList.add("leaving");
      container.style.opacity = 0;
    },
    hide() {
      clear();
      container.hidden = true;
      container.classList.remove("leaving");
    },
    /** A copy of the flat board under the 3D one, to be enlarged around the piece before it moves. */
    closeUp({ from, to }, flipped) {
      const square = from ?? to;
      const squares = el("div", { className: "close-up" }, ...[...board.childNodes].map((node) => node.cloneNode(true)));
      const [start, end] = [square, to].map((name) => squares.querySelector(`[data-square="${name}"]`));
      // If the flat board shows the move already, it is taken back.
      if (start !== end && !start.querySelector("img")) start.append(end.querySelector("img"));
      const { column, row } = positionOf(square, flipped);
      squares.style.transformOrigin = `${(column + 0.5) * 12.5}% ${(row + 0.5) * 12.5}%`;
      copy = el("div", { className: "board" }, squares);
      container.prepend(copy);
      const own = copy;
      return {
        square,
        zoom(factor) {
          squares.style.transform = `scale(${factor})`;
        },
        remove: () => own.remove(),
      };
    },
    /** Two frames later, whatever was asked for has been drawn. */
    drawn: () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    remove() {
      following.disconnect();
      container.remove();
    },
  };
}
