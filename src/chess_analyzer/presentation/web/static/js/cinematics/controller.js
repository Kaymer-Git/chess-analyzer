// Plays cinematics, one at a time. It knows about time and cues, but not about chess, themes
// or how anything is drawn: effects come from the stage (a renderer) and from `extras`.
import { sequenceFor } from "./sequences.js";

const browserClock = {
  now: () => performance.now() / 1000,
  request: (callback) => requestAnimationFrame(callback),
  cancel: (id) => cancelAnimationFrame(id),
};

export class CinematicController {
  /**
   * `settings` returns the player's settings. `extras` are effects that need no stage.
   * `onChange` is told whether something is playing.
   */
  constructor({ settings, extras = {}, onChange = () => {}, clock = browserClock }) {
    Object.assign(this, { settings, extras, onChange, clock });
    this.playing = null;
  }

  /** The event is { classification, from, to, side, type, army, color, symbol }. */
  play(event, stage) {
    this.cancel();
    if (!stage?.effects) return;
    const cues = sequenceFor(event, this.settings()).map((cue) => ({ ...cue, state: "waiting" }));
    if (!cues.length) return;
    this.playing = { event, stage, cues, start: this.clock.now(), end: Math.max(...cues.map(({ at, length }) => at + length)) };
    this.onChange(event);
    this.tick();
  }

  /** Stop at once, leaving the stage as if nothing had played. */
  cancel() {
    if (!this.playing) return;
    const { cues, stage } = this.playing;
    this.clock.cancel(this.frame);
    this.playing = null;
    // Backwards, so that each effect finds things as it left them.
    for (const cue of cues.reverse()) if (cue.state === "running") cue.handle.dispose();
    stage.render();
    this.onChange(null);
  }

  tick() {
    const { cues, event, stage, start, end } = this.playing;
    const time = this.clock.now() - start;
    try {
      for (const cue of cues) this.advance(cue, time, event, stage);
    } catch (error) {
      console.error("The animation was stopped:", error); // reviewing the game goes on
      return this.cancel();
    }
    if (time >= end) return this.cancel();
    stage.render();
    this.frame = this.clock.request(() => this.tick());
  }

  advance(cue, time, event, stage) {
    if (cue.state === "done" || time < cue.at) return;
    if (cue.state === "waiting") {
      const effect = this.extras[cue.effect] ?? stage.effects[cue.effect];
      cue.handle = effect(stage, event, cue.options);
      cue.state = "running";
    }
    const progress = Math.min(1, (time - cue.at) / cue.length);
    cue.handle.update(progress, time);
    if (progress < 1) return;
    cue.handle.dispose();
    cue.state = "done";
  }
}
