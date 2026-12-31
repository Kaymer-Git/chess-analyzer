/** The 2D and 3D buttons below the board. */
export class ViewModeToggle {
  constructor(container, viewMode) {
    this.buttons = [...container.querySelectorAll("[data-mode]")];
    this.viewMode = viewMode;
    for (const button of this.buttons) button.addEventListener("click", () => viewMode.set(button.dataset.mode));
    viewMode.subscribe(() => this.update());
    this.update();
  }

  update() {
    for (const button of this.buttons) {
      const { mode } = button.dataset;
      button.setAttribute("aria-pressed", String(mode === this.viewMode.mode));
      if (mode !== "3d") continue;
      button.disabled = this.viewMode.unavailable;
      button.title = this.viewMode.unavailable ? "3D doesn't work in this browser" : "Show the 3D battlefield";
    }
  }
}
