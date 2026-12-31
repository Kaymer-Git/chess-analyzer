// Turning, zooming and moving the 3D view.
import assert from "node:assert/strict";
import { test } from "node:test";

const { LIMITS, VIEW, View } = await import("../../src/chess_analyzer/presentation/web/static/js/battlefield/renderers/three/view.js");
const settle = (view) => { for (let i = 0; i < 200 && view.advance(1 / 60); i++); return view; };
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

test("zooming comes closer smoothly and stops at the limits", () => {
  const view = new View();
  view.zoom(2);
  assert.ok(view.advance(1 / 60) && view.distance < VIEW.distance && view.distance > VIEW.distance / 2);
  near(settle(view).distance, VIEW.distance / 2);
  view.zoom(100);
  near(settle(view).distance, LIMITS.distance[0]);
  assert.equal(view.closeness, 1);
  view.zoom(0.001);
  near(settle(view).distance, VIEW.distance);
  assert.ok(!view.zoomed);
});

test("the place under the pointer stays where it is, also on the way", () => {
  const view = new View();
  view.zoom(1.5);
  settle(view);
  const place = { x: 1, z: -0.8 };
  const seen = () => [(place.x - view.x) / view.distance, (place.z - view.z) / view.distance];
  const before = seen();
  view.zoom(1.4, place);
  for (let i = 0; i < 5; i++) {
    view.advance(1 / 60);
    seen().forEach((value, k) => near(value, before[k]));
  }
});

test("the view never leaves the board, and zooming out brings it back to the middle", () => {
  const view = new View();
  view.pan(3, 3);
  assert.equal(view.x, 0);
  view.zoom(4);
  settle(view);
  view.pan(50, -50);
  assert.ok(view.x > 3 && view.x < 4.5 && view.z === -view.x);
  view.zoom(0.01);
  settle(view);
  near(view.x, 0);
  near(view.z, 0);
});

test("resetting shows the whole board from the start", () => {
  const view = new View();
  view.orbit(1, 9);
  assert.equal(view.elevation, LIMITS.elevation[1]);
  view.zoom(3);
  settle(view);
  view.reset();
  assert.deepEqual({ ...view }, { ...new View() });
});
