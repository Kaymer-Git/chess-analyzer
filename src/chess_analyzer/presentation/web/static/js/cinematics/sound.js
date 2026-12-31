// Sound effects, made on the spot with the Web Audio API, so there are no files to load.

let context;

/** An effect for the controller. Stops with the cinematic. */
export function sound(stage, event, { name }) {
  context ??= new AudioContext();
  // Browsers keep pages silent until the first click or key press.
  if (context.state === "suspended") context.resume().catch(() => {});
  const output = new GainNode(context, { gain: 0.32 });
  output.connect(context.destination);
  SOUNDS[name](output, context.currentTime + 0.02);
  return {
    update() {},
    dispose() {
      output.gain.setTargetAtTime(0, context.currentTime, 0.12);
      setTimeout(() => output.disconnect(), 900);
    },
  };
}

const SOUNDS = {
  /** Steel on steel, then a short fanfare. */
  great(output, at) {
    strike(output, at, 1);
    [[0.12, 392], [0.24, 523.25], [0.38, 659.25], [0.38, 783.99]].forEach(([delay, pitch]) => horn(output, at + delay, pitch, delay > 0.3 ? 1.1 : 0.22, 0.5));
  },
  /** A rising shimmer, a deep impact with the shockwave, and a chord. */
  brilliant(output, at) {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((pitch, i) => bell(output, at + i * 0.13, pitch, 0.1));
    whoosh(output, at + 0.6, 1.4);
    strike(output, at + 0.85, 0.7);
    boom(output, at + 2);
    strike(output, at + 2, 1);
    [261.63, 392, 523.25, 659.25, 783.99].forEach((pitch) => horn(output, at + 2, pitch, 1.7, 0.2));
    [1568, 2093, 2637].forEach((pitch, i) => bell(output, at + 2.15 + i * 0.12, pitch, 0.07));
  },
};

/** A note that starts quickly and fades out. */
function note(output, at, { type = "sine", pitch, length, level, attack = 0.005, filter }) {
  const tone = new OscillatorNode(context, { type, frequency: pitch });
  const volume = new GainNode(context, { gain: 0 });
  volume.gain.linearRampToValueAtTime(0, at);
  volume.gain.linearRampToValueAtTime(level, at + attack);
  volume.gain.exponentialRampToValueAtTime(0.0001, at + length);
  tone.connect(volume);
  if (filter) volume.connect(new BiquadFilterNode(context, { type: "lowpass", frequency: filter })).connect(output);
  else volume.connect(output);
  tone.start(at);
  tone.stop(at + length);
  return tone;
}

// Metal rings at frequencies that aren't multiples of each other.
const strike = (output, at, level) => [1, 1.51, 2.13, 2.87, 3.76, 4.93].forEach((ratio, i) =>
  note(output, at, { pitch: 1180 * ratio, length: 0.9 / (1 + i * 0.35), level: (level * 0.4) / (1 + i * 0.5) }));
const bell = (output, at, pitch, level) => [1, 2.76].forEach((ratio) => note(output, at, { pitch: pitch * ratio, length: 1.1 / ratio, level: level / ratio }));
const horn = (output, at, pitch, length, level) => [0.996, 1.004].forEach((detune) =>
  note(output, at, { type: "sawtooth", pitch: pitch * detune, length, level: level / 2, attack: 0.04, filter: 1700 }));

function boom(output, at) {
  note(output, at, { pitch: 90, length: 1.5, level: 0.9 }).frequency.exponentialRampToValueAtTime(32, at + 1.1);
  noise(output, at, 0.5, 0.4, [420, 90]);
}
const whoosh = (output, at, length) => noise(output, at, length, 0.22, [250, 3200], length * 0.95);

function noise(output, at, length, level, [from, to], attack = 0.005) {
  const buffer = new AudioBuffer({ length: context.sampleRate * length, sampleRate: context.sampleRate });
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const source = new AudioBufferSourceNode(context, { buffer });
  const filter = new BiquadFilterNode(context, { type: "bandpass", Q: 0.8, frequency: from });
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + length);
  const volume = new GainNode(context, { gain: 0 });
  volume.gain.linearRampToValueAtTime(0, at);
  volume.gain.linearRampToValueAtTime(level, at + attack);
  volume.gain.linearRampToValueAtTime(0, at + length);
  source.connect(filter).connect(volume).connect(output);
  source.start(at);
}
