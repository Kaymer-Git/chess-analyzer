// Holds the page state and connects the views to the server.
import {
  deleteReview, fetchReview, fetchSample, listGames, listReviews, streamAnalysis,
} from "./api.js";
import { renderBoard } from "./board.js";
import { el } from "./dom.js";
import { EvaluationGraph } from "./graph.js";
import { markCurrent, renderHistory } from "./history.js";
import { parseReviewLink, reviewLink } from "./links.js";
import { MoveList, renderSummary, renderVerdict } from "./review.js";
import { formatScore, shareAfter, shareBefore } from "./score.js";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const $ = (id) => document.getElementById(id);

const state = {
  headers: {},
  initialFen: START_FEN,
  total: 0,
  moves: [],
  index: 0, // 0 is the starting position, n is after the nth half-move
  flipped: false,
};
let request = new AbortController();

const graph = new EvaluationGraph($("graph"), goTo);
const moveList = new MoveList($("moves"), goTo);

function goTo(index) {
  state.index = Math.max(0, Math.min(state.moves.length, index));
  moveList.select(state.index);
  graph.select(state.index);
  showPosition();
}

function showPosition() {
  const { moves, index, flipped, headers } = state;
  const move = moves[index - 1];

  renderBoard($("board"), {
    fen: move ? move.fen_after : state.initialFen,
    flipped,
    lastMove: move?.played.uci,
    arrow: move && move.classification !== "best" ? move.best.uci : null,
  });
  $("board").setAttribute("aria-label", move ? `Position after ${move.played.san}` : "Starting position");
  if (move) renderEvalBar(move.score_after, shareAfter(move));
  else if (moves.length) renderEvalBar(moves[0].score_before, shareBefore(moves[0]));
  else renderEvalBar(null, 50);
  renderVerdict($("verdict"), move);

  const names = [headers.Black ?? "Black", headers.White ?? "White"];
  if (flipped) names.reverse();
  [$("player-top").textContent, $("player-bottom").textContent] = names;
  $("first").disabled = $("previous").disabled = index === 0;
  $("next").disabled = $("last").disabled = index >= moves.length;
}

function renderEvalBar(score, share) {
  const bar = $("eval-bar");
  bar.firstElementChild.style.height = `${share}%`;
  bar.lastElementChild.textContent = score ? formatScore(score, 1) : "";
  bar.classList.toggle("black-ahead", share < 50);
  bar.classList.toggle("flipped", state.flipped);
  bar.setAttribute("aria-label", score ? `Evaluation ${formatScore(score)}` : "No evaluation yet");
}

/** Cancel whatever is running and return the signal for the next request. */
function restart() {
  request.abort();
  request = new AbortController();
  $("progress").hidden = true;
  showError(null);
  return request.signal;
}

async function submit() {
  const signal = restart();
  const pgn = $("pgn").value;
  try {
    const choosing = !$("game-choice").hidden;
    if (!choosing) {
      const games = await listGames(pgn, signal);
      if (games.length > 1) return offerGames(games);
    }
    await analyse(pgn, choosing ? Number($("game").value) : 1, signal);
  } catch (error) {
    if (signal.aborted) return; // replaced by a newer request
    $("progress").hidden = true;
    showError(error.message);
  }
}

function offerGames(games) {
  $("game").replaceChildren(...games.map((game, i) =>
    el("option", { value: i + 1 }, `${i + 1}. ${game.White} vs ${game.Black} (${game.Result})`)));
  $("game-choice").hidden = false;
  $("game").focus();
}

async function analyse(pgn, game, signal) {
  let finished = false;
  for await (const event of streamAnalysis(pgn, game, signal)) {
    if (event.type === "start") {
      setLink(null);
      begin(event);
    } else if (event.type === "move") {
      addMove(event.move);
    } else if (event.type === "done") {
      finished = true;
      finish(event);
      if (event.warning) showError(event.warning);
      setLink(event.review_id);
      refreshHistory();
    } else if (event.type === "error") {
      throw new Error(event.message);
    }
  }
  if (!finished) throw new Error("The connection was lost before the analysis finished.");
}

/** Show a finished review from the server's store. */
async function openReview({ id, ply }) {
  const signal = restart();
  try {
    const review = await fetchReview(id, signal);
    begin({ ...review, total_moves: review.moves.length });
    state.moves = review.moves;
    review.moves.forEach((move) => moveList.add(move));
    graph.render(state.moves, state.total);
    finish(review);
    goTo(ply);
  } catch (error) {
    if (!signal.aborted) showError(error.message);
  }
}

function finish({ players, opening }) {
  $("progress").hidden = true;
  renderSummary($("summary"), players, state.headers);
  $("summary").hidden = false;
  $("opening").textContent = opening ? `${opening.eco} ${opening.name}` : "";
}

/** Point the address bar at a review, so refreshing or sharing the link reopens it. */
function setLink(id) {
  // replaceState, unlike setting location.hash, doesn't trigger a reload of the review.
  history.replaceState(null, "", id === null ? location.pathname : reviewLink(id));
  markCurrent($("history-list"));
}

async function refreshHistory() {
  try {
    const reviews = await listReviews();
    renderHistory($("history-list"), reviews, removeReview);
    $("history").hidden = reviews.length === 0;
  } catch (error) {
    showError(error.message);
  }
}

async function removeReview(id, title) {
  if (!confirm(`Delete the review of ${title}?`)) return;
  try {
    await deleteReview(id);
    if (parseReviewLink(location.hash)?.id === id) setLink(null);
  } catch (error) {
    showError(error.message);
  }
  refreshHistory();
}

function begin({ headers, initial_fen, total_moves }) {
  Object.assign(state, { headers, initialFen: initial_fen, total: total_moves, moves: [] });
  $("input").open = $("history").open = false;
  $("review").hidden = false;
  $("summary").hidden = true;
  $("opening").textContent = "";
  $("progress").hidden = false;
  $("progress").max = total_moves;
  $("progress").value = 0;
  moveList.clear();
  graph.render([], total_moves);
  goTo(0);
}

function addMove(move) {
  state.moves.push(move);
  $("progress").value = move.ply;
  moveList.add(move);
  graph.render(state.moves, state.total);
  showPosition();
}

function showError(message) {
  $("error").textContent = message ?? "";
  $("error").hidden = !message;
}

function setPgn(text) {
  $("pgn").value = text;
  $("game-choice").hidden = true;
}

function flip() {
  state.flipped = !state.flipped;
  showPosition();
}

$("form").addEventListener("submit", (event) => {
  event.preventDefault();
  submit();
});
$("pgn").addEventListener("input", () => ($("game-choice").hidden = true));
$("file").addEventListener("change", async ({ target }) => {
  const [file] = target.files;
  if (!file) return;
  setPgn(await file.text());
  target.value = ""; // so the same file can be chosen again
  submit();
});
$("sample").addEventListener("click", async () => {
  try {
    setPgn(await fetchSample());
    submit();
  } catch (error) {
    showError(error.message);
  }
});

$("first").addEventListener("click", () => goTo(0));
$("previous").addEventListener("click", () => goTo(state.index - 1));
$("next").addEventListener("click", () => goTo(state.index + 1));
$("last").addEventListener("click", () => goTo(state.moves.length));
$("flip").addEventListener("click", flip);

document.addEventListener("keydown", (event) => {
  if (event.target.matches("textarea, select, input") || event.ctrlKey || event.metaKey || event.altKey) return;
  const actions = {
    ArrowLeft: () => goTo(state.index - 1),
    ArrowRight: () => goTo(state.index + 1),
    Home: () => goTo(0),
    End: () => goTo(state.moves.length),
    f: flip,
  };
  const action = actions[event.key];
  if (!action) return;
  event.preventDefault();
  action();
});

function openLinkedReview() {
  const target = parseReviewLink(location.hash);
  if (target) openReview(target);
  markCurrent($("history-list"));
}
window.addEventListener("hashchange", openLinkedReview);

showPosition();
refreshHistory();
openLinkedReview();
