// The 3D models and textures are made by tools/miniatures. This checks that they fit the app.
// Run by tests/test_battlefield.py, or directly with `node --test "tests/js/*.test.mjs"`.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const STATIC = new URL("../../src/chess_analyzer/presentation/web/static/", import.meta.url);
const BATTLEFIELD = "../../src/chess_analyzer/presentation/web/static/js/battlefield";
const { ARMIES } = await import(`${BATTLEFIELD}/armies/index.js`);
const { ENVIRONMENTS } = await import(`${BATTLEFIELD}/environments/index.js`);
const { DIORAMAS } = await import(`${BATTLEFIELD}/environments/dioramas.js`);
const { COLORS, PAINTS } = await import(`${BATTLEFIELD}/armies/miniatures.js`);

/** Joints that Miniature.pose moves. */
const JOINTS = [
  "base", "mount", "root", "spine", "head", "cloth", "armR", "foreR", "handR", "gripR", "armL", "foreL", "handL", "gripL", "neck", "tail",
  ..."LR".split("").flatMap((side) => ["thigh", "shin", "foot", "legF", "kneeF", "hoofF", "legH", "kneeH", "hoofH"].map((joint) => joint + side)),
];
const MOST_TRIANGLES = { near: 45000, far: 14000 };

function describe(path) {
  const file = readFileSync(new URL(path, STATIC));
  assert.equal(file.toString("latin1", 0, 4), "glTF");
  return { bytes: file.length, json: JSON.parse(file.toString("utf8", 20, 20 + file.readUInt32LE(12))) };
}
const triangles = (json, node) => json.meshes[node.mesh].primitives.reduce((sum, { indices }) => sum + json.accessors[indices].count / 3, 0);

for (const { id } of ARMIES) {
  test(`${id} has a model of every piece, near and far, that the app can move`, () => {
    const { bytes, json } = describe(`assets/armies/${id}.glb`);
    assert.ok(bytes < 5e6, `${bytes} bytes`);
    const names = new Map(json.nodes.map((node) => [node.name, node]));
    for (const type of "PNBRQK") {
      for (const joint of JOINTS) assert.ok(names.has(`${type}_${joint}`), `${type}_${joint}`);
      const [near, far] = [names.get(type), names.get(`${type}_far`)];
      assert.ok(triangles(json, near) <= MOST_TRIANGLES.near && triangles(json, far) <= MOST_TRIANGLES.far);
      assert.ok(near.extras.height > 0.4 && near.extras.height < 1.7);
      for (const node of [near, far]) {
        const { attributes } = json.meshes[node.mesh].primitives[0];
        assert.ok("COLOR_0" in attributes && "WEIGHTS_0" in attributes);
      }
    }
  });

  test(`${id} has paint for both sides, and they can be told apart`, () => {
    const lightness = (color) => [1, 3, 5].reduce((sum, i) => sum + parseInt(color.slice(i, i + 2), 16), 0) / 765;
    for (const side of ["white", "black"]) for (const color of COLORS) if (id !== "classic") assert.match(PAINTS[id][side][color] ?? "", /^#[0-9a-f]{6}$/, `${side} ${color}`);
    assert.ok(lightness(PAINTS[id].white.main) - lightness(PAINTS[id].black.main) > 0.3);
  });
}

for (const { id } of ENVIRONMENTS) {
  test(`everything in the ${id} diorama exists`, () => {
    const { board, ground, light, scenery } = DIORAMAS[id];
    for (const { map } of [board.light, board.dark, board.frame, ground.base, ground.patch, ground.bare]) {
      for (const kind of ["color", "detail"]) assert.ok(existsSync(new URL(`assets/ground/${map}-${kind}.webp`, STATIC)), map);
    }
    assert.ok(existsSync(new URL(`assets/sky/${light.sky}.hdr`, STATIC)));
    if (!Object.keys(scenery).length) return;
    const names = new Set(describe(`assets/scenery/${id}.glb`).json.nodes.map(({ name }) => name));
    for (const [model, places] of Object.entries(scenery)) {
      assert.ok(names.has(model), model);
      // The board and its frame reach 4.7 squares from the middle.
      for (const [x, z] of places) assert.ok(Math.max(Math.abs(x), Math.abs(z)) > 5.2, `${model} stands on the board`);
    }
  });
}
