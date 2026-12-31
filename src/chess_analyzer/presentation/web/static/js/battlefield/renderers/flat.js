// Draws the battlefield with HTML, CSS and SVG. Styles are in battlefield.css.
import { el, svg } from "../../dom.js";
import { SPECIAL } from "../../cinematics/sequences.js";
import { badge } from "../../score.js";
import { pieceImage } from "../armies/index.js";
import { positionOf, squares } from "../scene.js";
import { applyEnvironment, clearEnvironment } from "./flat-environment.js";

const SPARKS = 10;

export class FlatRenderer {
  /** `container` holds everything, `board` is the square element for the squares. */
  constructor({ container, board }) {
    this.container = container;
    this.board = board;
  }

  setTheme({ environment, armies, tilted }) {
    this.armies = armies;
    applyEnvironment(this.container, environment);
    this.container.classList.toggle("tilted", tilted);
  }

  draw({ pieces, flipped, lastMove, arrow, targets }) {
    const nodes = squares(flipped).map(({ name, file, rank, dark }, i) => {
      const [column, row] = [i % 8, i >> 3];
      const square = el("div", { className: dark ? "square dark" : "square" });
      square.dataset.square = name;
      // Each square shows another part of the texture.
      square.style.setProperty("--part-x", column % 4);
      square.style.setProperty("--part-y", row % 4);
      if (name === lastMove?.from || name === lastMove?.to) {
        square.classList.add("moved");
        if (lastMove.tag) square.classList.add(lastMove.tag);
      }
      const piece = pieces[name];
      if (piece) {
        const src = pieceImage(this.armies[piece.side], piece.side, piece.type);
        square.append(el("img", { src, alt: "", draggable: false }));
      }
      if (targets.includes(name)) square.append(el("i", { className: piece ? "target capture" : "target" }));
      if (name === lastMove?.to && lastMove.tag) {
        square.append(badge(lastMove.tag));
        if (lastMove.animate && SPECIAL.includes(lastMove.tag)) addCelebration(square, lastMove, flipped);
      }
      if (column === 0) square.append(el("small", { className: "rank" }, String(rank)));
      if (row === 7) square.append(el("small", { className: "file" }, file));
      return square;
    });
    this.board.replaceChildren(...nodes);
    if (arrow) this.board.append(drawArrow(arrow, flipped));
  }

  render() {} // drawing is immediate

  dispose() {
    this.board.replaceChildren();
    this.container.classList.remove("tilted", "has-scenery");
    clearEnvironment(this.container);
  }
}

/** The piece glides in, then the badge pops with a ripple, and sparks if brilliant. */
function addCelebration(square, { from, to, tag }, flipped) {
  const start = positionOf(from, flipped);
  const end = positionOf(to, flipped);
  square.classList.add("celebrate");
  // Where the piece comes from, in squares.
  square.style.setProperty("--from-x", start.column - end.column);
  square.style.setProperty("--from-y", start.row - end.row);
  square.append(el("i", { className: "ripple" }));
  for (let i = 0; tag === "brilliant" && i < SPARKS; i++) {
    const spark = el("i", { className: "spark" });
    spark.style.setProperty("--angle", `${(360 / SPARKS) * i}deg`);
    square.append(spark);
  }
}

// Coordinates are in squares: the board is 8 by 8.
function drawArrow({ from, to }, flipped) {
  const start = positionOf(from, flipped);
  const end = positionOf(to, flipped);
  const [dx, dy] = [end.column - start.column, end.row - start.row];
  const length = Math.hypot(dx, dy);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const head = length - 0.4;
  return svg("svg", { viewBox: "0 0 8 8", class: "arrow" }, svg("path", {
    d: `M0 -.08 H${head} V-.24 L${length} 0 L${head} .24 V.08 H0 Z`,
    transform: `translate(${start.column + 0.5} ${start.row + 0.5}) rotate(${angle})`,
  }));
}
