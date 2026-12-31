// Run by tests/test_battlefield.py, or directly with `node --test tests/js`.
import assert from "node:assert/strict";
import { test } from "node:test";

const BASE = "../../src/chess_analyzer/presentation/web/static/js/battlefield";
const { ARMIES, findArmy, pieceImage } = await import(`${BASE}/armies/index.js`);
const { ENVIRONMENTS } = await import(`${BASE}/environments/index.js`);
const { DEFAULT_LOADOUT, PRESETS, loadLoadout, resolveTheme, saveLoadout } = await import(`${BASE}/loadout.js`);
const { createScene, positionOf, squares } = await import(`${BASE}/scene.js`);
const { Battlefield } = await import(`${BASE}/battlefield.js`);

const THEMED = ["medieval", "rome", "japan", "china", "egypt", "fantasy"];
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const value = parseInt(hex.slice(i, i + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}
function fakeStorage(value) {
  const items = { battlefield: value };
  return { getItem: (key) => items[key] ?? null, setItem: (key, text) => { items[key] = text; } };
}

test("there are six battlefields besides the classic one, each with its own army", () => {
  assert.deepEqual(ENVIRONMENTS.map(({ id }) => id), ["classic", ...THEMED]);
  for (const { id, armies } of ENVIRONMENTS) {
    assert.equal(armies[0], id);
    for (const army of armies) assert.ok(findArmy(army), `${id} lists the unknown army ${army}`);
  }
});

for (const environment of ENVIRONMENTS.filter(({ id }) => THEMED.includes(id))) {
  test(`${environment.name} is complete`, () => {
    const { board, surroundings, lighting, marks } = environment;
    for (const part of [board.light.texture, board.dark.texture]) assert.match(part, /^<svg/);
    for (const part of [surroundings.skyline, surroundings.foreground]) assert.ok(part);
    assert.ok(lighting.sun.elevation > 0 && marks.arrow && board.frame.color);
  });
}

test("the squares are easy to tell apart on every battlefield", () => {
  for (const { id, board } of ENVIRONMENTS) {
    assert.ok(contrast(board.light.color, board.dark.color) >= 2, `${id} has too little contrast`);
  }
});

test("both sides of every army differ clearly, and each piece has a contrasting rim", () => {
  for (const { id, palettes } of ARMIES.filter((army) => army.palettes)) {
    const { white, black } = palettes;
    assert.ok(contrast(white.fill, black.fill) >= 7, `${id}: the sides look alike`);
    for (const side of [white, black]) assert.ok(contrast(side.fill, side.halo) >= 7, `${id}: weak outline`);
  }
});

test("every army has all pieces, and no two are the same", () => {
  const images = ARMIES.flatMap((army) =>
    ["white", "black"].flatMap((side) => [..."PNBRQK"].map((type) => pieceImage(army, side, type))));
  assert.equal(new Set(images).size, ARMIES.length * 12);
  assert.ok(!images.some((image) => image.includes("undefined")));
});

test("the choice is remembered, and the parts are independent", () => {
  const storage = fakeStorage();
  const mixed = { environment: "egypt", white: "rome", black: "japan", view: "tilted" };
  saveLoadout(mixed, storage);
  assert.deepEqual(loadLoadout(storage), mixed);
  const { environment, armies, tilted } = resolveTheme(mixed);
  assert.equal(tilted, true);
  assert.deepEqual([environment.id, armies.white.id, armies.black.id], ["egypt", "rome", "japan"]);
});

test("a damaged or outdated choice falls back to the default", () => {
  for (const saved of [undefined, "{oops", "null", "[]", '{"environment":"atlantis"}']) {
    assert.deepEqual(loadLoadout(fakeStorage(saved)), DEFAULT_LOADOUT);
  }
  assert.equal(loadLoadout(fakeStorage('{"environment":"rome","white":"gone"}')).environment, "rome");
  const blocked = { getItem() { throw new Error(); }, setItem() { throw new Error(); } };
  assert.deepEqual(loadLoadout(blocked), DEFAULT_LOADOUT);
  saveLoadout(DEFAULT_LOADOUT, blocked);
});

test("choices saved before there was 3D still count", () => {
  const saved = (tilted) => fakeStorage(JSON.stringify({ environment: "rome", white: "rome", black: "egypt", tilted }));
  assert.deepEqual(loadLoadout(saved(true)), { environment: "rome", white: "rome", black: "egypt", view: "tilted" });
  assert.equal(loadLoadout(saved(false)).view, "3d");
});

test("matching sets use the same army on both sides", () => {
  for (const { environment, white, black } of PRESETS) assert.ok(white === environment && black === environment);
});

test("a scene describes the position without saying how it looks", () => {
  const scene = createScene({ fen: START, lastMove: "e7e8q", tag: "best", arrow: "g1f3" });
  assert.equal(Object.keys(scene.pieces).length, 32);
  assert.deepEqual(scene.pieces.e1, { side: "white", type: "K" });
  assert.deepEqual(scene.lastMove, { from: "e7", to: "e8", tag: "best", animate: false });
  assert.deepEqual(scene.arrow, { from: "g1", to: "f3" });
});

test("squares are listed as the player sees them", () => {
  assert.equal(squares(false)[0].name, "a8");
  assert.equal(squares(true)[0].name, "h1");
  assert.equal(squares(false).find(({ name }) => name === "a1").dark, true);
  for (const flipped of [false, true]) {
    squares(flipped).forEach(({ name }, i) =>
      assert.deepEqual(positionOf(name, flipped), { column: i % 8, row: i >> 3 }));
  }
});

const FLAT = { ...DEFAULT_LOADOUT, view: "flat" };
function fakeRenderer(calls = []) {
  return { calls, setTheme: (theme) => calls.push(theme.environment.id), draw: (scene) => calls.push(scene), render() {}, dispose: () => calls.push("disposed") };
}

test("changing the look keeps what is on the board, and works with any renderer", () => {
  const renderer = fakeRenderer();
  const { calls } = renderer;
  const cinematics = { settings: () => ({ enabled: true }), play() {}, cancel() {} };
  const battlefield = new Battlefield({}, FLAT, { renderers: { flat: () => renderer }, cinematics });
  const scene = createScene({ fen: START, lastMove: "e2e4", animate: true });
  battlefield.draw(scene);
  battlefield.use({ ...FLAT, environment: "rome" });
  const [first, drawn, second, redrawn] = calls;
  assert.deepEqual([first, second], ["medieval", "rome"]);
  assert.equal(drawn, scene);
  assert.equal(redrawn.pieces, scene.pieces);
  assert.equal(redrawn.lastMove.animate, false); // the animation doesn't play again
  assert.equal(battlefield.scene, scene);
});

test("without 3D the board is drawn flat, with everything on it", async (t) => {
  t.mock.method(console, "warn", () => {});
  const flat = fakeRenderer();
  const renderers = { flat: () => flat, "3d": async () => { throw new Error("no WebGL"); } };
  const battlefield = new Battlefield({}, DEFAULT_LOADOUT, { renderers });
  battlefield.draw(createScene({ fen: START }));
  await new Promise((resolve) => setTimeout(resolve));
  assert.equal(battlefield.fallback, true);
  assert.equal(Object.keys(flat.calls.at(-1).pieces).length, 32);
});

test("switching away while 3D is loading leaves only the last choice", async () => {
  const [flat, solid] = [fakeRenderer(), fakeRenderer()];
  const battlefield = new Battlefield({}, DEFAULT_LOADOUT, { renderers: { flat: () => flat, "3d": async () => solid } });
  await battlefield.use(FLAT);
  await new Promise((resolve) => setTimeout(resolve));
  assert.equal(battlefield.renderer, flat);
  assert.deepEqual(solid.calls, ["disposed"]);
});
