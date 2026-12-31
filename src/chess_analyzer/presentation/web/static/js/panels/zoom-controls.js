export const ZOOM_STEP = 1.5;

/** The zoom buttons below the board. They work in 3D only. */
export class ZoomControls {
  constructor(container, { viewMode, battlefield }) {
    const factors = { in: ZOOM_STEP, out: 1 / ZOOM_STEP };
    this.buttons = [...container.querySelectorAll("[data-zoom]")];
    this.viewMode = viewMode;
    for (const button of this.buttons) button.addEventListener("click", () => battlefield.zoom(factors[button.dataset.zoom]));
    viewMode.subscribe(() => this.update());
    this.update();
  }

  update() {
    for (const button of this.buttons) button.disabled = !this.viewMode.is3D;
  }
}
