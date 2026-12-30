// Turning scores and verdicts into something to display.

// Lichess's fitted curve from centipawns to winning chances.
const WIN_CURVE = 0.00368208;

/** Symbols follow standard chess annotation. Tags without one are unremarkable. */
export const TAGS = {
  best: { label: "Best", symbol: "★" },
  good: { label: "Good", symbol: "" },
  inaccuracy: { label: "Inaccuracy", symbol: "?!" },
  mistake: { label: "Mistake", symbol: "?" },
  blunder: { label: "Blunder", symbol: "??" },
};

export const isError = (move) => ["inaccuracy", "mistake", "blunder"].includes(move.classification);

export function formatScore(score, decimals = 2) {
  if (score.mate_winner) {
    if (score.mate_in === 0) return "#";
    return `${score.mate_winner === "white" ? "" : "-"}#${score.mate_in}`;
  }
  const pawns = score.centipawns / 100;
  return (pawns > 0 ? "+" : "") + pawns.toFixed(decimals);
}

/** White's winning chances, 0 to 100. */
export function whiteChances(score) {
  if (score.mate_winner) return score.mate_winner === "white" ? 100 : 0;
  return 100 / (1 + Math.exp(-WIN_CURVE * score.centipawns));
}

export const moveLabel = (move) =>
  `${move.move_number}${move.side === "white" ? "." : "..."} ${move.played.san}`;
