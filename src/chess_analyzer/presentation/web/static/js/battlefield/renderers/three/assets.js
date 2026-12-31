// Loads models, textures and skies, each once. All of them are in the assets folder and are
// made by tools/miniatures.
import * as THREE from "../../../../vendor/three.module.min.js";

const FOLDER = new URL("../../../../assets/", import.meta.url).href;
const cache = new Map();

/** Failed downloads are forgotten, so that they are tried again. */
function once(name, load) {
  if (!cache.has(name)) {
    const loading = load();
    cache.set(name, loading);
    loading.catch(() => cache.delete(name));
  }
  return cache.get(name);
}

const models = (path) => once(path, async () => {
  const loader = new THREE.GLTFLoader().setMeshoptDecoder(THREE.MeshoptDecoder);
  return (await loader.loadAsync(FOLDER + path)).scene;
});
export const loadArmy = (id) => models(`armies/${id}.glb`);
export const loadScenery = (id) => models(`scenery/${id}.glb`);

async function pixels(path) {
  const response = await fetch(FOLDER + path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  // Data, not a picture to be shown: the browser must leave the values alone.
  return createImageBitmap(await response.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
}

/** One of the scans in assets/ground: { map, detail }, see textures.py for the channels. */
export const loadGround = (name) => once(`ground/${name}`, async () => {
  const [map, detail] = await Promise.all(["color", "detail"].map(async (kind) => {
    const texture = new THREE.Texture(await pixels(`ground/${name}-${kind}.webp`));
    texture.flipY = false;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
  }));
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, detail };
});

const [TILE, COLUMNS, LAYERS] = [512, 4, 12];

/** The materials of the miniatures as layers of one texture, so that one material draws them all. */
export const loadSurfaces = () => once("surfaces", async () => {
  const [color, detail] = await Promise.all(["color", "detail"].map(async (kind) => {
    const image = await pixels(`surfaces-${kind}.webp`);
    const context = new OffscreenCanvas(image.width, image.height).getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    const data = new Uint8Array(TILE * TILE * 4 * LAYERS);
    for (let i = 0; i < LAYERS; i++) {
      data.set(context.getImageData((i % COLUMNS) * TILE, Math.floor(i / COLUMNS) * TILE, TILE, TILE).data, i * TILE * TILE * 4);
    }
    const texture = new THREE.DataArrayTexture(data, TILE, TILE, LAYERS);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
  }));
  return { color, detail };
});

/** Light from all around. `turn` is the direction of its brightest spot. */
export const loadSky = (name) => once(`sky/${name}`, async () => {
  const texture = await new THREE.HDRLoader().setDataType(THREE.FloatType).loadAsync(`${FOLDER}sky/${name}.hdr`);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  const { data, width, height } = texture.image;
  let brightest = 0;
  for (let i = 0; i < width * height * 4; i += 4) if (data[i + 1] > data[brightest + 1]) brightest = i;
  return { texture, turn: (((brightest / 4) % width) / width - 0.5) * Math.PI * 2 };
});
