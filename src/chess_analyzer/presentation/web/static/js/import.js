// The Import page: find recent games online, then review the chosen ones.
import { downloadGames, fetchSources, streamAnalysis } from "./api.js";
import { el } from "./dom.js";
import { reviewLink } from "./links.js";

const STORAGE_KEY = "import-from";
// Overlapping games keeps every engine busy while one game is finishing. The server
// limits the engines, so this is not a load setting. Browsers allow about six
// connections to a server, which other open pages need too.
const GAMES_AT_ONCE = 3;
const $ = (id) => document.getElementById(id);

let rows = []; // one per game: { game, checkbox, note }
let running = null; // the AbortController of the current batch

async function start() {
  const { sources, default_games, max_games } = await fetchSources();
  $("source").replaceChildren(...sources.map(({ id, label }) => el("option", { value: id }, label)));
  $("count").max = max_games;
  $("count").value = default_games;
  const last = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
  if (last) [$("source").value, $("username").value] = [last.source, last.username];
}

async function find() {
  const [source, username] = [$("source").value, $("username").value.trim()];
  showError(null);
  $("find").disabled = true;
  $("find").textContent = "Finding…";
  try {
    const games = await downloadGames(source, username, Number($("count").value));
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ source, username }));
    showGames(games);
  } catch (error) {
    $("results").hidden = true;
    showError(error);
  } finally {
    $("find").disabled = false;
    $("find").textContent = "Find games";
  }
}

function showGames(games) {
  rows = games.map((game) => {
    const reviewed = game.review_id !== null;
    const checkbox = el("input", { type: "checkbox", checked: !reviewed, disabled: reviewed, onchange: countSelected });
    const row = { game, checkbox, note: el("span", { className: "note" }) };
    if (reviewed) linkReview(row, game.review_id);
    return row;
  });
  $("games").replaceChildren(...rows.map(({ game, checkbox, note }) => {
    const { White, Black, Result, UTCDate, Date: date } = game.headers;
    const moves = Math.ceil(game.ply_count / 2);
    return el("li", {}, el("label", {}, checkbox, el("span", {},
      el("span", {}, `${White} vs ${Black} (${Result})`),
      el("span", { className: "soft" }, `${UTCDate ?? date ?? ""}, ${moves} ${moves === 1 ? "move" : "moves"}`))), note);
  }));
  $("results").hidden = false;
  $("status").textContent = games.length ? "" : "No standard games found for this player.";
  countSelected();
}

const selected = () => rows.filter(({ checkbox }) => checkbox.checked && !checkbox.disabled);

function countSelected() {
  const count = selected().length;
  $("start").textContent = `Review ${count} ${count === 1 ? "game" : "games"}`;
  $("start").disabled = count === 0;
}

/** Review the selected games. The server saves each as it finishes. */
async function reviewSelected() {
  const batch = selected();
  const waiting = [...batch];
  const shares = new Map(); // how far along each game is, 0 to 1
  running = new AbortController();
  const { signal } = running;
  let done = 0;
  let failures = 0;

  const report = () => {
    $("status").textContent = `${done + failures} of ${batch.length} finished. Keep this page open.`;
    $("progress").value = [...shares.values()].reduce((sum, share) => sum + share, 0);
  };
  const work = async () => {
    while (waiting.length && !signal.aborted) {
      const row = waiting.shift();
      try {
        await review(row, (share) => {
          shares.set(row, share);
          report();
        }, signal);
        done++;
      } catch (error) {
        row.note.textContent = signal.aborted ? "" : `Failed: ${error.message}`;
        if (signal.aborted) return;
        failures++;
      }
      shares.set(row, 1);
      report();
    }
  };

  setBusy(true);
  $("progress").max = batch.length;
  report();
  await Promise.all(Array.from({ length: GAMES_AT_ONCE }, work));
  $("status").textContent = `${signal.aborted ? "Stopped. " : ""}${done} of ${batch.length} reviewed`
    + `${failures ? `, ${failures} failed` : ""}.`;
  running = null;
  setBusy(false);
}

async function review(row, onProgress, signal) {
  row.note.textContent = "Reviewing…";
  onProgress(0);
  for await (const event of streamAnalysis(row.game.pgn, 1, signal)) {
    if (event.type === "move") onProgress(event.move.ply / row.game.ply_count);
    if (event.type === "error") throw new Error(event.message);
    if (event.type === "done") {
      if (event.warning) throw new Error(event.warning);
      return linkReview(row, event.review_id);
    }
  }
  throw new Error("The connection was lost.");
}

function linkReview({ checkbox, note }, id) {
  checkbox.checked = false;
  checkbox.disabled = true;
  // A new tab, so that opening one review doesn't interrupt the others.
  note.replaceChildren(el("a", { href: `/${reviewLink(id)}`, target: "_blank" }, "Open review"));
}

function setBusy(busy) {
  $("start").hidden = $("toggle").hidden = busy;
  $("stop").hidden = $("progress").hidden = !busy;
  $("find").disabled = busy;
  for (const { checkbox, note } of rows) {
    checkbox.disabled = busy || note.querySelector("a") !== null;
  }
  countSelected();
}

function showError(error) {
  $("error").textContent = error?.message ?? "";
  $("error").hidden = !error;
}

$("search").addEventListener("submit", (event) => {
  event.preventDefault();
  find();
});
$("start").addEventListener("click", reviewSelected);
$("stop").addEventListener("click", () => running?.abort());
$("toggle").addEventListener("click", () => {
  const available = rows.filter(({ checkbox }) => !checkbox.disabled);
  const check = available.some(({ checkbox }) => !checkbox.checked);
  for (const { checkbox } of available) checkbox.checked = check;
  countSelected();
});
window.addEventListener("beforeunload", (event) => {
  if (running) event.preventDefault(); // the browser asks before leaving
});

start().catch(showError);
