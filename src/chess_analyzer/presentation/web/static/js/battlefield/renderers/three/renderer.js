// Draws the battlefield in 3D with three.js. It is loaded only when 3D is chosen.
// It also is the stage for cinematics: see effects.js for what can be done with it.
import * as THREE from "../../../../vendor/three.module.min.js";
import { TAGS, tagColors } from "../../../score.js";
import { loadArmy } from "./assets.js";
import { EFFECTS } from "./effects.js";
import { Miniature, Troop } from "./miniature.js";
import { Picture } from "./picture.js";
import { badgeTexture } from "./textures.js";
import { View } from "./view.js";
import { listenToView, touchActionFor } from "./view-controls.js";
import { World } from "./world.js";

const FINE_MODELS_WITHIN = 7.5; // squares from the camera
const APERTURE = { near: 0.045, zoomed: 0.022, far: 0.09 }; // width of the lens opening: in cinematics, zoomed in, over the board
const OVERHEAD = Math.PI / 2 - 1e-3; // exactly above, the camera wouldn't know which way is up
const LOWEST = 0.3; // squares above the board for the camera
const STILL_AFTER = 0.14; // seconds without a change
// Frames that take longer lower the resolution. If one picture of a photograph takes longer than
// `still`, there will be no photographs, because the page would respond too late.
const SLOW = { frame: 0.045, still: 0.2, smallest: 0.75 };
const SIDES = ["white", "black"];
const { lerp } = THREE.MathUtils;

export class ThreeRenderer {
  effects = EFFECTS;
  pieces = new Map(); // by square
  view = new View();
  above = 0; // from 0, the player's view, to 1, straight from above so that the board fills the picture
  overhead = { zoom: 1, on: null }; // and then how close, around which square
  unseen = false; // nothing is drawn while something else covers the board
  shot = null; // what a cinematic wants to look at: { on, near, elevation, distance, height, turn, follow }

  /** With `canZoom` the wheel, a pinch and `zoom` work; otherwise the board can only be turned. */
  constructor({ container, board, canZoom = false }) {
    this.container = container;
    this.element = board;
    this.renderer = new THREE.WebGLRenderer({ powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true;
    this.picture = new Picture(this.renderer);
    this.ratio = Math.min(devicePixelRatio, 2);
    board.replaceChildren(this.renderer.domElement);
    container.classList.add("three-d");

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.5, 90);
    this.overlay = new THREE.Scene(); // signs, which stay crisp and keep their exact colours
    // Always present, because adding a light makes three.js rebuild every material.
    this.lamp = new THREE.PointLight("#fff", 0, 7);
    this.marks = new THREE.Group();
    this.scene.add(this.lamp, this.marks);
    listenToView(this.renderer.domElement, this.view, {
      canZoom, placeAt: (x, y) => this.placeAt(x, y), squareSize: () => this.squareSize(), turn: () => this.turn, onChange: () => this.viewChanged(),
    });
    this.resizing = new ResizeObserver(() => this.resize());
    this.resizing.observe(board);
  }

  /** Fetch what a theme needs, so that it can be shown at once. */
  static prepare({ environment, armies }) {
    return Promise.all([World.fetch(environment), ...SIDES.map((side) => loadArmy(armies[side].id))]);
  }

  /** The old look stays until the new one is complete. */
  async setTheme({ environment, armies }) {
    this.wanted = { environment, armies };
    const { wanted } = this;
    const already = this.world && this.theme.environment.id === environment.id;
    this.element.classList.add("loading");
    try {
      const [world, ...troops] = await Promise.all([already ? this.world : World.load(environment), ...SIDES.map((side) => Troop.load(armies[side].id, side))]);
      if (this.disposed || this.wanted !== wanted) {
        if (!already) world.dispose();
        return;
      }
      if (!already) this.enter(world);
      this.container.dataset.environment = environment.id;
      this.markColors = environment.marks;
      for (const troop of Object.values(this.troops ?? {})) troop.dispose();
      this.troops = Object.fromEntries(troops.map((troop) => [troop.side, troop]));
      this.theme = wanted;
      this.clearPieces();
      if (this.drawn) this.draw(this.drawn);
    } catch (error) {
      console.warn("The new look couldn't be loaded:", error); // the old one stays
    } finally {
      if (this.wanted === wanted) this.element.classList.remove("loading");
    }
  }

  enter(world) {
    if (this.world) {
      this.scene.remove(this.world);
      this.world.dispose();
    }
    this.world = world;
    this.scene.add(world);
    world.hang(this.scene);
  }

  clearPieces() {
    for (const piece of this.pieces.values()) this.dismiss(piece);
    this.pieces.clear();
  }

  dismiss(piece) {
    this.scene.remove(piece);
    piece.dispose();
  }

  draw(scene) {
    this.drawn = scene;
    if (!this.troops) return; // still loading
    this.flipped = scene.flipped;
    this.arrangePieces(scene.pieces);
    this.drawMarks(scene);
    this.render();
  }

  /** Reuse the miniatures that are already there; most don't change from move to move. */
  arrangePieces(wanted) {
    const spare = [];
    for (const [square, piece] of this.pieces) {
      if (matches(piece, wanted[square])) continue;
      this.pieces.delete(square);
      spare.push(piece);
    }
    for (const [square, { side, type }] of Object.entries(wanted)) {
      if (this.pieces.has(square)) continue;
      const found = spare.findIndex((piece) => matches(piece, { side, type }));
      const piece = found >= 0 ? spare.splice(found, 1)[0] : new Miniature(this.troops[side], type);
      piece.position.copy(this.placeOf(square));
      this.scene.add(piece);
      this.pieces.set(square, piece);
    }
    for (const piece of spare) this.dismiss(piece);
  }

  drawMarks({ lastMove, arrow, targets }) {
    for (const mark of [...this.marks.children, ...this.overlay.children]) {
      mark.removeFromParent();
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
    this.overlay.add(this.badge);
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
    // Whoever moves the camera during a cinematic keeps control of it.
    const shot = (!this.steered && this.shot) || { near: 0, turn: 0 };
    const { near, on, follow = 0 } = shot;
    const { view } = this;
    const target = new THREE.Vector3(view.x, view.height, view.z);
    const piece = near > 0 && this.pieces.get(on);
    if (piece) {
      const aim = piece.position.clone().setY(shot.height);
      if (follow) aim.lerp(piece.tip(), follow);
      target.lerp(aim, Math.min(1, near * 1.25));
    }
    const { above, overhead } = this;
    target.multiplyScalar(1 - above);
    // The square stays where it is in the picture, like when the flat board is enlarged around it.
    if (overhead.on) target.addScaledVector(this.placeOf(overhead.on), (1 - 1 / overhead.zoom) * above);
    const elevation = lerp(lerp(view.elevation, shot.elevation ?? 0, near), OVERHEAD, above);
    const filling = 4 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const distance = lerp(lerp(view.distance, shot.distance ?? 0, near), filling / overhead.zoom, above);
    const angle = this.turn + shot.turn;
    this.camera.position.set(Math.sin(angle) * Math.cos(elevation), Math.sin(elevation), Math.cos(angle) * Math.cos(elevation)).multiplyScalar(distance).add(target);
    this.camera.position.y = Math.max(this.camera.position.y, LOWEST);
    this.camera.lookAt(target);
    this.camera.updateMatrixWorld();
    for (const piece of this.pieces.values()) piece.showDetail(piece.position.distanceTo(this.camera.position) < FINE_MODELS_WITHIN);
    this.picture.setLens({ focus: this.camera.position.distanceTo(target), aperture: lerp(lerp(APERTURE.far, APERTURE.zoomed, view.closeness), APERTURE.near, near) * (1 - above) }, this.world.light.exposure);
  }

  /** Drawing happens once per frame at most, and only if something changed. */
  render() {
    if (this.pending) return;
    this.asked = performance.now() / 1000;
    this.pending = requestAnimationFrame(() => this.renderNow());
  }

  renderNow() {
    cancelAnimationFrame(this.pending);
    cancelAnimationFrame(this.refining);
    clearTimeout(this.waiting);
    this.pending = null;
    if (this.unseen || !this.element.clientWidth || !this.world || !this.picture.size) return;
    this.keepPace();
    const moving = this.view.advance(this.sinceLast());
    this.placeCamera();
    this.picture.draw(this.scene, this.camera, this.world);
    this.picture.show(this.overlay, this.camera);
    if (moving) this.render();
    else if (!this.modest) this.waiting = setTimeout(() => this.refine(), STILL_AFTER * 1000);
  }

  /** Keep the last picture, and draw nothing until asked again. */
  hold() {
    cancelAnimationFrame(this.pending);
    cancelAnimationFrame(this.refining);
    clearTimeout(this.waiting);
    this.pending = null;
  }

  /** Seconds since the last frame, or one frame's worth after a pause. */
  sinceLast() {
    const now = performance.now() / 1000;
    const passed = now - (this.last ?? 0);
    this.last = now;
    return passed > 0.5 ? 1 / 60 : passed;
  }

  /** Nothing moves any more, so there is time for a better picture. */
  refine(asked = null) {
    if (!this.element.clientWidth) return;
    const now = performance.now() / 1000;
    this.late = asked !== null && now - asked > SLOW.still ? (this.late ?? 0) + 1 : 0;
    if (this.late >= 3) {
      this.modest = true;
      this.lowerResolution(SLOW.smallest);
      this.renderNow();
      return;
    }
    const more = this.picture.refine(this.scene, this.camera, this.world, now);
    this.picture.show(this.overlay, this.camera);
    if (more) this.refining = requestAnimationFrame(() => this.refine(now));
    else this.element.dataset.photo = this.picture.count;
  }

  /** On computers that can't keep up while something moves, draw fewer pixels. */
  keepPace() {
    delete this.element.dataset.photo;
    const waited = performance.now() / 1000 - (this.asked ?? Infinity);
    this.asked = null;
    this.slow = Math.max(0, (this.slow ?? 0) + (waited > SLOW.frame ? Math.min(4, waited / SLOW.frame) : -1));
    if (this.slow < 12 || this.ratio <= SLOW.smallest) return;
    this.slow = 0;
    this.lowerResolution(Math.max(SLOW.smallest, this.ratio * 0.75));
  }

  lowerResolution(ratio) {
    this.ratio = Math.min(this.ratio, ratio);
    this.picture.resize(this.element.clientWidth, this.element.clientHeight, this.ratio);
  }

  resize() {
    const { clientWidth, clientHeight } = this.element;
    if (!clientWidth) return;
    this.camera.aspect = clientWidth / clientHeight;
    this.camera.updateProjectionMatrix();
    this.picture.resize(clientWidth, clientHeight, this.ratio);
    this.renderNow(); // resizing clears the picture
  }

  /** Closer by a factor above 1, further away below 1, and back to the whole board without one. */
  zoom(factor) {
    if (factor) this.view.zoom(factor);
    else this.view.reset();
    this.viewChanged();
  }

  viewChanged() {
    this.steered = Boolean(this.shot);
    this.renderer.domElement.style.touchAction = touchActionFor(this.view);
    if (this.world) this.render();
  }

  get turn() {
    return this.view.turn + (this.flipped ? Math.PI : 0);
  }

  /** Where the board is under a point of the canvas. Above the horizon there is nothing. */
  placeAt(x, y) {
    const { clientWidth, clientHeight } = this.element;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / clientWidth) * 2 - 1, 1 - (y / clientHeight) * 2), this.camera);
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.view.height), new THREE.Vector3()) ?? undefined;
  }

  /** In pixels, where the camera looks. */
  squareSize() {
    return this.element.clientHeight / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.view.distance);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.pending);
    cancelAnimationFrame(this.refining);
    clearTimeout(this.waiting);
    this.resizing.disconnect();
    this.clearPieces();
    for (const troop of Object.values(this.troops ?? {})) troop.dispose();
    this.world?.dispose();
    this.picture.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.element.replaceChildren();
    this.element.classList.remove("loading");
    this.container.classList.remove("three-d");
  }
}

const matches = (piece, wanted) => wanted && piece.side === wanted.side && piece.type === wanted.type;
