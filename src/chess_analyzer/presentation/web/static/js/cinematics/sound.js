// Plays the score of a cinematic with the instruments of instruments.js. Everything is made
// on the spot with the Web Audio API, so there are no files to load.
import { INSTRUMENTS } from "./instruments.js";

const VOLUME = 0.55;
const HALL = { seconds: 2.4, level: 0.28 };
let context;

/** An effect for the controller: a score is [[time, instrument, options], ...]. Stops with the cinematic. */
export function sound(stage, event, { score }) {
  context ??= new AudioContext();
  // Browsers keep pages silent until the first click or key press.
  if (context.state === "suspended") context.resume().catch(() => {});
  const { input, output } = concertHall(context, context.destination);
  perform(input, score, context.currentTime + 0.03);
  let finished = false;
  return {
    update(p) { finished = p >= 1; },
    dispose() {
      // At the end the last notes may ring out; a skipped cinematic is silent at once.
      const fade = finished ? 0.5 : 0.06;
      output.gain.setTargetAtTime(0, context.currentTime, fade);
      setTimeout(() => output.disconnect(), fade * 6000);
    },
  };
}

export function perform(input, score, start) {
  for (const [at, instrument, options = {}] of score) INSTRUMENTS[instrument](input, start + at, options);
}

const echoes = new WeakMap();

/** The room it is played in: some echo, and a limit for when much happens at once. */
export function concertHall(audio, destination) {
  const [input, wet, output] = [1, HALL.level, VOLUME].map((gain) => new GainNode(audio, { gain }));
  if (!echoes.has(audio)) echoes.set(audio, echo(audio));
  const room = new ConvolverNode(audio, { buffer: echoes.get(audio) });
  const limit = new DynamicsCompressorNode(audio, { threshold: -14, knee: 10, ratio: 8, attack: 0.004, release: 0.2 });
  input.connect(limit);
  input.connect(room).connect(wet).connect(limit);
  limit.connect(output).connect(destination);
  return { input, output };
}

function echo(audio) {
  const length = Math.round(audio.sampleRate * HALL.seconds);
  const buffer = new AudioBuffer({ length, numberOfChannels: 2, sampleRate: audio.sampleRate });
  for (const channel of [0, 1]) {
    const samples = buffer.getChannelData(channel);
    let dull = 0; // high notes fade sooner
    for (let i = 0; i < length; i++) {
      const left = 1 - i / length;
      dull += (Math.random() * 2 - 1 - dull) * (0.12 + 0.6 * left ** 2);
      samples[i] = dull * left ** 3;
    }
  }
  return buffer;
}
