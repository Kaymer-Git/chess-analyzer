// Run by tests/test_battlefield.py, or directly with `node --test "tests/js/*.test.mjs"`.
import assert from "node:assert/strict";
import { test } from "node:test";

const BASE = "../../src/chess_analyzer/presentation/web/static/js";
const { CinematicController } = await import(`${BASE}/cinematics/controller.js`);
const { sequenceFor } = await import(`${BASE}/cinematics/sequences.js`);
const { canPlayCinematics, canPlaySpecial, canVisit } = await import(`${BASE}/cinematics/rules.js`);
const { travelTime } = await import(`${BASE}/cinematics/travel.js`);
const { PIECES, cinematicFor, framesOf } = await import(`${BASE}/cinematics/registry.js`);
const { INSTRUMENTS } = await import(`${BASE}/cinematics/instruments.js`);
const { mannerOf } = await import(`${BASE}/cinematics/manners.js`);
const { along } = await import(`${BASE}/tracks.js`);
const { cleanSettings, loadSettings, saveSettings } = await import(`${BASE}/cinematics/settings.js`);
const { ARMIES } = await import(`${BASE}/battlefield/armies/index.js`);
const { TAGS } = await import(`${BASE}/score.js`);
const { REST } = await import(`${BASE}/battlefield/renderers/three/miniature.js`);
const { EFFECTS } = await import(`${BASE}/battlefield/renderers/three/effects.js`);

const ON = { enabled: true, great: true, brilliant: true, from2D: true, sound: true, camera: true, intensity: "medium", reducedMotion: false };
const move = (classification, values = {}) => ({ classification, from: "g1", to: "f3", side: "white", type: "N", army: "rome", ...values });
const length = (cues) => Math.max(...cues.map((cue) => cue.at + cue.length));
const effects = (cues) => new Set(cues.map(({ effect }) => effect));

/** A stage that only writes down what happens, and a clock moved by hand. */
function setUp(state = { is3D: true, settings: ON }) {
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
  const controller = new CinematicController({ state: () => state, clock, extras: { sound: stage.effects.sound }, onChange: (event) => changes.push(event?.classification ?? null) });
  const advance = (seconds) => {
    time += seconds;
    const callback = next;
    next = null;
    callback?.();
  };
  return { controller, stage, log, running, changes, advance, state };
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

const VERDICTS = ["great", "brilliant"];
const IN_3D = { is3D: true, settings: ON };
const everyCinematic = () => ARMIES.flatMap(({ id: army }) => Object.keys(PIECES).flatMap((type) => VERDICTS.map((classification) => {
  const event = { army, type, classification };
  return { ...event, name: `${army} ${type} ${classification}`, cinematic: cinematicFor(event, IN_3D) };
})));

test("each piece has a great and a brilliant cinematic of its own", () => {
  const all = Object.keys(PIECES).flatMap((type) => VERDICTS.map((classification) => cinematicFor({ type, classification, army: "medieval" }, IN_3D)));
  assert.equal(all.length, 12);
  for (const part of ["name", "camera", "lighting", "aura", "sound"]) assert.equal(new Set(all.map((cinematic) => JSON.stringify(cinematic[part]))).size, 12, part);
  const movements = all.map(({ movement }) => JSON.stringify(movement)).filter((movement) => movement !== "null");
  assert.equal(new Set(movements).size, 10); // fortresses can't gesture
});

test("each cinematic is complete, and ends when its last effect does", () => {
  for (const { name, type, army, classification, cinematic } of everyCinematic()) {
    const { duration, camera, lighting, aura, particles, reactions = [], sign, sound } = cinematic;
    const [least, most] = classification === "great" ? [2, 4] : [4, 7];
    assert.ok(duration >= least && duration <= most, `${name} takes ${duration}`);
    for (const track of [camera.map(({ at }) => at), lighting.dim.map(([at]) => at), lighting.lamp.map(([at]) => at)]) {
      assert.deepEqual([track[0], track.at(-1)], [0, duration], name);
      assert.deepEqual(track, [...track].sort((x, y) => x - y), name);
    }
    for (const { near = 0, turn = 0 } of [camera[0], camera.at(-1)]) assert.ok(near === 0 && turn % (Math.PI * 2) === 0, `${name} ends with the player's view`);
    for (const track of [lighting.dim, lighting.lamp]) assert.deepEqual([track[0][1], track.at(-1)[1]], [0, 0], name);
    const parts = [...aura, ...particles, ...reactions];
    for (const [effect, at, length] of parts) assert.ok(EFFECTS[effect] && at >= 0 && at + length <= duration + 1e-9, `${name} ${effect}`);
    assert.ok(aura.length && particles.length && sign.at < duration);
    for (const [at, instrument] of sound) assert.ok(INSTRUMENTS[instrument] && at >= 0 && at < duration, `${name} ${instrument}`);
    // The great moment is seen and heard together.
    assert.ok(sound.some(([at]) => Math.abs(at - sign.at) < 0.25), name);
    const frames = framesOf(cinematic, army, type);
    if (type === "R" && army !== "classic") assert.equal(frames, null);
    else {
      const times = frames.map(({ at }) => at);
      assert.deepEqual(times, [...times].sort((x, y) => x - y));
      assert.ok(times[0] > 0 && times.at(-1) < 1);
      for (const { pose } of frames) for (const [joint, value] of Object.entries(pose)) assert.ok(joint in REST && Number.isFinite(value), `${name} ${joint}`);
      for (const value of Object.values(frames.at(-1).pose)) assert.ok(Math.abs(value) < 4, `${name} would unwind`);
    }
  }
});

test("armies perform the same cinematic in their own way", () => {
  for (const type of "PNBQK") for (const verdict of VERDICTS) {
    const looks = ARMIES.map(({ id }) => JSON.stringify(framesOf(cinematicFor({ type, classification: verdict, army: id }, IN_3D), id, type)));
    assert.ok(new Set(looks).size === ARMIES.length, `${type} ${verdict}`);
  }
  const voices = ARMIES.map(({ id }) => mannerOf(id, "K").voice);
  assert.equal(new Set(voices).size, ARMIES.length);
});

test("there is no cinematic in 2D or when switched off", () => {
  const event = { type: "K", classification: "great", army: "rome" };
  assert.equal(cinematicFor(event, { is3D: false, settings: ON }), null);
  assert.equal(cinematicFor(event, { is3D: true, settings: { ...ON, great: false } }), null);
  assert.equal(cinematicFor({ ...event, classification: "best" }, IN_3D), null);
});

test("tracks pass their keys, and never go beyond them", () => {
  const keys = [[0, 0], [1, 0.8], [2, 1], [3, 0]];
  for (const [at, value] of keys) assert.ok(Math.abs(along(keys, at) - value) < 1e-9);
  for (let time = -1; time < 4; time += 0.01) assert.ok(along(keys, time) >= 0 && along(keys, time) <= 1);
});

test("settings switch parts off", () => {
  const event = move("brilliant");
  assert.deepEqual([...effects(sequenceFor(event, { ...ON, brilliant: false }))], ["move"]);
  assert.ok(effects(sequenceFor(event, { ...ON, great: false })).has("lighting"));
  assert.ok(!effects(sequenceFor(event, { ...ON, sound: false })).has("sound"));
  assert.ok(!effects(sequenceFor(event, { ...ON, camera: false })).has("camera"));
  assert.deepEqual([...effects(sequenceFor(event, { ...ON, reducedMotion: true }))], ["pulse", "sound"]);
  const particles = (intensity) => sequenceFor(event, { ...ON, intensity }).find(({ effect }) => effect === "particles").options.count;
  assert.ok(particles("low") < particles("medium") && particles("medium") < particles("high"));
});

test("a cinematic runs to its end and leaves nothing behind", () => {
  const { controller, stage, running, changes, log, advance } = setUp();
  controller.play(move("great"), stage);
  assert.ok(controller.playing && running.size > 0);
  for (let i = 0; i < 160; i++) advance(0.05);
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

test("cinematics play only in 3D and only when switched on", () => {
  for (const state of [{ is3D: false, settings: ON }, { is3D: true, settings: { ...ON, enabled: false } }]) {
    const { controller, stage, changes, log } = setUp(state);
    controller.play(move("brilliant"), stage); // a stage that could show it
    assert.equal(controller.playing, null);
    assert.deepEqual([changes, log], [[], []]);
    assert.equal(canPlayCinematics(state), false);
    assert.equal(canPlaySpecial(state, "brilliant"), false);
  }
  const state = { is3D: true, settings: { ...ON, great: false } };
  assert.deepEqual(["great", "brilliant", "best"].map((verdict) => canPlaySpecial(state, verdict)), [false, true, false]);
});

test("leaving 3D stops a cinematic at the next frame, whoever forgot to", () => {
  const { controller, stage, running, advance, state } = setUp({ is3D: true, settings: ON });
  controller.play(move("brilliant"), stage);
  advance(1);
  state.is3D = false;
  advance(0.02);
  assert.equal(controller.playing, null);
  assert.equal(running.size, 0);
});

test("a new cinematic replaces the one that is playing", () => {
  const { controller, stage, running, changes, advance } = setUp();
  controller.play(move("brilliant"), stage);
  advance(1);
  controller.play(move("great"), stage);
  assert.deepEqual(changes, ["brilliant", null, "great"]);
  for (let i = 0; i < 160; i++) advance(0.05);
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
  advance(travelTime(move("great")) + 1);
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
  saveSettings({ ...ON, sound: false, intensity: "low" }, storage);
  assert.deepEqual(loadSettings(storage), { ...ON, sound: false, intensity: "low" });
  assert.deepEqual(cleanSettings({ sound: "loud", intensity: "huge" }), ON);
  assert.deepEqual(cleanSettings({ intensity: 1.6 }), { ...ON, intensity: "high" });
  items.animations = "{oops";
  assert.deepEqual(loadSettings(storage), ON);
});

test("the 2D board turns to 3D only if that is wanted, and not with reduced motion", () => {
  const visits = (values, verdict = "great") => canVisit({ settings: { ...ON, ...values } }, verdict);
  assert.ok(visits({}) && visits({}, "brilliant"));
  assert.ok(!visits({}, "best"));
  for (const values of [{ from2D: false }, { reducedMotion: true }, { enabled: false }, { great: false }]) assert.ok(!visits(values));
});

test("a visit from 2D has a way there and back around the whole cinematic", () => {
  const plain = sequenceFor(move("brilliant"), ON);
  const visit = sequenceFor(move("brilliant", { visit: "arrive" }), ON);
  const [arrive, depart] = [visit[0], visit.at(-1)];
  assert.deepEqual([arrive.effect, depart.effect], ["arrive", "depart"]);
  const inside = visit.slice(1, -1);
  assert.deepEqual(inside.map(({ at }) => at), plain.map(({ at }) => at + arrive.length));
  assert.equal(depart.at, arrive.length + length(plain));
  assert.ok(!effects(sequenceFor(move("brilliant", { visit: "stay" }), ON)).has("arrive"));
  for (const { effect } of [arrive, depart]) assert.ok(EFFECTS[effect]);
});

test("whoever started a cinematic is told when it ends, once", () => {
  const { controller, stage, advance } = setUp();
  let ended = 0;
  controller.play(move("great"), stage, () => ended++);
  controller.cancel();
  controller.cancel();
  assert.equal(ended, 1);
  controller.play(move("great"), stage, () => ended++);
  advance(60);
  assert.equal(ended, 2);
});
