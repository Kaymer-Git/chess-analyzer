// The board and the land it stands on, made of scanned materials.
import * as THREE from "../../../../vendor/three.module.min.js";

/** Smooth random values that never repeat visibly. About -1 to 1. */
export function noise(x, y, octaves = 4) {
  let [sum, size] = [0, 1];
  for (let i = 0; i < octaves; i++) {
    sum += value(x, y) * size;
    [x, y] = [x * 1.62 + y * 1.18 + 17.3, y * 1.62 - x * 1.18 + 5.1]; // turned, to hide the grid
    size *= 0.5;
  }
  return sum / 1.6;
}
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function value(x, y) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - i, y - j].map((t) => t * t * (3 - 2 * t));
  const top = hash(i, j) * (1 - u) + hash(i + 1, j) * u;
  const bottom = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u;
  return (top * (1 - v) + bottom * v) * 2 - 1;
}
/** Repeatable random numbers. */
export function randomizer(seed) {
  let state = seed;
  return () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
}
const smoothstep = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);

// The board

/** A scanned material for things with texture coordinates. `polish` is the roughness of its smooth parts. */
export function scanMaterial({ map, detail }, { tint = "#fff", polish = 0.6, relief = 1 }) {
  const material = new THREE.MeshStandardMaterial({ map, normalMap: detail, color: tint, normalScale: new THREE.Vector2(relief, -relief), roughness: 1 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPolish = { value: polish };
    shader.vertexShader = `attribute float tone;\nvarying float vTone;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\nvTone = tone;");
    shader.fragmentShader = `uniform float uPolish;\nvarying float vTone;\n${shader.fragmentShader}`
      .replace("#include <map_fragment>", `#include <map_fragment>
        vec3 scan = texture2D(normalMap, vNormalMapUv).rgb;
        float wear = texture2D(map, vMapUv * 0.23 + 0.4).g;
        diffuseColor.rgb *= mix(0.62, 1.12, smoothstep(0.0, 0.7, scan.b)) * (1.0 + vTone);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(uPolish + (0.55 - scan.b) * 0.35 + (0.5 - wear) * 0.4, 0.2, 1.0);")
      .replace("#include <normal_fragment_maps>", `
        vec3 mapN = vec3(scan.xy * 2.0 - 1.0, 0.0);
        mapN.z = sqrt(max(0.05, 1.0 - dot(mapN.xy, mapN.xy)));
        mapN.xy *= normalScale;
        normal = normalize(tbn * mapN);`);
  };
  material.customProgramCacheKey = () => "scan";
  return material;
}

/** Collects boxes with worn edges into one mesh. */
class Masonry {
  parts = { position: [], normal: [], uv: [], tone: [] };
  index = [];

  /** `size` and `at` (the middle) are in squares. `patch` picks the part of the texture. */
  add(size, at, { bevel = 0.012, scale = 0.33, patch = [0, 0], turned = false, tone = 0, tilt = 0 } = {}) {
    const steps = [-1, -1, 1, 1];
    for (let axis = 0; axis < 3; axis++) {
      for (const sign of [-1, 1]) {
        const [a, b] = [(axis + 1) % 3, (axis + 2) % 3];
        const start = this.parts.position.length / 3;
        for (let i = 0; i < 4; i++) {
          for (let j = 0; j < 4; j++) {
            const p = [0, 0, 0];
            const n = [0, 0, 0];
            const inner = (step, k) => steps[step] * (size[k] / 2 - (step === 1 || step === 2 ? bevel : bevel * 0.12));
            p[a] = inner(i, a);
            p[b] = inner(j, b);
            const rim = i === 0 || i === 3 || j === 0 || j === 3;
            p[axis] = sign * (size[axis] / 2 - (rim ? bevel * 0.6 : 0));
            n[axis] = sign;
            if (i === 0 || i === 3) n[a] = steps[i] * 0.9;
            if (j === 0 || j === 3) n[b] = steps[j] * 0.9;
            const length = Math.hypot(...n);
            this.parts.position.push(p[0] + at[0], p[1] + at[1] + p[0] * tilt, p[2] + at[2]);
            this.parts.normal.push(...n.map((x) => x / length));
            const [u, v] = axis === 1 ? [p[0], p[2]] : axis === 0 ? [p[2], p[1]] : [p[0], p[1]];
            this.parts.uv.push(...(turned ? [v, u] : [u, v]).map((x, k) => x * scale + patch[k]));
            this.parts.tone.push(tone);
          }
        }
        for (let i = 0; i < 3; i++) {
          for (let j = 0; j < 3; j++) {
            const [p, q, r, s] = [start + i * 4 + j, start + (i + 1) * 4 + j, start + (i + 1) * 4 + j + 1, start + i * 4 + j + 1];
            this.index.push(...(sign > 0 ? [p, q, r, p, r, s] : [p, r, q, p, s, r]));
          }
        }
      }
    }
    return this;
  }

  mesh(material) {
    const geometry = new THREE.BufferGeometry();
    for (const [name, values] of Object.entries(this.parts)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, name === "tone" ? 1 : name === "uv" ? 2 : 3));
    geometry.setIndex(this.index);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

export const RIM = 0.62; // width of the frame
export const BOARD_HEIGHT = 0.42;

export function buildBoard({ light, dark, frame, inlay, polish }, scans) {
  const group = new THREE.Group();
  const random = randomizer(7);
  const tiles = [new Masonry(), new Masonry()];
  for (let i = 0; i < 64; i++) {
    const [x, z] = [(i % 8) - 3.5, (i >> 3) - 3.5];
    tiles[((i % 8) + (i >> 3)) % 2].add([0.988, 0.2, 0.988], [x, -0.1 - random() * 0.005, z], {
      patch: [random(), random()], turned: random() < 0.5, tone: (random() - 0.5) * 0.14, tilt: (random() - 0.5) * 0.003, bevel: 0.014,
    });
  }
  group.add(tiles[0].mesh(scanMaterial(scans[light.map], { tint: light.tint, polish })), tiles[1].mesh(scanMaterial(scans[dark.map], { tint: dark.tint, polish })));

  const rim = new Masonry();
  const outer = 8 + 2 * RIM;
  for (const side of [-1, 1]) {
    const at = side * (4 + RIM / 2);
    rim.add([outer, BOARD_HEIGHT, RIM - 0.05], [0, -BOARD_HEIGHT / 2 + 0.035, at], { bevel: 0.04, patch: [0.1, side * 0.3] });
    rim.add([RIM - 0.05, BOARD_HEIGHT, 8 + 0.05], [at, -BOARD_HEIGHT / 2 + 0.03, 0], { bevel: 0.04, patch: [side * 0.4, 0.2], turned: true });
    rim.add([outer + 0.22, 0.13, RIM * 0.6], [0, -BOARD_HEIGHT + 0.06, side * (4 + RIM - 0.08)], { bevel: 0.035, patch: [0.6, side * 0.1] });
    rim.add([RIM * 0.6, 0.13, outer], [side * (4 + RIM - 0.08), -BOARD_HEIGHT + 0.06, 0], { bevel: 0.035, patch: [side * 0.2, 0.8], turned: true });
  }
  rim.add([8.02, 0.1, 8.02], [0, -0.16, 0], { tone: -0.75 });
  group.add(rim.mesh(scanMaterial(scans[frame.map], { tint: frame.tint, polish: polish + 0.06 })));

  // A thin strip of metal between the squares and the frame.
  const strip = new Masonry();
  for (const side of [-1, 1]) {
    strip.add([8.09, 0.05, 0.036], [0, -0.012, side * 4.026], { bevel: 0.006 });
    strip.add([0.036, 0.05, 8.09], [side * 4.026, -0.012, 0], { bevel: 0.006 });
  }
  group.add(strip.mesh(new THREE.MeshStandardMaterial({ color: inlay, metalness: 0.9, roughness: 0.42 })), coordinates(frame.tint));
  return group;
}

/** Letters and numbers set into the frame, on all four sides. */
function coordinates(color) {
  const size = 2048;
  const wide = 8 + 2 * RIM;
  const context = Object.assign(document.createElement("canvas"), { width: size, height: size }).getContext("2d");
  const unit = size / wide;
  context.fillStyle = new THREE.Color(color).getHSL({}, THREE.SRGBColorSpace).l > 0.4 ? "#1c1108" : "#d9c49a"; // whichever stands out
  context.font = `600 ${unit * 0.27}px Georgia, "Times New Roman", serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  for (const turn of [0, Math.PI]) {
    context.setTransform(1, 0, 0, 1, size / 2, size / 2);
    context.rotate(turn);
    for (let i = 0; i < 8; i++) {
      const edge = (4 + RIM / 2 + 0.02) * unit;
      context.fillText("abcdefgh"[turn ? 7 - i : i], (i - 3.5) * unit, edge);
      context.fillText(String(turn ? i + 1 : 8 - i), -edge, (i - 3.5) * unit);
    }
  }
  const map = new THREE.CanvasTexture(context.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide), new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }));
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = 0.037;
  plane.receiveShadow = true;
  return plane;
}

// The land

const REACH = 34;
const LEVEL = -BOARD_HEIGHT + 0.05; // how high the ground is where it meets the board

/** The height of the ground. It is flat around the board and rises into hills further off. */
export function landOf({ relief, hills, dunes }) {
  return (x, z) => {
    const away = Math.max(Math.abs(x), Math.abs(z)) - 4.7;
    const near = smoothstep(away, 0, 1.6);
    const far = smoothstep(away, 2.5, 16) * (z > 0 ? 0.55 : 1);
    const bumps = noise(x * 0.55, z * 0.55, 4) * relief * (0.3 + 0.7 * near) + noise(x * 3.1, z * 3.1, 2) * relief * 0.12;
    const swell = dunes ? 1 - Math.abs(noise(x * 0.13 + 3, z * 0.2, 2)) : 0.5 + 0.5 * noise(x * 0.12 + 9, z * 0.12, 3);
    return LEVEL + bumps + far * hills * swell - (relief ? 0.02 : 0);
  };
}

const LAYERS = ["Base", "Patch", "Bare"];
const LAND_SAMPLING = /* glsl */ `
struct Scan { vec3 color; vec2 bump; float height; };
// Two looks at the texture, turned and scaled against each other and mixed in patches: no repeats to see.
Scan scanOf(sampler2D map, sampler2D detail, vec2 at, float scale, float patches) {
  vec2 a = at * scale, b = mat2(0.8, -0.6, 0.6, 0.8) * at * scale * 0.73 + 0.37;
  vec3 da = texture2D(detail, a).rgb, db = texture2D(detail, b).rgb;
  float k = smoothstep(0.35, 0.65, patches + (db.b - da.b) * 0.35);
  vec2 bb = (db.xy * 2.0 - 1.0) * mat2(0.8, 0.6, -0.6, 0.8);
  return Scan(mix(texture2D(map, a).rgb, texture2D(map, b).rgb, k), mix(da.xy * 2.0 - 1.0, bb, k), mix(da.b, db.b, k));
}
`;

function landMaterial(ground, scans) {
  const material = new THREE.MeshStandardMaterial({ roughness: 1 });
  const uniforms = { uPolish: { value: ground.polish ?? 0.94 }, uSmooth: { value: ground.relief ? 0 : 1 } };
  LAYERS.forEach((layer) => {
    const { map, tint, scale } = ground[layer.toLowerCase()];
    uniforms[`uMap${layer}`] = { value: scans[map].map };
    uniforms[`uDetail${layer}`] = { value: scans[map].detail };
    uniforms[`uTint${layer}`] = { value: new THREE.Color(tint) };
    uniforms[`uScale${layer}`] = { value: scale };
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `attribute vec4 cover;\nvarying vec4 vCover;\nvarying vec2 vLand;\nvarying vec3 vAcross, vUpward;\n${shader.vertexShader}`
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCover = cover;\nvLand = position.xz;\nvAcross = normalMatrix * vec3(1.0, 0.0, 0.0);\nvUpward = normalMatrix * vec3(0.0, 0.0, -1.0);");
    shader.fragmentShader = `
      varying vec4 vCover;\nvarying vec2 vLand;\nvarying vec3 vAcross, vUpward;\nuniform float uPolish, uSmooth;
      ${LAYERS.map((l) => `uniform sampler2D uMap${l}, uDetail${l};\nuniform vec3 uTint${l};\nuniform float uScale${l};`).join("\n")}
      ${LAND_SAMPLING}\n${shader.fragmentShader}`
      .replace("#include <map_fragment>", `
        ${LAYERS.map((l) => `Scan s${l} = scanOf(uMap${l}, uDetail${l}, vLand, uScale${l}, vCover.w);`).join("\n")}
        // Where materials meet, the higher parts of each win: grass grows between stones.
        vec3 share = vec3(1.0 - max(vCover.x, vCover.y), vCover.x, vCover.y) + vec3(sBase.height, sPatch.height, sBare.height) * 0.55;
        float highest = max(share.x, max(share.y, share.z)) - 0.22;
        share = max(share - highest, 0.0);
        share /= share.x + share.y + share.z;
        vec3 land = sBase.color * uTintBase * share.x + sPatch.color * uTintPatch * share.y + sBare.color * uTintBare * share.z;
        vec2 landBump = sBase.bump * share.x + sPatch.bump * share.y + sBare.bump * share.z;
        float landHeight = dot(vec3(sBase.height, sPatch.height, sBare.height), share);
        diffuseColor.rgb = land * mix(mix(0.5, 1.15, smoothstep(0.05, 0.8, landHeight)), 1.0, uSmooth) * (0.78 + 0.44 * vCover.z);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(uPolish + (0.5 - landHeight) * 0.2, 0.3, 1.0);")
      .replace("#include <normal_fragment_maps>", "normal = normalize(normal + (normalize(vAcross) * landBump.x + normalize(vUpward) * landBump.y) * mix(1.25, 0.5, uSmooth));");
  };
  material.customProgramCacheKey = () => "land";
  return material;
}

/** Bare soil shows on slopes, on worn paths and where the board was set down. */
export function buildLand(ground, scans) {
  const height = landOf(ground);
  const steps = 210;
  // Finer near the board than in the distance.
  const line = Array.from({ length: steps + 1 }, (_, i) => { const t = (i / steps) * 2 - 1; return Math.sign(t) * Math.abs(t) ** 1.55 * REACH; });
  const [positions, cover, index] = [[], [], []];
  for (const z of line) {
    for (const x of line) {
      const y = height(x, z);
      const slope = Math.abs(height(x + 0.3, z) - y) + Math.abs(height(x, z + 0.3) - y);
      const away = Math.max(Math.abs(x), Math.abs(z)) - 4.7;
      const patches = noise(x * 0.32 + 4, z * 0.32 - 7, 4);
      const worn = 1 - smoothstep(away, 0.05, 1.5 + patches * 0.9);
      positions.push(x, y, z);
      cover.push(
        smoothstep(patches, -0.12, 0.5),
        Math.min(1, Math.max(worn * 0.85, smoothstep(slope, 0.16, 0.34), smoothstep(noise(x * 0.5 - 11, z * 0.5 + 2, 4), 0.42, 0.7))),
        THREE.MathUtils.clamp(0.5 + noise(x * 0.17, z * 0.17, 3) * 0.6 + noise(x * 1.7, z * 1.7, 2) * 0.16, 0, 1) * (0.7 + 0.3 * smoothstep(away, -0.1, 0.5)),
        THREE.MathUtils.clamp(0.5 + noise(x * 0.9 + 31, z * 0.9, 3) * 0.8, 0, 1),
      );
    }
  }
  const row = steps + 1;
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < steps; j++) {
      const p = i * row + j;
      if (Math.max(Math.abs(line[i]), Math.abs(line[j]), Math.abs(line[i + 1]), Math.abs(line[j + 1])) < 4.2) continue; // under the board
      index.push(p, p + row, p + 1, p + 1, p + row, p + row + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("cover", new THREE.Float32BufferAttribute(cover, 4));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const land = new THREE.Mesh(geometry, landMaterial(ground, scans));
  land.receiveShadow = true;
  return land;
}

// Small things strewn over it

const SOIL_COLOR = { grass: [8, 16], pebble: [10, 13], petal: [0, 2] };

/** Geometry whose vertices carry [material, colour, sky, wear], as the models' do. */
function shape(positions, normals, surface, index) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("surface", new THREE.BufferAttribute(new Uint8Array(surface), 4, true));
  geometry.setIndex(index);
  return geometry;
}

/** A tuft of single, curved blades. */
function tuft(seed, blades = 15) {
  const random = randomizer(seed);
  const [positions, normals, surface, index] = [[], [], [], []];
  for (let b = 0; b < blades; b++) {
    const [turn, tall, lean] = [random() * 6.28, 0.45 + random() * 0.6, 0.15 + random() * 0.6];
    const [dx, dz, wide, from] = [Math.sin(turn), Math.cos(turn), 0.022 + random() * 0.022, random() * 0.22];
    const first = positions.length / 3;
    for (let i = 0; i < 4; i++) {
      const t = i / 3;
      const [out, up] = [from + lean * tall * t * t, tall * t * (1 - 0.18 * t * lean)];
      const w = wide * (1 - t ** 1.6);
      for (const s of i < 3 ? [-1, 1] : [0]) {
        positions.push(dx * out + dz * s * w, up - 0.03, dz * out - dx * s * w);
        // Lit like the ground it grows from, so that a meadow doesn't sparkle.
        normals.push(dx * 0.35, 0.9, dz * 0.35);
        surface.push(...SOIL_COLOR.grass, 70 + 185 * t, 132 + 30 * t);
      }
    }
    index.push(0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6);
    for (let k = index.length - 15; k < index.length; k++) index[k] += first;
  }
  return shape(positions, normals, surface, index);
}

function pebble(seed) {
  const geometry = new THREE.IcosahedronGeometry(1, 3);
  const at = geometry.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const r = 1 + 0.32 * noise(x * 1.1 + seed * 9.1 + z, y * 1.1 + z * 0.7, 2);
    at.setXYZ(i, x * r, y * r * 0.62, z * r * 0.82);
  }
  // The points on an icosahedron aren't shared, so normals come from the round shape.
  const normals = [];
  for (let i = 0; i < at.count; i++) normals.push(...new THREE.Vector3(at.getX(i), at.getY(i) * 2.2, at.getZ(i) * 1.4).normalize().toArray());
  const surface = Array.from({ length: at.count }, (_, i) => [...SOIL_COLOR.pebble, at.getY(i) < 0 ? 90 : 235, 135]).flat();
  return shape(at.array, normals, surface, Array.from({ length: at.count }, (_, i) => i));
}

const petal = () => shape([-0.5, 0, 0, 0, 0.12, 0.4, 0.5, 0, 0, 0, 0.1, -0.5], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], Array(4).fill([...SOIL_COLOR.petal, 240, 128]).flat(), [0, 1, 2, 0, 2, 3]);

/** Grass, pebbles and petals, in drifts rather than evenly. */
export function strew({ grass = 0, tall = 0.15, pebbles = 0, petals = 0 }, height, material) {
  const group = new THREE.Group();
  const place = (geometry, count, { size, wanted, turn = 1, shadow = false }, seed) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    const random = randomizer(seed);
    const [matrix, spin, at, scale] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
    let placed = 0;
    for (let tries = 0; placed < count && tries < count * 12; tries++) {
      const radius = 4.75 + 13.5 * random() ** 1.7;
      const [x, z] = around(radius, random());
      if (random() > wanted(x, z, radius - 4.75)) continue;
      const s = size(random, x, z);
      spin.setFromEuler(new THREE.Euler((random() - 0.5) * 0.4 * turn, random() * 6.28, (random() - 0.5) * 0.4 * turn));
      mesh.setMatrixAt(placed++, matrix.compose(at.set(x, height(x, z), z), spin, scale.set(s, s * (0.75 + random() * 0.5), s)));
    }
    mesh.count = placed;
    mesh.receiveShadow = true;
    mesh.castShadow = shadow;
    mesh.frustumCulled = false;
    group.add(mesh);
  };
  const drift = (x, z) => smoothstep(noise(x * 0.7 + 3, z * 0.7 + 8, 3), -0.35, 0.45);
  for (const seed of grass ? [11, 23, 37] : []) {
    place(tuft(seed), Math.ceil(grass / 3), { size: (random, x, z) => tall * (0.55 + random() * 0.9) * (0.6 + 0.7 * drift(x, z)), wanted: (x, z, away) => 0.06 + drift(x, z) * (0.4 + 0.6 * smoothstep(away, 0.1, 1.2)), shadow: true }, seed);
  }
  for (const seed of pebbles ? [5, 9] : []) {
    place(pebble(seed), Math.ceil(pebbles / 2), { size: (random) => 0.018 + 0.075 * random() ** 3, wanted: (x, z, away) => 0.25 + 0.75 * (1 - drift(x, z)) * (1 - smoothstep(away, 4, 12)), shadow: true }, seed);
  }
  if (petals) place(petal(), petals, { size: (random) => 0.035 + 0.02 * random(), wanted: (x, z) => 0.3 + 0.7 * drift(x + 20, z) }, 3);
  return group;
}

/** A point on a square ring around the board. */
function around(radius, t) {
  const side = Math.floor(t * 4);
  const along = ((t * 4) % 1) * 2 - 1;
  return [[along * radius, radius], [along * radius, -radius], [radius, along * radius], [-radius, along * radius]][side];
}
