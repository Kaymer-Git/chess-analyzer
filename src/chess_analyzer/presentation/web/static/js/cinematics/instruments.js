// The instruments of the scores in pieces/*.js. Each is (output, at, options) and plays one
// sound at a moment of the audio clock. A recording could be played in the same place.

const sum = (output, ...nodes) => nodes.reduce((from, to) => from.connect(to)).connect(output);

/** A note that swells for `attack` seconds, stays, and fades out over `release`. */
function tone(output, at, { type = "sine", pitch, length, level, attack = 0.005, release = length - attack, detune = 0, through = [] }) {
  const audio = output.context;
  const voice = new OscillatorNode(audio, { type, frequency: pitch, detune });
  const volume = new GainNode(audio, { gain: 0 });
  volume.gain.setValueAtTime(0, at);
  volume.gain.linearRampToValueAtTime(level, at + attack);
  volume.gain.setValueAtTime(level, Math.max(at + attack, at + length - release));
  volume.gain.exponentialRampToValueAtTime(level * 0.001, at + length);
  sum(output, voice, volume, ...through);
  voice.start(at);
  voice.stop(at + length);
  return voice;
}

const noises = new WeakMap();
/** Noise through a filter that moves from one pitch to another. */
function noise(output, at, { length, level, from, to = from, q = 0.8, attack = 0.005, type = "bandpass" }) {
  const audio = output.context;
  if (!noises.has(audio)) {
    const buffer = new AudioBuffer({ length: audio.sampleRate * 3, sampleRate: audio.sampleRate });
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    noises.set(audio, buffer);
  }
  const source = new AudioBufferSourceNode(audio, { buffer: noises.get(audio), loop: true });
  const filter = new BiquadFilterNode(audio, { type, Q: q, frequency: from });
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + length);
  const volume = new GainNode(audio, { gain: 0 });
  volume.gain.setValueAtTime(0, at);
  volume.gain.linearRampToValueAtTime(level, at + attack);
  volume.gain.linearRampToValueAtTime(0, at + length);
  sum(output, source, filter, volume);
  source.start(at, Math.random() * 2);
  source.stop(at + length);
  return volume;
}

/** Metal and stone ring at frequencies that aren't multiples of each other. */
const ring = (output, at, { pitch, ratios, length, level }) => ratios.forEach((ratio, i) =>
  tone(output, at, { pitch: pitch * ratio, length: length / (1 + i * 0.4), level: level / (1 + i * 0.6) }));
const METAL = [1, 1.51, 2.13, 2.87, 3.76, 4.93];

export const INSTRUMENTS = {
  // Orchestra

  /** Brass opens up as it is blown. */
  horn(output, at, { pitch, length = 1, level = 0.3 }) {
    const open = () => {
      const filter = new BiquadFilterNode(output.context, { type: "lowpass", Q: 0.9, frequency: pitch * 1.5 });
      filter.frequency.setValueAtTime(pitch * 1.5, at);
      filter.frequency.linearRampToValueAtTime(Math.min(5200, pitch * 6.5), at + 0.09);
      filter.frequency.exponentialRampToValueAtTime(pitch * 2.2, at + length);
      return filter;
    };
    for (const detune of [-7, 5]) tone(output, at, { type: "sawtooth", pitch, detune, length, level: level * 0.42, attack: 0.045, release: length * 0.55, through: [open()] });
  },
  strings(output, at, { pitch, length = 2, level = 0.2, attack = 0.4 }) {
    for (const detune of [-11, -3, 4, 12]) {
      tone(output, at, { type: "sawtooth", pitch, detune, length, level: level * 0.3, attack: Math.min(attack, length * 0.8), release: Math.min(length * 0.2, length - Math.min(attack, length * 0.8)),
        through: [new BiquadFilterNode(output.context, { type: "lowpass", frequency: Math.min(3600, pitch * 5) })] });
    }
  },
  /** Voices, or something like them: two formants of an open vowel. */
  choir(output, at, { pitch, length = 2, level = 0.2, attack = 0.8 }) {
    for (const [formant, share] of [[620, 1], [1060, 0.6]]) for (const detune of [-9, 7]) {
      const voice = tone(output, at, { type: "sawtooth", pitch, detune, length, level: level * share, attack, release: length * 0.4, through: [new BiquadFilterNode(output.context, { type: "bandpass", Q: 5, frequency: formant })] });
      const sway = new OscillatorNode(output.context, { frequency: 5.1 + detune * 0.03 });
      sway.connect(new GainNode(output.context, { gain: 11 })).connect(voice.detune);
      sway.start(at);
      sway.stop(at + length);
    }
  },
  chime: (output, at, { pitch, level = 0.1 }) => ring(output, at, { pitch, ratios: [1, 2.76, 5.4], length: 1.7, level }),
  bell: (output, at, { pitch = 196, level = 0.35, length = 2.4 }) => ring(output, at, { pitch, ratios: [0.5, 1, 1.19, 1.5, 2, 2.74, 4.07], length, level: level * 0.6 }),
  drum(output, at, { pitch = 60, level = 0.6 }) {
    tone(output, at, { pitch: pitch * 1.7, length: 0.7, level }).frequency.exponentialRampToValueAtTime(pitch, at + 0.09);
    noise(output, at, { length: 0.07, level: level * 0.5, from: 900, to: 240 });
  },
  /** A drum roll that grows louder. */
  roll(output, at, { length = 1, level = 0.5 }) {
    const strokes = Math.round(length * 17);
    for (let i = 0; i < strokes; i++) INSTRUMENTS.drum(output, at + (i / strokes) * length, { pitch: 74 + (i % 2) * 5, level: level * (0.12 + 0.6 * (i / strokes) ** 1.6) });
  },
  boom(output, at, { pitch = 90, level = 0.9 }) {
    tone(output, at, { pitch, length: 1.8, level }).frequency.exponentialRampToValueAtTime(pitch * 0.36, at + 1.2);
    noise(output, at, { length: 0.6, level: level * 0.5, from: 420, to: 80 });
  },
  whoosh: (output, at, { length = 1, level = 0.2 }) => noise(output, at, { length, level, from: 220, to: 2600, attack: length * 0.93 }),

  // Weapons and armour

  strike: (output, at, { pitch = 1180, level = 0.7 }) => ring(output, at, { pitch, ratios: METAL, length: 1.1, level: level * 0.34 }),
  /** Steel leaving its scabbard. */
  draw(output, at, { level = 0.22 }) {
    noise(output, at, { length: 0.34, level, from: 2300, to: 6800, q: 5, attack: 0.2 });
    ring(output, at + 0.26, { pitch: 2350, ratios: [1, 1.48, 2.09], length: 0.9, level: level * 0.3 });
  },
  /** A blade through the air. */
  blade: (output, at, { length = 0.4, up = false, level = 0.2 }) => {
    noise(output, at, { length, level, from: up ? 700 : 2600, to: up ? 3400 : 600, q: 2.2, attack: length * 0.6 });
    noise(output, at + length * 0.3, { length: length * 0.6, level: level * 0.25, from: 5200, to: 7800, q: 12, attack: length * 0.3 });
  },
  armour(output, at, { level = 0.06 }) {
    for (let i = 0; i < 7; i++) ring(output, at + i * 0.034 + Math.random() * 0.02, { pitch: 2100 + Math.random() * 2600, ratios: [1, 1.63], length: 0.12, level: level * (0.5 + Math.random() * 0.5) });
  },
  /** A hand's weight on a wooden shield with a metal boss. */
  shield(output, at, { level = 0.6 }) {
    tone(output, at, { pitch: 210, length: 0.2, level: level * 0.7 }).frequency.exponentialRampToValueAtTime(120, at + 0.1);
    noise(output, at, { length: 0.08, level: level * 0.7, from: 1300, to: 500 });
    ring(output, at, { pitch: 640, ratios: METAL.slice(0, 4), length: 0.4, level: level * 0.12 });
  },

  // Bodies and stone

  step: (output, at, { level = 0.5 }) => {
    noise(output, at, { length: 0.09, level: level * 0.7, from: 480, to: 160 });
    noise(output, at + 0.05, { length: 0.07, level: level * 0.2, from: 2200, to: 1400 });
  },
  hoof(output, at, { level = 0.7 }) {
    for (const [delay, share] of [[0, 1], [0.045, 0.55]]) {
      tone(output, at + delay, { pitch: 460, length: 0.09, level: level * share * 0.6 }).frequency.exponentialRampToValueAtTime(190, at + delay + 0.05);
      noise(output, at + delay, { length: 0.05, level: level * share * 0.5, from: 1500, to: 600 });
    }
  },
  snort(output, at, { level = 0.22 }) {
    for (const [delay, length] of [[0, 0.16], [0.13, 0.3]]) noise(output, at + delay, { length, level, from: 950, to: 380, q: 1.4, attack: 0.03 });
  },
  /** A whinny: up, and trembling down. */
  neigh(output, at, { level = 0.11 }) {
    for (const [formant, share] of [[1250, 1], [2500, 0.6]]) {
      const voice = tone(output, at, { type: "sawtooth", pitch: 620, length: 1.25, level: level * share, attack: 0.09, release: 0.5, through: [new BiquadFilterNode(output.context, { type: "bandpass", Q: 2.4, frequency: formant })] });
      voice.frequency.exponentialRampToValueAtTime(1080, at + 0.24);
      voice.frequency.exponentialRampToValueAtTime(430, at + 1.25);
      const tremble = new OscillatorNode(output.context, { frequency: 13 });
      tremble.connect(new GainNode(output.context, { gain: 130 })).connect(voice.detune);
      tremble.start(at);
      tremble.stop(at + 1.25);
    }
    noise(output, at + 0.1, { length: 1, level: level * 0.3, from: 2600, to: 1100, attack: 0.2 });
  },
  /** Stone sliding on stone. */
  stone(output, at, { length = 1, level = 0.5 }) {
    const grains = Math.round(length * 26);
    noise(output, at, { length, level: level * 0.5, from: 190, to: 130, q: 1.6, attack: length * 0.3 });
    for (let i = 0; i < grains; i++) noise(output, at + Math.random() * length * 0.9, { length: 0.05 + Math.random() * 0.06, level: level * 0.4 * Math.random(), from: 260 + Math.random() * 500, q: 3 });
  },
  rumble(output, at, { length = 2, level = 0.6 }) {
    noise(output, at, { length, level, from: 48, to: 95, q: 0.9, attack: length * 0.8, type: "lowpass" });
    tone(output, at, { type: "triangle", pitch: 34, length, level: level * 0.45, attack: length * 0.75 });
  },

  // One for each army, at the great moment

  taiko(output, at, { level = 0.6 }) {
    INSTRUMENTS.drum(output, at, { pitch: 78, level });
    INSTRUMENTS.drum(output, at + 0.17, { pitch: 92, level: level * 0.6 });
    INSTRUMENTS.drum(output, at + 0.34, { pitch: 78, level: level * 0.9 });
  },
  /** A Roman buccina: two calls. */
  buccina(output, at, { level = 0.6 }) {
    INSTRUMENTS.horn(output, at, { pitch: 196, length: 0.28, level: level * 0.5 });
    INSTRUMENTS.horn(output, at + 0.24, { pitch: 293.66, length: 1.3, level: level * 0.5 });
  },
  gong: (output, at, { level = 0.6 }) => ring(output, at, { pitch: 104, ratios: [1, 1.34, 1.71, 2.23, 2.78, 3.41, 4.6], length: 3, level: level * 0.42 }),
  sistrum(output, at, { level = 0.6 }) {
    for (const [delay, share] of [[0, 1], [0.12, 0.5], [0.24, 0.8], [0.36, 0.5], [0.48, 0.9]]) INSTRUMENTS.armour(output, at + delay, { level: level * share * 0.12 });
  },
  shimmer: (output, at, { level = 0.6 }) => [1318.5, 1661.2, 1975.5, 2637, 3322.4].forEach((pitch, i) => INSTRUMENTS.chime(output, at + i * 0.07, { pitch, level: level * 0.1 })),
  /** Turned wood on wood. */
  wood(output, at, { level = 0.6 }) {
    ring(output, at, { pitch: 340, ratios: [1, 2.6, 4.1], length: 0.22, level: level * 0.7 });
    noise(output, at, { length: 0.04, level: level * 0.5, from: 1100, to: 500 });
  },
};
