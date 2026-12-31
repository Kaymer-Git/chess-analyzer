// Whether the board is shown in 2D or 3D. This is the only place that knows: the board, the
// cinematics and the panels all ask here.
import { Store } from "./store.js";

const STORAGE_KEY = "view-mode";
const MODES = ["2d", "3d"];

export class ViewMode {
  /** Whether 3D was tried and doesn't work in this browser. */
  unavailable = false;
  #store;

  constructor(mode, save) {
    this.#store = new Store({ mode }, save && (({ mode: chosen }) => save(chosen)));
  }

  get mode() {
    return this.unavailable ? "2d" : this.#store.value.mode;
  }

  get is3D() {
    return this.mode === "3d";
  }

  set(mode) {
    if (mode !== this.mode && !(mode === "3d" && this.unavailable)) this.#store.change({ mode });
  }

  /** Fall back to 2D for now. The player's choice stays saved. */
  markUnavailable() {
    if (this.unavailable) return;
    this.unavailable = true;
    this.#store.notify();
  }

  subscribe(listener) {
    this.#store.subscribe(listener);
  }
}

export function loadViewMode(storage = localStorage) {
  const save = (mode) => {
    try {
      storage.setItem(STORAGE_KEY, mode);
    } catch {
      // Storage is full or blocked. The choice still applies until the page is closed.
    }
  };
  const mode = savedMode(storage);
  save(mode);
  return new ViewMode(mode, save);
}

function savedMode(storage) {
  try {
    const saved = storage.getItem(STORAGE_KEY);
    if (MODES.includes(saved)) return saved;
    // It used to be saved with the battlefield, as one of three views.
    const { view } = JSON.parse(storage.getItem("battlefield")) ?? {};
    return ["flat", "tilted"].includes(view) ? "2d" : "3d";
  } catch {
    return "3d";
  }
}
