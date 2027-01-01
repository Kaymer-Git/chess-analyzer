// The visit from the 2D board to 3D, without drawing anything.
import assert from "node:assert/strict";
import { test } from "node:test";

const BASE = "../../src/chess_analyzer/presentation/web/static/js/battlefield";
const { Visit } = await import(`${BASE}/visit.js`);

const theme = (id) => ({ environment: { id }, armies: { white: { id }, black: { id } } });
const SCENE = { pieces: {}, lastMove: { from: "e2", to: "e4", tag: "great", animate: true } };

function setUp({ load } = {}) {
  const log = [];
  const cinematics = {
    playing: null,
    play(event, stage, done) { this.playing = event; this.done = done; log.push(event.visit); },
    cancel() {
      if (!this.playing) return;
      this.playing = null;
      this.done();
    },
  };
  class Stage {
    setTheme({ environment }) { log.push(environment.id); }
    draw() {}
    hold() {}
    dispose() { log.push("disposed"); }
  }
  const layer = {
    visible: false, closeUp: ({ from }) => ({ square: from }), place() {}, remove() {}, drawn: async () => {},
    show(opacity) { this.visible = opacity > 0; },
    fade() { this.visible = false; },
    hide() { this.visible = false; },
  };
  const visit = new Visit({ board: {}, cinematics, layer, load: load ?? (async () => Stage), onFail: () => log.push("failed") });
  return { visit, cinematics, log, layer };
}

test("once 3D is ready, the flat board waits until it is covered", async () => {
  const { visit, cinematics, log } = setUp();
  await visit.prepare(theme("rome"), SCENE);
  let covered = 0;
  await visit.play({}, SCENE, theme("rome"), () => covered++);
  assert.deepEqual([log, covered, visit.active], [["rome", "arrive"], 0, true]);
  cinematics.cancel(); // skipped before it was covered
  assert.deepEqual([covered, visit.active], [1, false]);
  visit.dispose();
});

test("while 3D is loading, the move is shown at once and the cinematic follows", async () => {
  const { visit, log } = setUp();
  let covered = 0;
  const played = visit.play({}, SCENE, theme("rome"), () => covered++);
  assert.equal(covered, 1);
  await played;
  assert.deepEqual(log, ["rome", "arrive"]);
  visit.cinematics.cancel();
  visit.dispose();
});

test("moving on while 3D is loading plays nothing", async () => {
  const { visit, log } = setUp();
  const played = visit.play({}, SCENE, theme("rome"));
  visit.forget();
  await played;
  assert.deepEqual(log, ["rome"]);
  visit.dispose();
});

test("another battlefield is loaded before anything plays in it", async () => {
  const { visit, log, cinematics } = setUp();
  await visit.prepare(theme("rome"), SCENE);
  await visit.play({}, SCENE, theme("japan"));
  assert.deepEqual(log, ["rome", "japan", "arrive"]);
  cinematics.cancel();
  visit.dispose();
});

test("a second great move continues in 3D", async () => {
  const { visit, log, layer, cinematics } = setUp();
  await visit.prepare(theme("rome"), SCENE);
  await visit.play({}, SCENE, theme("rome"));
  layer.visible = true;
  await visit.play({}, SCENE, theme("rome"));
  assert.deepEqual(log, ["rome", "arrive", "stay"]);
  cinematics.cancel();
  visit.dispose();
});

test("without 3D the move is still shown", async (t) => {
  t.mock.method(console, "warn", () => {});
  const { visit, log } = setUp({ load: async () => { throw new Error("no WebGL"); } });
  let covered = 0;
  await visit.play({}, SCENE, theme("rome"), () => covered++);
  assert.deepEqual([covered, log], [1, ["failed"]]);
  visit.dispose();
});
