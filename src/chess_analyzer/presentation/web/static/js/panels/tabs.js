// Shows one section of the side panel at a time. Buttons name their section in `data-panel`.

export class Tabs {
  constructor(nav) {
    this.buttons = [...nav.querySelectorAll("[data-panel]")];
    this.listeners = [];
    for (const button of this.buttons) button.addEventListener("click", () => this.open(button.dataset.panel));
  }

  open(id) {
    this.current = id;
    for (const button of this.buttons) {
      const chosen = button.dataset.panel === id;
      if (chosen) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
      document.getElementById(button.dataset.panel).hidden = !chosen;
    }
    for (const listener of this.listeners) listener(id);
  }

  onOpen(listener) {
    this.listeners.push(listener);
  }
}
