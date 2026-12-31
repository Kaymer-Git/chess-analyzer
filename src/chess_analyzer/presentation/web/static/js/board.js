import { el, svg } from "./dom.js";
import { badge } from "./score.js";

const FILES = "abcdefgh";
const SPARKS = 10;

/**
 * Draw a position. `lastMove` and `arrow` are UCI strings such as "g1f3", and
 * `tag` is the verdict on the last move. `celebrate` plays the animation that
 * great and brilliant moves have.
 */
export function renderBoard(container, { fen, flipped, lastMove, tag, celebrate, arrow }) {
  const pieces = parseFen(fen);
  const moved = lastMove ? [lastMove.slice(0, 2), lastMove.slice(2, 4)] : [];
  const squares = [];
  for (let row = 0; row < 8; row++) {
    for (let column = 0; column < 8; column++) {
      const file = flipped ? 7 - column : column;
      const rank = flipped ? row + 1 : 8 - row;
      const name = FILES[file] + rank;
      const square = el("div", { className: "square" });
      square.dataset.square = name;
      square.classList.toggle("dark", (file + rank) % 2 === 1);
      square.classList.toggle("moved", moved.includes(name));
      if (tag && moved.includes(name)) square.classList.add(tag);
      if (pieces[name]) {
        square.append(el("img", { src: `/pieces/${pieces[name]}.svg`, alt: "", draggable: false }));
      }
      if (tag && name === moved[1]) {
        square.append(badge(tag));
        if (celebrate) addCelebration(square, lastMove, tag, flipped);
      }
      if (column === 0) square.append(el("small", { className: "rank" }, String(rank)));
      if (row === 7) square.append(el("small", { className: "file" }, FILES[file]));
      squares.push(square);
    }
  }
  container.replaceChildren(...squares);
  if (arrow) container.append(drawArrow(arrow, flipped));
}

/** The piece glides in, then the badge pops with a ripple, and sparks if brilliant. */
function addCelebration(square, uci, tag, flipped) {
  const direction = flipped ? -1 : 1;
  square.classList.add("celebrate");
  // Where the piece comes from, in squares.
  square.style.setProperty("--from-x", direction * (FILES.indexOf(uci[0]) - FILES.indexOf(uci[2])));
  square.style.setProperty("--from-y", direction * (uci[3] - uci[1]));
  square.append(el("i", { className: "ripple" }));
  for (let i = 0; tag === "brilliant" && i < SPARKS; i++) {
    const spark = el("i", { className: "spark" });
    spark.style.setProperty("--angle", `${(360 / SPARKS) * i}deg`);
    square.append(spark);
  }
}

function parseFen(fen) {
  const pieces = {};
  fen.split(" ")[0].split("/").forEach((row, index) => {
    let file = 0;
    for (const symbol of row) {
      if (/\d/.test(symbol)) {
        file += Number(symbol);
      } else {
        const color = symbol === symbol.toUpperCase() ? "w" : "b";
        pieces[FILES[file++] + (8 - index)] = color + symbol.toUpperCase();
      }
    }
  });
  return pieces;
}

// Coordinates are in squares: the board is 8 by 8.
function drawArrow(uci, flipped) {
  const center = (square) => {
    const x = FILES.indexOf(square[0]) + 0.5;
    const y = 8 - Number(square[1]) + 0.5;
    return flipped ? [8 - x, 8 - y] : [x, y];
  };
  const [x1, y1] = center(uci.slice(0, 2));
  const [x2, y2] = center(uci.slice(2, 4));
  const length = Math.hypot(x2 - x1, y2 - y1);
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const head = length - 0.4;
  return svg("svg", { viewBox: "0 0 8 8" }, svg("path", {
    d: `M0 -.08 H${head} V-.24 L${length} 0 L${head} .24 V.08 H0 Z`,
    transform: `translate(${x1} ${y1}) rotate(${angle})`,
    fill: "var(--good)",
  }));
}
