// What there is to see on the board, as plain data. It knows nothing about themes or
// how things are drawn, and renderers know nothing about chess or the engine.

const FILES = "abcdefgh";

/**
 * Moves are UCI strings such as "g1f3".
 * `tag` is the verdict on the last move, and `celebrate` asks for its animation.
 * `targets` are squares to mark as possible destinations, such as ["e4"].
 */
export function createScene({ fen, flipped = false, lastMove, tag, celebrate = false, arrow, targets = [] }) {
  return {
    pieces: parsePieces(fen),
    flipped,
    lastMove: lastMove ? { ...squaresOf(lastMove), tag, celebrate } : null,
    arrow: arrow ? squaresOf(arrow) : null,
    targets,
  };
}

const squaresOf = (uci) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4) });

/** Column and row from the top left corner, as the player sees the board. */
export function positionOf(square, flipped) {
  const file = FILES.indexOf(square[0]);
  const rank = Number(square[1]);
  return flipped ? { column: 7 - file, row: rank - 1 } : { column: file, row: 8 - rank };
}

/** All squares in reading order, as the player sees the board. */
export function squares(flipped) {
  return Array.from({ length: 64 }, (_, i) => {
    const file = flipped ? 7 - (i % 8) : i % 8;
    const rank = flipped ? (i >> 3) + 1 : 8 - (i >> 3);
    return { name: FILES[file] + rank, file: FILES[file], rank, dark: (file + rank) % 2 === 1 };
  });
}

/** The pieces by square, such as { e1: { side: "white", type: "K" } }. */
function parsePieces(fen) {
  const pieces = {};
  fen.split(" ")[0].split("/").forEach((row, index) => {
    let file = 0;
    for (const symbol of row) {
      if (/\d/.test(symbol)) {
        file += Number(symbol);
      } else {
        const type = symbol.toUpperCase();
        pieces[FILES[file++] + (8 - index)] = { side: symbol === type ? "white" : "black", type };
      }
    }
  });
  return pieces;
}
