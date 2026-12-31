// Draws the battlefield in 3D with three.js. It is loaded only when 3D is chosen.
// It also is the stage for cinematics: see effects.js for what can be done with it.
import * as THREE from "../../../../vendor/three.module.min.js";
import { TAGS, tagColors } from "../../../score.js";
import { EFFECTS } from "./effects.js";
import { Miniature } from "./miniature.js";
import { badgeTexture } from "./textures.js";
import { World } from "./world.js";

const VIEW = { elevation: 0.98, distance: 15.5, height: -0.15 };
const LIMITS = { elevation: [0.2, 1.5] };
const { clamp, lerp } = THREE.MathUtils;

export class ThreeRenderer {
  effects = EFFECTS;
  pieces = new Map(); // by square
  view = { turn: 0, elevation: VIEW.elevation };
  shot = null; // what a cinematic wants to look at

  constructor({ container, board }) {
    this.container = container;
    this.element = board;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    board.replaceChildren(this.renderer.domElement);
    container.classList.add("three-d");

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.5, 90);
    this.pieceMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide });
    // Always present, because adding a light makes three.js rebuild every material.
    this.lamp = new THREE.PointLight("#fff", 0, 7);
    this.marks = new THREE.Group();
    this.scene.add(this.lamp, this.marks);
    this.listenToPointer();
    this.resizing = new ResizeObserver(() => this.resize());
    this.resizing.observe(board);
  }

  setTheme({ environment, armies }) {
    this.armies = armies;
    this.markColors = environment.marks;
    this.container.dataset.environment = environment.id;
    if (this.world) {
      this.scene.remove(this.world);
      this.world.dispose();
    }
    this.world = new World(environment, () => this.render());
    this.scene.add(this.world);
    this.render();
  }

  draw({ pieces, flipped, lastMove, arrow, targets }) {
    this.flipped = flipped;
    this.arrangePieces(pieces);
    this.drawMarks({ lastMove, arrow, targets });
    this.render();
  }

  /** Reuse the miniatures that are already there; most don't change from move to move. */
  arrangePieces(wanted) {
    const spare = [];
    for (const [square, piece] of this.pieces) {
      if (matches(piece, wanted[square], this.armies)) continue;
      this.pieces.delete(square);
      spare.push(piece);
    }
    for (const [square, { side, type }] of Object.entries(wanted)) {
      if (this.pieces.has(square)) continue;
      const found = spare.findIndex((piece) => matches(piece, { side, type }, this.armies));
      const piece = found >= 0 ? spare.splice(found, 1)[0] : new Miniature(this.armies[side], side, type, this.pieceMaterial);
      piece.position.copy(this.placeOf(square));
      this.scene.add(piece);
      this.pieces.set(square, piece);
    }
    this.scene.remove(...spare);
  }

  drawMarks({ lastMove, arrow, targets }) {
    for (const mark of [...this.marks.children]) {
      this.marks.remove(mark);
      if (!mark.isSprite) mark.geometry.dispose();
      mark.material.map?.dispose();
      mark.material.dispose();
    }
    this.badge = null;
    if (lastMove) {
      const { color, ink } = lastMove.tag ? tagColors(lastMove.tag) : {};
      const special = ["great", "brilliant"].includes(lastMove.tag);
      for (const square of [lastMove.from, lastMove.to]) {
        this.addFlat(new THREE.PlaneGeometry(1, 1), special ? color : this.markColors.lastMove, 0.5, square, 0.006);
      }
      if (lastMove.tag) this.addBadge(lastMove.to, TAGS[lastMove.tag].symbol, color, ink);
    }
    for (const square of targets) {
      const taken = this.pieces.has(square);
      this.addFlat(taken ? new THREE.RingGeometry(0.41, 0.48, 40) : new THREE.CircleGeometry(0.17, 28), "#fff", 0.9, square, 0.012);
      this.addFlat(taken ? new THREE.RingGeometry(0.42, 0.47, 40) : new THREE.CircleGeometry(0.145, 28), "#1c1c1c", 0.8, square, 0.018);
    }
    if (arrow) this.addArrow(arrow);
  }

  addFlat(geometry, color, opacity, square, height) {
    const mark = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    mark.rotation.x = -Math.PI / 2;
    mark.position.copy(this.placeOf(square)).y = height;
    this.marks.add(mark);
    return mark;
  }

  addBadge(square, symbol, color, ink) {
    const piece = this.pieceOn(square);
    this.badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTexture(symbol, color, ink), depthTest: false, transparent: true }));
    this.badge.scale.setScalar(0.46);
    this.badge.position.copy(this.placeOf(square)).y = (piece?.height ?? 0) + 0.3;
    this.badge.renderOrder = 4;
    this.marks.add(this.badge);
  }

  /** Solid on the board, and faintly visible through the pieces standing on it. */
  addArrow({ from, to }) {
    const [start, end] = [this.placeOf(from), this.placeOf(to)];
    const length = start.distanceTo(end);
    const outline = (grow) => {
      const [side, wing, head] = [0.08 + grow, 0.24 + grow * 1.6, length - 0.4 - grow];
      const shape = new THREE.Shape([[-grow, -side], [head, -side], [head, -wing], [length + grow * 1.6, 0], [head, wing], [head, side], [-grow, side]].map(([x, y]) => new THREE.Vector2(x, y)));
      return new THREE.ShapeGeometry(shape);
    };
    for (const [grow, color, height, opacity, through] of [[0.035, "#fff", 0.03, 0.95], [0, this.markColors.arrow, 0.04, 1], [0, this.markColors.arrow, 0.04, 0.4, true]]) {
      const mark = this.addFlat(outline(grow), color, opacity, from, height);
      mark.rotation.z = Math.atan2(start.z - end.z, end.x - start.x);
      mark.material.depthTest = !through;
      mark.renderOrder = through ? 3 : 1;
    }
  }

  // The stage for cinematics

  pieceOn(square) {
    return this.pieces.get(square);
  }

  placeOf(square) {
    return new THREE.Vector3("abcdefgh".indexOf(square[0]) - 3.5, 0, 4.5 - Number(square[1]));
  }

  showBadge(visible) {
    if (this.badge) this.badge.visible = visible;
  }

  focus(shot) {
    if (!shot) this.steered = false;
    this.shot = shot;
  }

  // View

  placeCamera() {
    const turn = this.view.turn + (this.flipped ? Math.PI : 0);
    // Whoever moves the camera during a cinematic keeps control of it.
    const { amount = 0, closeness = 0, orbit = 0, on } = (!this.steered && this.shot) || {};
    const near = amount * closeness;
    const target = new THREE.Vector3(0, VIEW.height, 0);
    if (on) target.lerp(this.pieces.get(on)?.position.clone().setY(0.95) ?? target, Math.min(1, near * 1.25));
    const elevation = lerp(this.view.elevation, Math.min(this.view.elevation, 0.46), near);
    const distance = lerp(VIEW.distance, 3.6, near);
    const angle = turn + orbit * amount;
    this.camera.position.set(Math.sin(angle) * Math.cos(elevation), Math.sin(elevation), Math.cos(angle) * Math.cos(elevation)).multiplyScalar(distance).add(target);
    this.camera.lookAt(target);
    this.world?.fill.position.copy(this.camera.position);
  }

  /** Drawing happens once per frame at most, and only if something changed. */
  render() {
    this.pending ??= requestAnimationFrame(() => this.renderNow());
  }

  renderNow() {
    cancelAnimationFrame(this.pending);
    this.pending = null;
    if (!this.element.clientWidth || !this.armies) return;
    this.placeCamera();
    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    const { clientWidth, clientHeight } = this.element;
    if (!clientWidth) return;
    this.camera.aspect = clientWidth / clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(clientWidth, clientHeight);
    this.renderNow(); // resizing clears the picture
  }

  listenToPointer() {
    const canvas = this.renderer.domElement;
    canvas.style.touchAction = "pan-y"; // a swipe up or down still scrolls the page
    canvas.addEventListener("pointerdown", (event) => canvas.setPointerCapture(event.pointerId));
    canvas.addEventListener("pointermove", (event) => {
      if (!canvas.hasPointerCapture(event.pointerId)) return;
      this.view.turn -= event.movementX * 0.008;
      this.view.elevation = clamp(this.view.elevation + event.movementY * 0.006, ...LIMITS.elevation);
      this.steered = Boolean(this.shot);
      this.render();
    });
    canvas.addEventListener("dblclick", () => {
      this.view = { turn: 0, elevation: VIEW.elevation };
      this.render();
    });
  }

  dispose() {
    cancelAnimationFrame(this.pending);
    this.resizing.disconnect();
    this.world?.dispose();
    this.pieceMaterial.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.element.replaceChildren();
    this.container.classList.remove("three-d");
  }
}

const matches = (piece, wanted, armies) =>
  wanted && piece.side === wanted.side && piece.type === wanted.type && piece.armyId === armies[wanted.side].id;
