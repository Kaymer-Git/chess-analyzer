// One game on the board: position, evaluation bar, graph, move list and totals.
import { createScene } from "./battlefield/scene.js";
import { EvaluationGraph } from "./graph.js";
import { MoveList, renderSummary, renderVerdict } from "./review.js";
import { formatScore, isBest, isSpecial, shareAfter, shareBefore } from "./score.js";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const $ = (id) => document.getElementById(id);

export class ReviewView {
  constructor(battlefield) {
    this.battlefield = battlefield;
    const goTo = (index) => this.goTo(index);
    this.graph = new EvaluationGraph($("graph"), goTo);
    this.moveList = new MoveList($("moves"), goTo);
    $("first").addEventListener("click", () => goTo(0));
    $("previous").addEventListener("click", () => goTo(this.index - 1));
    $("next").addEventListener("click", () => goTo(this.index + 1));
    $("last").addEventListener("click", () => goTo(this.moves.length));
    $("flip").addEventListener("click", () => this.flip());
    this.clear();
  }

  clear() {
    this.begin({ headers: {}, total: 0, flipped: false });
    this.stop();
  }

  begin({ headers, total, flipped }) {
    this.headers = headers;
    this.total = total;
    this.flipped = flipped;
    this.initialFen = START_FEN;
    this.moves = [];
    $("summary").hidden = true;
    $("opening").textContent = "";
    $("progress").hidden = false;
    $("progress").max = total || 1;
    $("progress").value = 0;
    this.moveList.clear();
    this.graph.render([], total);
    this.goTo(0);
  }

  setStart(fen) {
    this.initialFen = fen;
    this.draw();
  }

  addMove(move) {
    this.moves.push(move);
    $("progress").value = move.ply;
    this.moveList.add(move);
    this.graph.render(this.moves, this.total);
    // Redrawing the board would interrupt an animation, and it hasn't changed.
    this.drawStatus();
  }

  setMoves(moves) {
    this.moves = moves;
    moves.forEach((move) => this.moveList.add(move));
    this.graph.render(moves, this.total);
  }

  finish({ players, opening }) {
    this.stop();
    renderSummary($("summary"), players, this.headers);
    $("summary").hidden = false;
    $("opening").textContent = opening ? `${opening.eco} ${opening.name}` : "";
  }

  stop() {
    $("progress").hidden = true;
  }

  /** 0 is the starting position, n is after the nth half-move. */
  goTo(index) {
    this.index = Math.max(0, Math.min(this.moves.length, index));
    this.moveList.select(this.index);
    this.graph.select(this.index);
    this.draw({ animate: true });
  }

  flip() {
    this.flipped = !this.flipped;
    this.draw();
  }

  handleKey(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const action = {
      ArrowLeft: () => this.goTo(this.index - 1),
      ArrowRight: () => this.goTo(this.index + 1),
      Home: () => this.goTo(0),
      End: () => this.goTo(this.moves.length),
      f: () => this.flip(),
    }[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  }

  get move() {
    return this.moves[this.index - 1]; // the one that led to this position
  }

  draw({ animate = false } = {}) {
    const { flipped, move } = this;
    this.battlefield.draw(createScene({
      fen: move ? move.fen_after : this.initialFen,
      flipped,
      lastMove: move?.played.uci,
      tag: move?.classification,
      animate,
      // Pointing at another move would spoil the praise.
      arrow: move && !isBest(move) && !isSpecial(move) ? move.best.uci : null,
    }));
    $("board").setAttribute("aria-label", move ? `Position after ${move.played.san}` : "Starting position");
    renderVerdict($("verdict"), move);
    $("replay").hidden = !move || !isSpecial(move);
    this.drawStatus();
  }

  /** Everything around the board. */
  drawStatus() {
    const { moves, index, flipped, headers, move } = this;
    if (move) this.drawEvalBar(move.score_after, shareAfter(move));
    else if (moves.length) this.drawEvalBar(moves[0].score_before, shareBefore(moves[0]));
    else this.drawEvalBar(null, 50);

    const names = [headers.Black ?? "", headers.White ?? ""];
    if (flipped) names.reverse();
    [$("player-top").textContent, $("player-bottom").textContent] = names;
    $("first").disabled = $("previous").disabled = index === 0;
    $("next").disabled = $("last").disabled = index >= moves.length;
  }

  drawEvalBar(score, share) {
    const bar = $("eval-bar");
    bar.firstElementChild.style.height = `${share}%`;
    bar.lastElementChild.textContent = score ? formatScore(score, 1) : "";
    bar.classList.toggle("black-ahead", share < 50);
    bar.classList.toggle("flipped", this.flipped);
    bar.setAttribute("aria-label", score ? `Evaluation ${formatScore(score)}` : "No evaluation yet");
  }
}
