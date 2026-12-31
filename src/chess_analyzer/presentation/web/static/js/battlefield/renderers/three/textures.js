// Pictures for the 3D scene, painted on canvases. The board and the horizon come from the
// same configuration as the flat version.
import * as THREE from "../../../../vendor/three.module.min.js";
import { squares } from "../../scene.js";

const SQUARE = 192; // pixels
const RIM = 96;
const BOARD_PIXELS = 8 * SQUARE + 2 * RIM;
export const RIM_WIDTH = RIM / SQUARE; // in squares

function canvas(width, height) {
  return Object.assign(document.createElement("canvas"), { width, height }).getContext("2d");
}

function toTexture(context) {
  const texture = new THREE.CanvasTexture(context.canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

async function loadSvg(markup) {
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(markup)}`;
  await image.decode();
  return image;
}

/** The board with its rim. Plain colours show at once and `onReady` is called with the details. */
export function boardTexture({ light, dark, frame = CLASSIC_FRAME }, onReady) {
  const context = canvas(BOARD_PIXELS, BOARD_PIXELS);
  const texture = toTexture(context);
  const paint = (images) => {
    context.fillStyle = frame.color;
    context.fillRect(0, 0, BOARD_PIXELS, BOARD_PIXELS);
    context.strokeStyle = frame.trim;
    context.lineWidth = 8;
    context.strokeRect(RIM - 6, RIM - 6, 8 * SQUARE + 12, 8 * SQUARE + 12);
    squares(false).forEach((square, i) => {
      const [column, row] = [i % 8, i >> 3];
      const [x, y] = [RIM + column * SQUARE, RIM + row * SQUARE];
      context.fillStyle = (square.dark ? dark : light).color;
      context.fillRect(x, y, SQUARE, SQUARE);
      const image = square.dark ? images?.dark : images?.light;
      const part = image && image.width / 4; // a texture covers four by four squares
      if (image) context.drawImage(image, (column % 4) * part, (row % 4) * part, part, part, x, y, SQUARE, SQUARE);
    });
    paintCoordinates(context, readableOn(frame.color));
    texture.needsUpdate = true;
  };
  paint(null);
  if (light.texture) {
    Promise.all([loadSvg(light.texture), loadSvg(dark.texture)])
      .then((images) => { paint({ light: images[0], dark: images[1] }); onReady(); })
      .catch(() => {}); // the plain colours stay
  }
  return texture;
}

/** Light or dark letters, whichever stands out more. */
const readableOn = (color) => (new THREE.Color(color).getHSL({}).l > 0.4 ? "#2c1d10" : "#f3e6c8");

export const CLASSIC_FRAME = { color: "#6b4a2f", edge: "#3f2a1a", trim: "#c9a66b" };

/** On all four sides, readable for whoever sits there. */
function paintCoordinates(context, color) {
  context.fillStyle = color;
  context.font = `600 ${RIM * 0.5}px system-ui, sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  for (const turn of [0, Math.PI]) {
    context.save();
    context.translate(BOARD_PIXELS / 2, BOARD_PIXELS / 2);
    context.rotate(turn);
    for (let i = 0; i < 8; i++) {
      const along = (i - 3.5) * SQUARE;
      const edge = 4 * SQUARE + RIM / 2 + 3;
      context.fillText("abcdefgh"[turn ? 7 - i : i], along, edge);
      context.fillText(String(turn ? i + 1 : 8 - i), -edge, along);
    }
    context.restore();
  }
}

/** Sky and skyline, to be wrapped around the scene. */
export function horizonTexture({ sky, skyline }, onReady) {
  const [width, height] = [2048, 512];
  const context = canvas(width, height);
  const gradient = context.createLinearGradient(0, 0, 0, height);
  sky.forEach((color, i) => gradient.addColorStop(i / (sky.length - 1), color));
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
  const texture = toTexture(context);
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.set(3, 1);
  loadSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="410" viewBox="0 0 800 160">${skyline}</svg>`)
    .then((image) => { context.drawImage(image, 0, height - 410); texture.needsUpdate = true; onReady(); })
    .catch(() => {});
  return texture;
}

/** A soft round spot, for glows and particles. */
export const spotTexture = once(() => {
  const context = canvas(64, 64);
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgb(255 255 255 / 1)");
  gradient.addColorStop(0.35, "rgb(255 255 255 / .55)");
  gradient.addColorStop(1, "rgb(255 255 255 / 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return toTexture(context);
});

/** A circle that is bright at its edge and fades towards the middle. */
export const waveTexture = once(() => {
  const context = canvas(512, 512);
  const gradient = context.createRadialGradient(256, 256, 0, 256, 256, 256);
  for (const [at, alpha] of [[0.55, 0], [0.8, 0.18], [0.9, 0.45], [0.95, 1], [0.97, 0.8], [1, 0]]) gradient.addColorStop(at, `rgb(255 255 255 / ${alpha})`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 512, 512);
  return toTexture(context);
});

/** Light that fades towards the top. */
export const beamTexture = once(() => {
  const context = canvas(4, 128);
  const gradient = context.createLinearGradient(0, 0, 0, 128);
  gradient.addColorStop(0, "rgb(255 255 255 / 0)");
  gradient.addColorStop(1, "rgb(255 255 255 / .9)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 4, 128);
  return toTexture(context);
});

/** The verdict's symbol on a disc, as in the move list. */
export function badgeTexture(symbol, color, ink) {
  const context = canvas(128, 128);
  context.fillStyle = "rgb(0 0 0 / .35)";
  disc(context, 64, 67, 60);
  context.fillStyle = "#fff";
  disc(context, 64, 62, 60);
  context.fillStyle = color;
  disc(context, 64, 62, 54);
  context.fillStyle = ink;
  context.font = "800 72px system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(symbol, 64, 68);
  return toTexture(context);
}

/** Large glowing letters. */
export function signTexture(symbol, color) {
  const context = canvas(256, 256);
  context.font = "900 200px system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.shadowColor = color;
  context.shadowBlur = 40;
  context.fillStyle = color;
  for (let i = 0; i < 3; i++) context.fillText(symbol, 128, 138);
  context.shadowBlur = 0;
  context.lineWidth = 6;
  context.strokeStyle = "rgb(0 0 0 / .55)";
  context.strokeText(symbol, 128, 138);
  const shine = context.createLinearGradient(0, 50, 0, 210);
  shine.addColorStop(0, "#fff");
  shine.addColorStop(0.55, color);
  context.fillStyle = shine;
  context.fillText(symbol, 128, 138);
  return toTexture(context);
}

function disc(context, x, y, radius) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
}

function once(make) {
  let made;
  return () => (made ??= make());
}
