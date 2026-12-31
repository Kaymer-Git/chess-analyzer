// Walking in 3D: feet that don't slide, legs that reach them.
import assert from "node:assert/strict";
import { test } from "node:test";

const JS = "../../src/chess_analyzer/presentation/web/static/js";
const { bend, feetAt, pace, stepsFor } = await import(`${JS}/battlefield/renderers/three/gait.js`);
const { canWalk, travelTime } = await import(`${JS}/cinematics/travel.js`);
const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);
const WAYS = [1, Math.SQRT2, 2, Math.sqrt(5), 4, 7];

test("both feet start and end next to each other", () => {
  for (const way of WAYS) {
    for (const s of [0, way]) for (const { at, lift } of feetAt(s, way, stepsFor(way))) {
      near(at, s);
      near(lift, 0);
    }
  }
});

test("a foot on the ground stays where it is, and one always is on the ground", () => {
  for (const way of WAYS) {
    const steps = stepsFor(way);
    let before = feetAt(0, way, steps);
    for (let i = 1; i <= 2000; i++) {
      const now = feetAt((way * i) / 2000, way, steps);
      assert.ok(now.some(({ lift }) => lift < 1e-9));
      now.forEach(({ at, lift }, foot) => {
        assert.ok(at >= before[foot].at - 1e-9, "never backwards");
        if (lift === 0 && before[foot].lift === 0) near(at, before[foot].at);
        near(at, before[foot].at, 0.02); // and never jumps
        assert.ok(Math.abs(at - (way * i) / 2000) <= steps.length * 0.75);
      });
      before = now;
    }
  }
});

test("the walk speeds up, slows down and arrives", () => {
  near(pace(0), 0);
  near(pace(0.5), 0.5);
  near(pace(1), 1);
  assert.ok(pace(0.05) < 0.05 && pace(0.95) > 0.95);
});

test("a bent leg ends where it should, with the knee on the right side", () => {
  const [upper, lower] = [[0.01, -0.22, 0.01], [0.005, -0.22, -0.01]];
  const turn = ([x, y, z], a) => [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  for (const knee of [1, -1]) for (const target of [[0.015, -0.4, 0.15], [0.015, -0.36, -0.12], [0.015, -0.3, 0.05]]) {
    const turns = bend(upper, lower, target, knee);
    const middle = turn(upper, turns.hip);
    const end = turn(lower, turns.hip + turns.knee).map((value, i) => value + middle[i]);
    near(end[1], target[1], 1e-3);
    near(end[2], target[2], 1e-3);
    const straight = (middle[1] / target[1]) * target[2];
    assert.ok((middle[2] - straight) * knee > 0);
  }
});

test("longer ways take longer, but not much too long, and only soldiers walk", () => {
  const time = (to, more) => travelTime({ from: "a1", to, army: "rome", type: "Q", ...more });
  assert.ok(time("a2") < time("a4") && time("a4") < time("a8"));
  assert.ok(time("a2") > 0.6 && time("h8") < 4);
  assert.equal(travelTime({ from: null, to: "a1", army: "rome", type: "K" }), 0);
  assert.ok(!canWalk({ army: "rome", type: "R" }) && !canWalk({ army: "classic", type: "P" }) && canWalk({ army: "rome", type: "N" }));
});
