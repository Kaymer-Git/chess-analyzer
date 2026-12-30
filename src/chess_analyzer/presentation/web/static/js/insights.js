// The Insights page: patterns across saved reviews for the names you choose.
import { fetchInsights, listPlayers } from "./api.js";
import { el } from "./dom.js";
import { reviewLink } from "./links.js";
import { TAGS, badge, moveLabel } from "./score.js";

const STORAGE_KEY = "my-names";
const ERROR_TAGS = ["inaccuracy", "mistake", "blunder"];
const $ = (id) => document.getElementById(id);
const capitalize = (text) => text[0].toUpperCase() + text.slice(1);
const percent = (value) => (value === null ? "–" : `${value.toFixed(1)}%`);

let request = new AbortController();

async function start() {
  const players = await listPlayers();
  if (!players.length) {
    $("message").textContent = "No saved reviews yet. Review a game first, then come back.";
    return;
  }
  const remembered = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
  let chosen = players.map(({ name }) => name).filter((name) => remembered.includes(name));
  // Whoever is in most of the reviews is probably the user.
  if (!chosen.length && players[0].reviews > (players[1]?.reviews ?? 0)) chosen = [players[0].name];

  $("player-list").replaceChildren(...players.map(({ name, reviews }) => el("label", {},
    el("input", { type: "checkbox", value: name, checked: chosen.includes(name), onchange: choose }),
    ` ${name} `, el("span", { className: "soft" }, String(reviews)))));
  $("players").hidden = false;
  await refresh();
}

const chosenNames = () => [...document.querySelectorAll("#player-list :checked")].map((box) => box.value);

function choose() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(chosenNames()));
  refresh().catch(showError);
}

async function refresh() {
  request.abort();
  request = new AbortController();
  const { signal } = request;
  $("error").hidden = true;
  const names = chosenNames();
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
    section("By game phase", groupTable("Phase", insights.phases), el("p", { className: "soft" },
      ERROR_TAGS.map((tag) => `${TAGS[tag].symbol} ${TAGS[tag].label.toLowerCase()}`).join(", "))),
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
