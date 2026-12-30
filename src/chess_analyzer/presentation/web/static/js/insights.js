// The Insights page: patterns across saved reviews for the names you choose.
import { fetchInsights } from "./api.js";
import { el } from "./dom.js";
import { reviewLink } from "./links.js";
import { chosenNames, setUpPlayerPicker } from "./players.js";
import { progressSection } from "./progress.js";
import { TAGS, badge, moveLabel } from "./score.js";

const ERROR_TAGS = ["inaccuracy", "mistake", "blunder"];
const $ = (id) => document.getElementById(id);
const capitalize = (text) => text[0].toUpperCase() + text.slice(1);
const percent = (value) => (value === null ? "–" : `${value.toFixed(1)}%`);

let request = new AbortController();

async function start() {
  if (await setUpPlayerPicker($("players"), () => refresh().catch(showError))) return refresh();
  $("message").textContent = "No saved reviews yet. Review a game first, then come back.";
}

async function refresh() {
  request.abort();
  request = new AbortController();
  const { signal } = request;
  $("error").hidden = true;
  const names = chosenNames($("players"));
  $("message").textContent = names.length ? "" : "Tick your name to see your patterns.";
  $("report").hidden = !names.length;
  if (!names.length) return;
  try {
    const insights = await fetchInsights(names, signal);
    $("report").replaceChildren(...sections(insights));
  } catch (error) {
    if (!signal.aborted) throw error;
  }
}

function sections(insights) {
  return [
    section("Overview", el("p", {}, headline(insights)), sidesTable(insights.sides)),
    section("Progress", ...progressSection(insights.progress, table)),
    section("By game phase", groupTable("Phase", insights.phases), el("p", { className: "soft" },
      ERROR_TAGS.map((tag) => `${TAGS[tag].symbol} ${TAGS[tag].label.toLowerCase()}`).join(", "))),
    section("By opening", ...openings(insights.openings)),
    section("By piece moved", groupTable("Piece", insights.pieces)),
    section("Costliest moves", costliest(insights.costliest_moves)),
  ];
}

const section = (title, ...content) => el("section", { className: "panel" }, el("h2", {}, title), ...content);

function headline({ games, weakest_phase, phases, mates }) {
  const parts = [`${games} ${games === 1 ? "game" : "games"} reviewed.`];
  parts.push(weakest_phase
    ? `You lose the most in the ${weakest_phase}: ${phases[weakest_phase].average_loss.toFixed(1)} points of winning chances per move.`
    : "Review more games to see which phase costs you the most.");
  if (mates.allowed || mates.missed) {
    parts.push(`Forced mates allowed: ${mates.allowed}. Missed: ${mates.missed}.`);
  }
  return parts.join(" ");
}

function sidesTable(sides) {
  return table(["Playing as", "Games", "Won", "Drawn", "Lost", "Accuracy"],
    Object.entries(sides).map(([side, record]) =>
      [capitalize(side), record.games, record.wins, record.draws, record.losses, percent(record.accuracy)]));
}

function groupTable(name, groups) {
  const largest = Math.max(...Object.values(groups).map((group) => group.average_loss));
  const headings = [name, "Moves", "Points lost per move", "Accuracy",
    ...ERROR_TAGS.map((tag) => el("span", { title: TAGS[tag].label }, ...badge(tag),
      el("span", { className: "hidden-label" }, TAGS[tag].label)))];
  return table(headings, Object.entries(groups).map(([key, group]) => [
    capitalize(key), group.moves, group.moves ? lossBar(group.average_loss, largest) : "–",
    percent(group.accuracy), ...ERROR_TAGS.map((tag) => group.errors[tag]),
  ]));
}

function openings(records) {
  if (!records.length) return [el("p", { className: "soft" }, "None of these games reached a named opening.")];
  const largest = Math.max(...records.map(({ opening_loss }) => opening_loss ?? 0));
  const rows = records.map(({ name, side, record, opening_loss }) => [
    `${name} (${side === "white" ? "White" : "Black"})`,
    record.games, record.wins, record.draws, record.losses, percent(record.accuracy),
    opening_loss === null ? "–" : lossBar(opening_loss, largest),
  ]);
  return [
    table(["Opening", "Games", "Won", "Drawn", "Lost", "Accuracy", "Points lost per opening move"], rows),
    el("p", { className: "soft" }, "Your most played openings, by the colour you had. "
      + "Accuracy covers the whole game; the last column only your moves in the opening phase."),
  ];
}

function lossBar(loss, largest) {
  const bar = el("i");
  bar.style.width = `${largest ? (loss / largest) * 100 : 0}%`;
  return el("div", { className: "loss-bar" }, el("span", { ariaHidden: "true" }, bar), loss.toFixed(1));
}

function costliest(moves) {
  if (!moves.length) return el("p", { className: "soft" }, "No inaccuracies, mistakes or blunders. Well played!");
  return el("ol", { className: "costliest" }, ...moves.map(({ review_id, white, black, phase, move }) =>
    el("li", {}, el("a", { href: `/${reviewLink(review_id, move.ply)}` },
      el("span", {}, el("strong", {}, moveLabel(move)), " ", ...badge(move.classification),
        `  best was ${move.best.san}`),
      el("span", { className: "soft" },
        `${white} vs ${black}, ${phase}, ${move.win_probability_loss.toFixed(0)} points lost`)))));
}

function table(headings, rows) {
  return el("div", { className: "table-scroll" }, el("table", {},
    el("thead", {}, el("tr", {}, ...headings.map((heading) => el("th", { scope: "col" }, heading)))),
    el("tbody", {}, ...rows.map(([label, ...cells]) => el("tr", {},
      el("th", { scope: "row" }, label),
      ...cells.map((cell) => el("td", {}, cell instanceof Node ? cell : String(cell))))))));
}

function showError(error) {
  $("report").hidden = true;
  $("error").textContent = error.message;
  $("error").hidden = false;
}

start().catch(showError);
