import { el, svg } from "./dom.js";

const FILES = "abcdefgh";

/** Draw a position. `lastMove` and `arrow` are UCI strings such as "g1f3". */
export function renderBoard(container, { fen, flipped, lastMove, arrow }) {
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
      if (pieces[name]) {
        square.append(el("img", { src: `/pieces/${pieces[name]}.svg`, alt: "", draggable: false }));
      }
      if (column === 0) square.append(el("small", { className: "rank" }, String(rank)));
      if (row === 7) square.append(el("small", { className: "file" }, FILES[file]));
      squares.push(square);
    }
  }
  container.replaceChildren(...squares);
  if (arrow) container.append(drawArrow(arrow, flipped));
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
