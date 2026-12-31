// Small pictures for effects and signs in the 3D scene, painted on canvases.
import * as THREE from "../../../../vendor/three.module.min.js";

function canvas(width, height) {
  return Object.assign(document.createElement("canvas"), { width, height }).getContext("2d");
}

function toTexture(context) {
  const texture = new THREE.CanvasTexture(context.canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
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
