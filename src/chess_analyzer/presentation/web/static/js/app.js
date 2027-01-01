// Connects the three steps on the page: username, list of games, review of one game.
// The address says which review is open, so refreshing and the back button work.
import { fetchGames, fetchReview, streamAnalysis } from "./api.js";
import { Battlefield } from "./battlefield/battlefield.js";
import { chosenLoadout } from "./battlefield/loadout.js";
import { CinematicController } from "./cinematics/controller.js";
import { canVisit } from "./cinematics/rules.js";
import { animationSettings } from "./cinematics/settings.js";
import { sound } from "./cinematics/sound.js";
import { renderGames, sideOf } from "./games.js";
import { parseReviewLink, reviewLink } from "./links.js";
import { AnimationSettingsPanel } from "./panels/animation-settings-panel.js";
import { BattlefieldSelectionPanel } from "./panels/battlefield-selection-panel.js";
import { SettingsPanel } from "./panels/settings-panel.js";
import { Tabs } from "./panels/tabs.js";
import { ViewModeToggle } from "./panels/view-mode-toggle.js";
import { ZoomControls, ZOOM_STEP } from "./panels/zoom-controls.js";
import { ReviewView } from "./review-view.js";
import { loadViewMode } from "./view-mode.js";

const STORAGE_KEY = "chesscom-username";
const ANALYSING = "#analysing"; // the address until a new review is saved
const $ = (id) => document.getElementById(id);

let username = localStorage.getItem(STORAGE_KEY);
let page = null; // the listed games, once loaded: { games, next_limit }
let listRequest = new AbortController();
let reviewRequest = new AbortController();
const viewMode = loadViewMode();
const loadout = chosenLoadout();
const animations = animationSettings();
const cinematics = new CinematicController({
  state: () => ({ is3D: viewMode.is3D || battlefield.visiting, settings: animations.value }),
  extras: { sound },
  onChange: () => animationPanel.update(),
});
const battlefield = new Battlefield({ container: $("battlefield"), board: $("board"), canZoom: true }, loadout.value, {
  viewMode, cinematics, canVisit: (tag) => canVisit({ settings: animations.value }, tag), onDraw: () => { animationPanel.update(); updatePreview(); },
});
loadout.subscribe((value) => battlefield.use(value));
animations.subscribe(() => battlefield.prepareVisits());

const tabs = new Tabs($("tabs"));
new ViewModeToggle($("view-mode"), viewMode);
new ZoomControls($("zoom"), { viewMode, battlefield });
const battlefieldPanel = new BattlefieldSelectionPanel({ loadout, viewMode });
const animationPanel = new AnimationSettingsPanel({ settings: animations, viewMode, battlefield, cinematics });
new SettingsPanel({ loadout, animations, viewMode });
const review = new ReviewView(battlefield);

function show(step) {
  cinematics.cancel();
  for (const id of ["connect", "games", "review"]) $(id).hidden = id !== step;
  $("account").hidden = !username;
  $("account-name").textContent = username ?? "";
}

/** The preview shows the position on the board, while it can be seen. */
function updatePreview() {
  if (battlefield.scene && tabs.current === "battlefield-panel") battlefieldPanel.open(battlefield.scene);
}

function showError(step, error) {
  $(`${step}-error`).textContent = error?.message ?? "";
  $(`${step}-error`).hidden = !error;
}

/** Show whatever the address points to. */
function route() {
  reviewRequest.abort(); // leaving a game that is still being analysed stops it
  const target = parseReviewLink(location.hash);
  if (target) return openReview(target);
  if (!username) {
    show("connect");
    return $("username").focus();
  }
  show("games");
  if (page) renderPage(); // some games may have been reviewed since
  else loadGames();
}

async function connect() {
  const name = $("username").value.trim();
  showError("connect", null);
  $("connect-button").disabled = true;
  $("connect-button").textContent = "Finding your games…";
  try {
    page = await fetchGames(name);
    username = name;
    localStorage.setItem(STORAGE_KEY, name);
    route();
  } catch (error) {
    showError("connect", error);
  } finally {
    $("connect-button").disabled = false;
    $("connect-button").textContent = "Show my games";
  }
}

function disconnect() {
  listRequest.abort();
  localStorage.removeItem(STORAGE_KEY);
  username = page = null;
  $("username").value = "";
  if (location.hash) location.hash = ""; // which calls route()
  else route();
}

async function loadGames(limit) {
  listRequest.abort();
  listRequest = new AbortController();
  const { signal } = listRequest;
  showError("games", null);
  $("refresh").disabled = $("more").disabled = true;
  $("games-status").textContent = "Loading your games from Chess.com…";
  try {
    page = await fetchGames(username, limit, signal);
    renderPage();
  } catch (error) {
    if (signal.aborted) return;
    $("games-status").textContent = "";
    showError("games", error);
  }
  $("refresh").disabled = $("more").disabled = false;
}

function renderPage() {
  const { games, next_limit } = page;
  renderGames($("game-list"), games, username, openGame);
  $("games-status").textContent = games.length
    ? "Pick a game to review it." : "This player has no standard games yet.";
  $("more").hidden = next_limit === null;
}

function openGame(game) {
  if (game.review_id !== null) {
    location.hash = reviewLink(game.review_id); // which calls route()
    return;
  }
  history.pushState(null, "", ANALYSING);
  analyse(game);
}

function startReview() {
  reviewRequest.abort();
  reviewRequest = new AbortController();
  showError("review", null);
  show("review");
  scrollTo(0, 0);
  return reviewRequest.signal;
}

async function analyse(game) {
  const signal = startReview();
  tabs.open("analysis-panel");
  review.begin({ headers: game.headers, total: game.ply_count, flipped: playedBlack(game.headers) });
  try {
    for await (const event of streamAnalysis(game.pgn, signal)) {
      if (event.type === "start") review.setStart(event.initial_fen);
      else if (event.type === "move") review.addMove(event.move);
      else if (event.type === "error") throw new Error(event.message);
      else if (event.type === "done") {
        review.finish(event);
        if (event.warning) return showError("review", new Error(event.warning));
        game.review_id = event.review_id;
        // Unlike setting location.hash, this doesn't open the review a second time.
        return history.replaceState(null, "", reviewLink(event.review_id));
      }
    }
    throw new Error("The connection was lost before the analysis finished.");
  } catch (error) {
    if (signal.aborted) return;
    review.stop();
    showError("review", error);
  }
}

async function openReview({ id, ply }) {
  const signal = startReview();
  tabs.open("analysis-panel");
  review.clear();
  try {
    const saved = await fetchReview(id, signal);
    const { headers, initial_fen, moves } = saved;
    review.begin({ headers, total: moves.length, flipped: playedBlack(headers) });
    review.setStart(initial_fen);
    review.setMoves(moves);
    review.finish(saved);
    review.goTo(ply);
  } catch (error) {
    if (!signal.aborted) showError("review", error);
  }
}

const playedBlack = (headers) => sideOf(headers, username) === "black";

$("connect-form").addEventListener("submit", (event) => {
  event.preventDefault();
  connect();
});
$("disconnect").addEventListener("click", disconnect);
tabs.onOpen(updatePreview);
$("refresh").addEventListener("click", () => loadGames());
$("more").addEventListener("click", () => loadGames(page.next_limit));
document.addEventListener("keydown", (event) => {
  if ($("review").hidden || event.ctrlKey || event.metaKey || event.altKey) return;
  const action = {
    Escape: () => cinematics.cancel(),
    r: () => battlefield.replay(),
    v: () => viewMode.set(viewMode.is3D ? "2d" : "3d"),
    "+": () => battlefield.zoom(ZOOM_STEP),
    "=": () => battlefield.zoom(ZOOM_STEP), // the same key without Shift
    "-": () => battlefield.zoom(1 / ZOOM_STEP),
    0: () => battlefield.zoom(),
  }[event.key];
  if (action) action();
  else review.handleKey(event);
});
window.addEventListener("hashchange", route);

// Refreshing halfway through an analysis goes back to the list.
if (location.hash === ANALYSING) history.replaceState(null, "", location.pathname);
route();
