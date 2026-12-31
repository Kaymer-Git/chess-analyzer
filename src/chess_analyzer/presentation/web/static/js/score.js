// Turning scores and verdicts into something to display.
import { el } from "./dom.js";

/** From best to worst. Symbols follow standard chess annotation where there is one. */
export const TAGS = {
  brilliant: { label: "Brilliant", symbol: "!!" },
  great: { label: "Great", symbol: "!" },
  best: { label: "Best", symbol: "★" },
  excellent: { label: "Excellent", symbol: "✦" },
  good: { label: "Good", symbol: "✓" },
  inaccuracy: { label: "Inaccuracy", symbol: "?!" },
  mistake: { label: "Mistake", symbol: "?" },
  blunder: { label: "Blunder", symbol: "??" },
};

export const MATE_NOTES = {
  allowed: "allows a forced mate",
  missed: "misses a forced mate",
};

/** Great and brilliant moves get a cinematic. */
export const isSpecial = (move) => ["brilliant", "great"].includes(move.classification);
export const isError = (move) => ["inaccuracy", "mistake", "blunder"].includes(move.classification);
export const isBest = (move) => move.played.uci === move.best.uci;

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

/** A verdict's colours, from the style sheet. */
export function tagColors(tag) {
  const probe = badge(tag);
  document.body.append(probe);
  const { backgroundColor, color } = getComputedStyle(probe);
  probe.remove();
  return { color: backgroundColor, ink: color };
}

export const badge = (tag) =>
  el("span", { className: `badge ${tag}`, ariaHidden: "true" }, TAGS[tag].symbol);
