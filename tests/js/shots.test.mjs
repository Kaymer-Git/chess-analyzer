// The cinematic camera finds a place from which the piece can be seen.
import assert from "node:assert/strict";
import { test } from "node:test";

const { blockage, clearView, shotAt, tracksOf } = await import("../../src/chess_analyzer/presentation/web/static/js/battlefield/renderers/three/shots.js");
const LOW = { turn: 0, elevation: 0.1, distance: 3.5, height: 0.95 };
const person = (x, z) => ({ x, z, height: 1.1, radius: 0.34 });

test("somebody in between blocks a low shot, but not a high one or one to the side", () => {
  assert.ok(blockage(LOW, [person(0, 1.5)]) > 0.3);
  assert.equal(blockage({ ...LOW, elevation: 0.9 }, [person(0, 1.5)]), 0);
  assert.equal(blockage(LOW, [person(1.5, 1.5), person(0, -1), person(0, 6)]), 0);
});

test("the camera goes round what is in the way, and otherwise stays as planned", () => {
  const tracks = tracksOf([{ at: 0 }, { at: 1, near: 1, ...LOW }, { at: 3, near: 1, ...LOW }, { at: 4 }]);
  assert.deepEqual(clearView(tracks, 4, [], 0), { shift: 0, raise: 0, cost: 0 });
  const others = [person(0, 1), person(0, 2)];
  const clear = clearView(tracks, 4, others, 0);
  assert.ok(clear.shift !== 0 || clear.raise > 0);
  assert.equal(blockage(shotAt(tracks, 2, clear), others), 0);
});

test("a shot starts and ends with the player's view", () => {
  const tracks = tracksOf([{ at: 0 }, { at: 1, near: 0.8, elevation: 0.2, distance: 4, turn: 0.5 }, { at: 2 }]);
  for (const time of [0, 2]) {
    const { near, turn } = shotAt(tracks, time, { shift: 0.4, raise: 0.2 });
    assert.deepEqual([near, turn], [0, 0]);
  }
  assert.equal(shotAt(tracks, 0).elevation, 0.2); // no detour on the way there
});
