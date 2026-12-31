import { el, svg } from "./dom.js";
import { TAGS, formatScore, isError, isSpecial, moveLabel, shareAfter, shareBefore } from "./score.js";

/** Evaluation over the game. Click to jump to a move, hover for its details. */
export class EvaluationGraph {
  constructor(container, onSelect) {
    this.container = container;
    this.moves = [];
    this.total = 0;
    this.hover = el("i", { className: "hover", hidden: true });
    this.tip = el("div", { className: "tip", hidden: true });
    this.cursor = el("i", { className: "cursor" });
    container.addEventListener("click", (event) => onSelect(this.#indexAt(event)));
    container.addEventListener("pointermove", (event) => this.#showTip(this.#indexAt(event)));
    container.addEventListener("pointerleave", () => this.#hideTip());
  }

  render(moves, total) {
    this.moves = moves;
    this.total = total;
    this.#hideTip();
    if (!moves.length) return this.container.replaceChildren(this.cursor);

    const shares = [shareBefore(moves[0]), ...moves.map(shareAfter)];
    const points = shares.map((share, i) => `${this.#x(i)} ${100 - share}`);
    const drawing = svg("svg", { viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true" },
      svg("path", { class: "area", d: `M0 100 L${points.join(" L")} L${this.#x(moves.length)} 100 Z` }),
      svg("line", { class: "middle", x1: 0, x2: 100, y1: 50, y2: 50 }));
    const dots = moves.filter((move) => isError(move) || isSpecial(move)).map((move) => {
      const dot = el("i", { className: `dot ${move.classification}` });
      dot.style.left = `${this.#x(move.ply)}%`;
      dot.style.top = `${100 - shareAfter(move)}%`;
      return dot;
    });
    this.container.replaceChildren(drawing, this.hover, this.cursor, ...dots, this.tip);
  }

  select(index) {
    this.cursor.style.left = `${this.#x(index)}%`;
  }

  #x(index) {
    return this.total ? (index / this.total) * 100 : 0;
  }

  #indexAt(event) {
    const box = this.container.getBoundingClientRect();
    const index = Math.round(((event.clientX - box.left) / box.width) * this.total);
    return Math.max(0, Math.min(this.moves.length, index));
  }

  #showTip(index) {
    const move = this.moves[index - 1];
    if (!move) return this.#hideTip();
    this.tip.textContent =
      `${moveLabel(move)}  ${formatScore(move.score_after)}  ${TAGS[move.classification].label}`;
    this.hover.style.left = `${this.#x(index)}%`;
    this.tip.style.left = `clamp(80px, ${this.#x(index)}%, calc(100% - 80px))`;
    this.hover.hidden = this.tip.hidden = false;
  }

  #hideTip() {
    this.hover.hidden = this.tip.hidden = true;
  }
}
