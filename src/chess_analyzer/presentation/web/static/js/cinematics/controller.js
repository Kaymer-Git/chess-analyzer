// Plays cinematics, one at a time. It knows about time and cues, but not about chess, themes
// or how anything is drawn: effects come from the stage (a renderer) and from `extras`.
import { canPlayCinematics } from "./rules.js";
import { sequenceFor } from "./sequences.js";

const browserClock = {
  now: () => performance.now() / 1000,
  request: (callback) => requestAnimationFrame(callback),
  cancel: (id) => cancelAnimationFrame(id),
};

export class CinematicController {
  /**
   * `state` returns { is3D, settings }, which decide what may play. `extras` are effects that need no stage.
   * `onChange` is told whether something is playing.
   */
  constructor({ state, extras = {}, onChange = () => {}, clock = browserClock }) {
    Object.assign(this, { state, extras, onChange, clock });
    this.playing = null;
  }

  /**
   * The event is { classification, from, to, side, type, army, color, symbol }, and for a visit from
   * 2D also { visit, covered, closeUp }. `done` is called when it has ended, for whatever reason.
   */
  play(event, stage, done = () => {}) {
    this.cancel();
    const state = this.state();
    if (!canPlayCinematics(state) || !stage?.effects) return;
    const cues = sequenceFor(event, state.settings).map((cue) => ({ ...cue, state: "waiting" }));
    if (!cues.length) return;
    this.playing = { event, stage, cues, done, start: this.clock.now(), end: Math.max(...cues.map(({ at, length }) => at + length)) };
    this.onChange(event);
    this.tick();
  }

  /** Stop at once, leaving the stage as if nothing had played. */
  cancel() {
    if (!this.playing) return;
    const { cues, stage, done } = this.playing;
    this.clock.cancel(this.frame);
    this.playing = null;
    // Backwards, so that each effect finds things as it left them.
    for (const cue of cues.reverse()) if (cue.state === "running") cue.handle.dispose();
    stage.render();
    done();
    this.onChange(null);
  }

  tick() {
    if (!canPlayCinematics(this.state())) return this.cancel(); // switched off meanwhile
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
