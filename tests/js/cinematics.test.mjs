// Run by tests/test_battlefield.py, or directly with `node --test tests/js`.
import assert from "node:assert/strict";
import { test } from "node:test";

const BASE = "../../src/chess_analyzer/presentation/web/static/js";
const { CinematicController } = await import(`${BASE}/cinematics/controller.js`);
const { sequenceFor } = await import(`${BASE}/cinematics/sequences.js`);
const { gestureFor } = await import(`${BASE}/cinematics/gestures.js`);
const { cleanSettings, loadSettings, saveSettings } = await import(`${BASE}/cinematics/settings.js`);
const { ARMIES } = await import(`${BASE}/battlefield/armies/index.js`);
const { TAGS } = await import(`${BASE}/score.js`);
const { REST } = await import(`${BASE}/battlefield/renderers/three/miniature.js`);
const { EFFECTS } = await import(`${BASE}/battlefield/renderers/three/effects.js`);

const ON = { enabled: true, sound: true, camera: true, intensity: 1, reducedMotion: false };
const move = (classification, values = {}) => ({ classification, from: "g1", to: "f3", side: "white", type: "N", army: "rome", ...values });
const length = (cues) => Math.max(...cues.map((cue) => cue.at + cue.length));
const effects = (cues) => new Set(cues.map(({ effect }) => effect));

/** A stage that only writes down what happens, and a clock moved by hand. */
function setUp(settings = ON) {
  const log = [];
  const running = new Set();
  const stage = {
    render() {},
    effects: new Proxy({}, {
      get: (_, name) => () => {
        const effect = { update: (p) => log.push([name, p]), dispose: () => { running.delete(effect); log.push([name, "disposed"]); } };
        running.add(effect);
        return effect;
      },
    }),
  };
  let time = 0;
  let next = null;
  const clock = { now: () => time, request: (callback) => { next = callback; return 1; }, cancel: () => { next = null; } };
  const changes = [];
  const controller = new CinematicController({ settings: () => settings, clock, extras: { sound: stage.effects.sound }, onChange: (event) => changes.push(event?.classification ?? null) });
  const advance = (seconds) => {
    time += seconds;
    const callback = next;
    next = null;
    callback?.();
  };
  return { controller, stage, log, running, changes, advance };
}

test("every verdict has a sequence, made of effects that exist", () => {
  for (const verdict of Object.keys(TAGS)) {
    for (const type of "PNBRQK") {
      for (const { effect } of sequenceFor(move(verdict, { type }), ON)) {
        assert.ok(effect === "sound" || EFFECTS[effect], `${verdict} uses the unknown effect ${effect}`);
      }
    }
  }
});

test("a brilliant move is longer and richer than a great one, and both than the rest", () => {
  const [great, brilliant, best] = ["great", "brilliant", "best"].map((verdict) => sequenceFor(move(verdict), ON));
  assert.ok(length(great) >= 2 && length(great) <= 2.5);
  assert.ok(length(brilliant) >= 4 && length(brilliant) <= 4.5);
  for (const effect of ["dim", "shockwave", "allies"]) {
    assert.ok(effects(brilliant).has(effect) && !effects(great).has(effect));
  }
  assert.ok(length(best) < length(great) && !effects(best).has("camera"));
});

test("every soldier of every army has its own gesture, and fortresses light up instead", () => {
  for (const { id } of ARMIES) {
    for (const verdict of ["great", "brilliant"]) {
      for (const type of "PNBQK") {
        const frames = gestureFor(id, type, verdict);
        const times = frames.map(({ at }) => at);
        assert.deepEqual(times, [...times].sort((a, b) => a - b));
        assert.ok(times[0] > 0 && times.at(-1) < 1);
        for (const { pose } of frames) for (const joint of Object.keys(pose)) assert.ok(joint in REST, joint);
      }
      assert.ok(id === "classic" || gestureFor(id, "R", verdict) === null);
      assert.ok(effects(sequenceFor(move(verdict, { type: "R" }), ON)).has("beacon"));
    }
  }
  const pawns = ARMIES.map(({ id }) => JSON.stringify(gestureFor(id, "P", "great")));
  assert.equal(new Set(pawns).size, ARMIES.length);
});

test("settings switch parts off", () => {
  const event = move("brilliant");
  assert.deepEqual(sequenceFor(event, { ...ON, enabled: false }), []);
  assert.ok(!effects(sequenceFor(event, { ...ON, sound: false })).has("sound"));
  assert.ok(!effects(sequenceFor(event, { ...ON, camera: false })).has("camera"));
  assert.deepEqual([...effects(sequenceFor(event, { ...ON, reducedMotion: true }))], ["pulse", "sound"]);
  const particles = (intensity) => sequenceFor(event, { ...ON, intensity }).find(({ effect }) => effect === "particles").options.count;
  assert.ok(particles(0.5) < particles(1) && particles(1) < particles(1.5));
});

test("a cinematic runs to its end and leaves nothing behind", () => {
  const { controller, stage, running, changes, log, advance } = setUp();
  controller.play(move("great"), stage);
  assert.ok(controller.playing && running.size > 0);
  for (let i = 0; i < 60; i++) advance(0.05);
  assert.equal(controller.playing, null);
  assert.equal(running.size, 0);
  assert.deepEqual(changes, ["great", null]);
  assert.ok(log.some(([name, p]) => name === "gesture" && p === 1));
});

test("cancelling half-way puts everything back, once", () => {
  const { controller, stage, running, log, advance } = setUp();
  controller.play(move("brilliant"), stage);
  advance(2.6);
  assert.ok(running.size > 3);
  controller.cancel();
  controller.cancel();
  assert.equal(running.size, 0);
  const before = log.length;
  advance(1);
  assert.equal(log.length, before);
});

test("a new cinematic replaces the one that is playing", () => {
  const { controller, stage, running, changes, advance } = setUp();
  controller.play(move("brilliant"), stage);
  advance(1);
  controller.play(move("great"), stage);
  assert.deepEqual(changes, ["brilliant", null, "great"]);
  for (let i = 0; i < 60; i++) advance(0.05);
  assert.equal(running.size, 0);
});

test("a failing effect ends the cinematic, not the review", (t) => {
  t.mock.method(console, "error", () => {});
  const { controller, running, changes, advance } = setUp();
  const good = { update() {}, dispose() { running.delete(good); } };
  const stage = { render() {}, effects: new Proxy({}, { get: (_, name) => () => {
    if (name === "glow") throw new Error("broken");
    running.add(good);
    return good;
  } }) };
  controller.play(move("great"), stage);
  advance(1);
  assert.equal(controller.playing, null);
  assert.equal(running.size, 0);
  assert.deepEqual(changes, ["great", null]);
});

test("a stage without effects, such as the flat board, plays nothing", () => {
  const { controller, changes } = setUp();
  controller.play(move("brilliant"), { render() {} });
  assert.deepEqual(changes, []);
});

test("settings are remembered, and damaged ones repaired", () => {
  const items = {};
  const storage = { getItem: (key) => items[key] ?? null, setItem: (key, value) => { items[key] = value; } };
  saveSettings({ ...ON, sound: false, intensity: 0.7 }, storage);
  assert.deepEqual(loadSettings(storage), { ...ON, sound: false, intensity: 0.7 });
  assert.deepEqual(cleanSettings({ sound: "loud", intensity: 99 }), { ...ON, intensity: 1.6 });
  items.animations = "{oops";
  assert.deepEqual(loadSettings(storage), ON);
});
