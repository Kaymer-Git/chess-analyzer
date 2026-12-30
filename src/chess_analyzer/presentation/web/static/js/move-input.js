// Lets the user play a move on a board drawn by board.js, by dragging a piece
// or by clicking it and then its destination.
import { el } from "./dom.js";

const PROMOTIONS = ["q", "r", "b", "n"];

export class MoveInput {
  /** `onMove` receives a legal move as a UCI string. */
  constructor(board, onMove) {
    this.board = board;
    this.onMove = onMove;
    this.disable();
    board.addEventListener("pointerdown", (event) => this.#press(event));
    board.addEventListener("pointermove", (event) => this.#drag(event));
    board.addEventListener("pointerup", (event) => this.#release(event));
    board.addEventListener("pointercancel", () => this.#drop());
  }

  /** Accept moves from this list of UCI strings. Call after drawing the board. */
  enable(legalMoves) {
    this.legal = legalMoves;
    this.#select(null);
    for (const from of new Set(legalMoves.map((move) => move.slice(0, 2)))) {
      this.#square(from).classList.add("movable");
    }
  }

  disable() {
    this.legal = [];
    this.selected = null;
    this.dragged = null;
  }

  #press(event) {
    if (event.target.closest(".promotion")) return;
    this.board.querySelector(".promotion")?.remove();
    const name = this.#at(event);
    if (!name) return;
    if (this.selected && this.#play(this.selected, name)) return;
    const canMove = this.legal.some((move) => move.startsWith(name));
    this.#select(canMove ? name : null);
    if (!canMove) return;
    event.preventDefault();
    this.board.setPointerCapture(event.pointerId);
    this.dragged = { image: this.#square(name).querySelector("img"), x: event.clientX, y: event.clientY };
  }

  #drag({ clientX, clientY }) {
    if (!this.dragged) return;
    const { image, x, y } = this.dragged;
    image.style.transform = `translate(${clientX - x}px, ${clientY - y}px)`;
    image.parentElement.classList.add("dragging");
  }

  #release(event) {
    if (!this.dragged) return;
    this.#drop();
    const name = this.#at(event);
    if (name && name !== this.selected) this.#play(this.selected, name);
  }

  #drop() {
    if (!this.dragged) return;
    this.dragged.image.style.transform = "";
    this.dragged.image.parentElement.classList.remove("dragging");
    this.dragged = null;
  }

  /** Returns whether the move was legal. */
  #play(from, to) {
    const matches = this.legal.filter((move) => move.startsWith(from + to));
    if (!matches.length) return false;
    this.#select(null);
    if (matches.length === 1) this.onMove(matches[0]);
    else this.#askPromotion(from + to);
    return true;
  }

  #askPromotion(move) {
    const color = move[3] === "8" ? "w" : "b";
    this.board.append(el("div", { className: "promotion" }, ...PROMOTIONS.map((piece) => {
      const image = el("img", { src: `/pieces/${color}${piece.toUpperCase()}.svg`, alt: piece.toUpperCase() });
      const button = el("button", { type: "button" }, image);
      button.addEventListener("click", () => this.onMove(move + piece));
      return button;
    })));
  }

  #select(name) {
    this.selected = name;
    for (const square of this.board.querySelectorAll(".selected, .target")) {
      square.classList.remove("selected", "target");
    }
    if (!name) return;
    this.#square(name).classList.add("selected");
    for (const move of this.legal) {
      if (move.startsWith(name)) this.#square(move.slice(2, 4)).classList.add("target");
    }
  }

  #square(name) {
    return this.board.querySelector(`[data-square="${name}"]`);
  }

  // Found by position because a captured pointer always reports the board itself.
  #at({ clientX, clientY }) {
    return document.elementsFromPoint(clientX, clientY)
      .find((node) => node.dataset?.square && this.board.contains(node))?.dataset.square;
  }
}
