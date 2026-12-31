// General settings, which work in 2D and 3D.
import { DEFAULT_LOADOUT } from "../battlefield/loadout.js";
import { defaultSettings } from "../cinematics/settings.js";

const $ = (id) => document.getElementById(id);

export class SettingsPanel {
  constructor({ loadout, animations, viewMode }) {
    $("tilt-board").addEventListener("change", (event) => loadout.change({ tilted: event.target.checked }));
    $("reduced-motion").addEventListener("change", (event) => animations.change({ reducedMotion: event.target.checked }));
    $("reset-settings").addEventListener("click", () => {
      loadout.change(DEFAULT_LOADOUT);
      animations.change(defaultSettings());
      viewMode.set("3d");
    });
    const update = () => {
      $("tilt-board").checked = loadout.value.tilted;
      $("reduced-motion").checked = animations.value.reducedMotion;
    };
    loadout.subscribe(update);
    animations.subscribe(update);
    update();
  }
}
