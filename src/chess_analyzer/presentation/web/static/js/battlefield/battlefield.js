// The one thing the rest of the app talks to. It connects a scene (what is on the board)
// and a theme (how it looks) to a renderer (how it is drawn).
//
// A renderer has two methods: setTheme(theme) and draw(scene). To add a 3D one, see
// docs/battlefields.md.
import { resolveTheme } from "./loadout.js";
import { FlatRenderer } from "./renderers/flat.js";

export class Battlefield {
  constructor(elements, loadout, createRenderer = (parts) => new FlatRenderer(parts)) {
    this.renderer = createRenderer(elements);
    this.scene = null;
    this.use(loadout);
  }

  draw(scene) {
    this.scene = scene;
    this.renderer.draw(scene);
  }

  /** Change the look. What is on the board stays as it is. */
  use(loadout) {
    this.loadout = loadout;
    this.renderer.setTheme(resolveTheme(loadout));
    if (this.scene) this.renderer.draw(withoutAnimation(this.scene));
  }
}

const withoutAnimation = (scene) =>
  scene.lastMove ? { ...scene, lastMove: { ...scene.lastMove, celebrate: false } } : scene;
