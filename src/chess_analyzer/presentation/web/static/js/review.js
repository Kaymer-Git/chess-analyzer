// The text side of the review: move list, verdict on one move, player summary.
import { el } from "./dom.js";
import { MATE_NOTES, TAGS, formatScore, moveLabel } from "./score.js";

export class MoveList {
  constructor(container, onSelect) {
    this.container = container;
    this.onSelect = onSelect;
    this.clear();
  }

  clear() {
    this.buttons = [];
    this.container.replaceChildren();
  }

  add(move) {
    let row = this.container.lastElementChild;
    if (!row || move.side === "white") {
      row = el("li", {}, el("span", { className: "soft" }, `${move.move_number}.`));
      if (move.side === "black") row.append(el("span", {}, "…")); // game starts with Black
      this.container.append(row);
    }
    const button = el("button", { type: "button", className: move.classification },
      move.played.san, ...badge(move.classification),
      el("span", { className: "soft score" }, formatScore(move.score_after)));
    button.addEventListener("click", () => this.onSelect(move.ply));
    this.buttons.push(button);
    row.append(button);
  }

  select(index) {
    this.container.querySelector("[aria-current]")?.removeAttribute("aria-current");
    const button = this.buttons[index - 1];
    if (!button) return void (this.container.scrollTop = 0);
    button.setAttribute("aria-current", "true");
    // Scroll only the list; scrollIntoView would also move the page.
    const row = button.parentElement;
    const { scrollTop, clientHeight } = this.container;
    if (row.offsetTop < scrollTop) this.container.scrollTop = row.offsetTop;
    const bottom = row.offsetTop + row.offsetHeight;
    if (bottom > scrollTop + clientHeight) this.container.scrollTop = bottom - clientHeight;
  }
}

/** The mover's winning chances before and after, as in "62% → 48%". */
function chances(move) {
  const forMover = (white) => `${Math.round(move.side === "white" ? white : 100 - white)}%`;
  return `${forMover(move.win_probability_before)} → ${forMover(move.win_probability_after)}`;
}

export function renderVerdict(container, move) {
  if (!move) {
    container.replaceChildren(el("p", { className: "soft" }, "Starting position. Use ← and → to step through."));
    return;
  }
  const lines = [
    el("p", {}, el("strong", {}, moveLabel(move)), " ", ...badge(move.classification),
      ` ${TAGS[move.classification].label}`,
      move.mate_event ? `, ${MATE_NOTES[move.mate_event]}` : ""),
    el("p", { className: "soft" },
      `${formatScore(move.score_before)} → ${formatScore(move.score_after)}, centipawn loss ${move.centipawn_loss}`),
    el("p", { className: "soft" }, `${move.side === "white" ? "White" : "Black"}'s winning chances ${chances(move)}`),
  ];
  if (move.classification !== "best") {
    const line = move.best_line.slice(1, 6).map((step) => step.san).join(" ");
    lines.push(el("p", {}, "Best was ", el("strong", {}, move.best.san),
      el("span", { className: "soft" }, line && `, then ${line}`)));
  }
  container.replaceChildren(...lines);
}

export function renderSummary(table, players, headers) {
  const row = (label, value) => el("tr", {}, el("th", { scope: "row" }, ...[label].flat()),
    el("td", {}, String(value(players.white))), el("td", {}, String(value(players.black))));
  table.replaceChildren(
    el("thead", {}, el("tr", {}, el("th", {}, "Summary"),
      el("th", { scope: "col" }, headers.White ?? "White"), el("th", { scope: "col" }, headers.Black ?? "Black"))),
    el("tbody", {},
      row("Accuracy", (player) => (player.accuracy === null ? "–" : `${player.accuracy.toFixed(1)}%`)),
      row("Average centipawn loss", (player) => player.average_centipawn_loss.toFixed(1)),
      ...Object.entries(TAGS).map(([tag, { label }]) =>
        row([label, " ", ...badge(tag)], (player) => player.counts[tag]))),
  );
}

function badge(tag) {
  const { symbol } = TAGS[tag];
  return symbol ? [el("span", { className: `badge ${tag}`, ariaHidden: "true" }, symbol)] : [];
}
