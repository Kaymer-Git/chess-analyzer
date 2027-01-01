// The section for animation settings. They play in 3D, also when the 2D board turns to it.
import { INTENSITIES } from "../cinematics/settings.js";
import { SPECIAL, canPlayCinematics, canPlaySpecial } from "../cinematics/rules.js";

const $ = (id) => document.getElementById(id);
const SWITCHES = ["enabled", "great", "brilliant", "from2D", "camera", "sound"];

export class AnimationSettingsPanel {
  /**
   * `battlefield` replays and previews. The panel shows what the settings, the view mode and
   * the move on the board allow; call `update` when the move changes.
   */
  constructor({ settings, viewMode, battlefield, cinematics }) {
    Object.assign(this, { settings, viewMode, battlefield, cinematics });
    for (const name of SWITCHES) {
      $(`animation-${name}`).addEventListener("change", (event) => settings.change({ [name]: event.target.checked }));
    }
    for (const level of Object.keys(INTENSITIES)) {
      $(`intensity-${level}`).addEventListener("click", () => settings.change({ intensity: level }));
    }
    for (const verdict of SPECIAL) $(`preview-${verdict}`).addEventListener("click", () => this.play(() => battlefield.preview(verdict, $("preview-piece").value)));
    $("replay").addEventListener("click", () => this.play(() => battlefield.replay()));
    $("skip").addEventListener("click", () => cinematics.cancel());
    settings.subscribe(() => this.update());
    viewMode.subscribe(() => this.update());
    this.update();
  }

  play(start) {
    // On a phone, the board may be out of sight above this section.
    this.battlefield.elements.container.scrollIntoView({ block: "nearest" });
    start();
  }

  update() {
    const settings = this.settings.value;
    const { is3D, unavailable } = this.viewMode;
    // From the 2D board they can be seen as well, if it may turn to 3D.
    const state = { is3D: is3D || (!unavailable && settings.from2D && !settings.reducedMotion), settings };
    const playable = canPlayCinematics(state);
    const verdict = this.battlefield.scene?.lastMove?.tag;

    $("animation-2d-note").hidden = state.is3D;
    for (const name of SWITCHES) {
      $(`animation-${name}`).checked = settings[name];
      $(`animation-${name}`).disabled = name === "enabled" || name === "from2D" ? unavailable || (name === "from2D" && !settings.enabled) : !playable;
    }
    $("animation-from2D").disabled ||= settings.reducedMotion;
    $("animation-camera").disabled ||= settings.reducedMotion;
    for (const level of Object.keys(INTENSITIES)) {
      $(`intensity-${level}`).setAttribute("aria-pressed", String(level === settings.intensity));
      $(`intensity-${level}`).disabled = !playable || settings.reducedMotion;
    }
    $("animation-reduced-note").hidden = !settings.reducedMotion;
    for (const special of SPECIAL) $(`preview-${special}`).disabled = !canPlaySpecial(state, special);
    const present = this.battlefield.types ?? new Set();
    $("preview-piece").disabled = !playable;
    for (const option of $("preview-piece").options) option.disabled = !present.has(option.value); // it may have been taken
    if (present.size && !present.has($("preview-piece").value)) $("preview-piece").value = "K";
    $("replay").disabled = !canPlaySpecial(state, verdict);
    $("replay-note").hidden = !playable || SPECIAL.includes(verdict);
    $("skip").disabled = !this.cinematics.playing;
  }
}
