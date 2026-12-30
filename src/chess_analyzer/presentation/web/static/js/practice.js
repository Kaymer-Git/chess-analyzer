// The Practise page: find a better move in positions where you went wrong.
import { answerPuzzle, listPuzzles } from "./api.js";
import { renderBoard } from "./board.js";
import { el } from "./dom.js";
import { reviewLink } from "./links.js";
import { MoveInput } from "./move-input.js";
import { chosenNames, setUpPlayerPicker } from "./players.js";
import { TAGS, badge } from "./score.js";

const EMPTY_BOARD = "8/8/8/8/8/8/8/8 w - - 0 1";
const $ = (id) => document.getElementById(id);

let puzzles = [];
let queue = []; // still to do, the current one first
let firstTry = true;
let request = new AbortController();
const tally = { solved: 0, missed: 0 };

const input = new MoveInput($("board"), play);

async function start() {
  renderBoard($("board"), { fen: EMPTY_BOARD });
  if (await setUpPlayerPicker($("players"), () => load().catch(showError))) return load();
  $("message").textContent = "No saved reviews yet. Review or import some games first, then come back.";
}

async function load() {
  request.abort();
  request = new AbortController();
  const { signal } = request;
  const names = chosenNames($("players"));
  try {
    puzzles = names.length ? await listPuzzles(names, signal) : [];
  } catch (error) {
    if (signal.aborted) return;
    throw error;
  }
  fillQueue();
}

function fillQueue() {
  queue = puzzles.filter(({ status }) => $("include-solved").checked || status !== "solved");
  $("again").hidden = !puzzles.some(({ status }) => status === "solved");
  showPuzzle();
}

function showPuzzle() {
  const [puzzle] = queue;
  showError(null);
  input.disable();
  $("puzzle").hidden = !puzzle;
  $("message").textContent = puzzle ? "" : emptyMessage();
  if (!puzzle) return renderBoard($("board"), { fen: EMPTY_BOARD });

  firstTry = true;
  $("title").textContent = `${puzzle.side === "white" ? "White" : "Black"} to move. Find something better.`;
  $("source").textContent = `${puzzle.white} vs ${puzzle.black}, move ${puzzle.move_number}, ${puzzle.phase}`
    + (puzzle.status === "new" ? "" : `, ${puzzle.status} before`);
  $("legal").replaceChildren(...puzzle.legal_moves.map(({ san }) => el("option", { value: san })));
  $("feedback").replaceChildren();
  $("next").textContent = "Skip";
  $("next").classList.remove("primary");
  $("next").disabled = false;
  updateTally();
  askForMove();
}

function emptyMessage() {
  if (!chosenNames($("players")).length) return "Tick your name to practise your own positions.";
  if (!puzzles.length) return "No mistakes or blunders in your saved reviews. Import more games to get puzzles.";
  return "All done! Import more games for new puzzles, or include the ones you've solved.";
}

function draw(options) {
  const [{ fen, side }] = queue;
  renderBoard($("board"), { fen, flipped: side === "black", ...options });
  $("board").setAttribute("aria-label", `Position with ${side} to move. ${fen}`);
}

function askForMove() {
  draw();
  input.enable(queue[0].legal_moves.map(({ uci }) => uci));
  setAnswering(true);
}

function setAnswering(answering) {
  $("typed").hidden = $("solution").hidden = !answering;
  $("san").value = "";
}

/** Send a move, or null to see the solution. */
async function play(uci) {
  const [puzzle] = queue;
  input.disable();
  showError(null);
  $("solution").disabled = $("next").disabled = true;
  if (uci) $("feedback").replaceChildren(el("p", { className: "soft" }, "Checking…"));
  try {
    const result = await answerPuzzle(puzzle, uci, firstTry);
    if (puzzle !== queue[0]) return; // the chosen names changed meanwhile
    if (firstTry) {
      puzzle.status = result.solved ? "solved" : "missed";
      tally[puzzle.status]++;
      firstTry = false;
      updateTally();
    }
    if (result.solved || !uci) finish(result);
    else retry(result);
  } catch (error) {
    $("feedback").replaceChildren();
    showError(error);
    askForMove();
  } finally {
    $("solution").disabled = $("next").disabled = false;
  }
}

function retry({ tried, original }) {
  const repeated = tried.played.uci === original.played.uci;
  $("feedback").replaceChildren(
    el("p", {}, el("strong", {}, tried.played.san), " ", ...badge(tried.classification),
      ` ${TAGS[tried.classification].label}. `, repeated ? "That's what you played in the game." : ""),
    el("p", {}, `It costs ${tried.win_probability_loss.toFixed(0)} points of winning chances. Try again.`));
  askForMove();
}

function finish({ solved, tried, original }) {
  const [puzzle] = queue;
  const { best } = original;
  const line = original.best_line.slice(1, 6).map(({ san }) => san).join(" ");
  const isBest = tried?.played.uci === best.uci;
  const verdict = !solved ? [el("strong", {}, best.san), " was best."]
    : isBest ? [el("strong", {}, `Correct! ${best.san}`), " is the engine's choice."]
      : [el("strong", {}, `Correct! ${tried.played.san}`), ` is a good move. The engine prefers ${best.san}.`];
  draw({ arrow: best.uci });
  setAnswering(false);
  $("feedback").replaceChildren(
    el("p", {}, ...verdict),
    ...(line ? [el("p", { className: "soft" }, `After ${best.san}: ${line}`)] : []),
    el("p", {}, `In the game you played ${original.played.san} `, ...badge(original.classification), ". ",
      el("a", { href: `/${reviewLink(puzzle.review_id, puzzle.ply)}` }, "Open the review")));
  $("next").textContent = "Next puzzle";
  $("next").classList.add("primary");
  $("next").focus();
}

function updateTally() {
  $("tally").textContent = `${queue.length} to go. This session: ${tally.solved} solved, ${tally.missed} missed.`;
}

function showError(error) {
  $("error").textContent = error?.message ?? "";
  $("error").hidden = !error;
}

$("typed").addEventListener("submit", (event) => {
  event.preventDefault();
  const plain = (san) => san.replace(/[+#=]/g, "");
  const typed = plain($("san").value.trim());
  const move = queue[0].legal_moves.find(({ san, uci }) => plain(san) === typed || uci === typed);
  if (move) play(move.uci);
  else showError(new Error(`"${$("san").value}" is not a legal move here.`));
});
$("solution").addEventListener("click", () => play(null));
$("next").addEventListener("click", () => {
  queue.shift();
  showPuzzle();
});
$("include-solved").addEventListener("change", fillQueue);

start().catch(showError);
