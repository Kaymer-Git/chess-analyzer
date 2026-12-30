// Turning scores and verdicts into something to display.
import { el } from "./dom.js";

/** Symbols follow standard chess annotation. Tags without one are unremarkable. */
export const TAGS = {
  best: { label: "Best", symbol: "★" },
  good: { label: "Good", symbol: "" },
  inaccuracy: { label: "Inaccuracy", symbol: "?!" },
  mistake: { label: "Mistake", symbol: "?" },
  blunder: { label: "Blunder", symbol: "??" },
};

export const MATE_NOTES = {
  allowed: "allows a forced mate",
  missed: "misses a forced mate",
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

/** How far to fill the bar and graph for White, 0 to 100. A forced mate fills them. */
function whiteShare(score, winProbability) {
  if (score.mate_winner) return score.mate_winner === "white" ? 100 : 0;
  return winProbability;
}

export const shareBefore = (move) => whiteShare(move.score_before, move.win_probability_before);
export const shareAfter = (move) => whiteShare(move.score_after, move.win_probability_after);

export const moveLabel = (move) =>
  `${move.move_number}${move.side === "white" ? "." : "..."} ${move.played.san}`;

/** The annotation symbol as an array of nodes, empty for tags without one. */
export function badge(tag) {
  const { symbol } = TAGS[tag];
  return symbol ? [el("span", { className: `badge ${tag}`, ariaHidden: "true" }, symbol)] : [];
}
