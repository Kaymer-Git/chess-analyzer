// The menu for animation settings. Changes apply at once.
import { loadSettings, saveSettings } from "./settings.js";

const $ = (id) => document.getElementById(id);
const SWITCHES = ["enabled", "sound", "camera", "reducedMotion"];

export class AnimationSettingsMenu {
  /** `onPreview` is called with the verdict to show, after the menu has closed. */
  constructor(onPreview) {
    this.settings = loadSettings();
    this.dialog = $("animation-dialog");
    for (const name of SWITCHES) $(`animation-${name}`).addEventListener("change", (event) => this.change({ [name]: event.target.checked }));
    $("animation-intensity").addEventListener("input", (event) => this.change({ intensity: Number(event.target.value) / 100 }));
    $("animation-close").addEventListener("click", () => this.dialog.close());
    this.dialog.addEventListener("click", (event) => {
      if (event.target === this.dialog) this.dialog.close(); // outside the menu
    });
    for (const verdict of ["great", "brilliant"]) {
      $(`preview-${verdict}`).addEventListener("click", () => {
        this.dialog.close();
        onPreview(verdict);
      });
    }
    this.update();
  }

  show() {
    this.dialog.showModal();
  }

  change(values) {
    Object.assign(this.settings, values);
    saveSettings(this.settings);
    this.update();
  }

  update() {
    const { enabled, reducedMotion, intensity } = this.settings;
    for (const name of SWITCHES) $(`animation-${name}`).checked = this.settings[name];
    $("animation-intensity").value = Math.round(intensity * 100);
    $("animation-intensity-value").textContent = `${Math.round(intensity * 100)}%`;
    $("animation-sound").disabled = $("animation-reducedMotion").disabled = !enabled;
    $("animation-camera").disabled = $("animation-intensity").disabled = !enabled || reducedMotion;
    $("preview-great").disabled = $("preview-brilliant").disabled = !enabled;
  }
}
