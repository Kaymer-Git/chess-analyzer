// The list of a player's recent games.
import { el } from "./dom.js";

const WINNERS = { "1-0": "white", "0-1": "black" };

/** Which colour this player had, or null if they weren't in the game. */
export function sideOf(headers, username) {
  const is = (name) => name?.toLowerCase() === username?.toLowerCase();
  return is(headers.White) ? "white" : is(headers.Black) ? "black" : null;
}

export function renderGames(list, games, username, onOpen) {
  list.hidden = !games.length;
  list.replaceChildren(...games.map((game) => {
    const { headers } = game;
    const side = sideOf(headers, username) ?? "white";
    const [opponent, rating] = side === "white"
      ? [headers.Black, headers.BlackElo] : [headers.White, headers.WhiteElo];
    const result = resultFor(headers.Result, side);
    return el("li", {}, el("button", { type: "button", onclick: () => onOpen(game) },
      el("span", { className: `result ${result.toLowerCase()}` }, result),
      el("span", {}, el("strong", {}, `vs ${opponent ?? "?"}${rating ? ` (${rating})` : ""}`),
        el("span", { className: "soft" }, describe(game, side))),
      el("span", { className: "soft" }, game.review_id === null ? "" : "Reviewed")));
  }));
}

function resultFor(result, side) {
  if (result === "1/2-1/2") return "Drawn";
  if (!(result in WINNERS)) return "–";
  return WINNERS[result] === side ? "Won" : "Lost";
}

function describe({ headers, ply_count }, side) {
  const moves = Math.ceil(ply_count / 2);
  return [
    side === "white" ? "White" : "Black",
    timeControl(headers.TimeControl),
    `${moves} ${moves === 1 ? "move" : "moves"}`,
    finishedOn(headers),
  ].filter(Boolean).join(", ");
}

/** "180+2" is seconds plus increment; "1/86400" is one move per that many seconds. */
function timeControl(text = "") {
  const daily = /^1\/(\d+)$/.exec(text);
  if (daily) {
    const days = daily[1] / 86400;
    return `${days} ${days === 1 ? "day" : "days"} a move`;
  }
  const live = /^(\d+)(?:\+(\d+))?$/.exec(text);
  if (!live) return "";
  const base = live[1] < 60 ? `${live[1]} sec` : `${live[1] / 60} min`;
  return live[2] ? `${base} + ${live[2]} sec` : base;
}

/** Chess.com lists games by when they ended, which for daily games is long after the start. */
function finishedOn({ EndDate, EndTime = "12:00:00" }) {
  const date = new Date(`${EndDate?.replaceAll(".", "-")}T${EndTime}Z`);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(undefined, { dateStyle: "medium" });
}
