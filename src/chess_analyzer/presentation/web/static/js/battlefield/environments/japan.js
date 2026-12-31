import { eachSquare, lines, noise, texture } from "./textures.js";

const tatami = texture(
  noise({ frequency: "0.6 0.02", color: "#8a7434", strength: 0.35, seed: 11 })
  + eachSquare((i) => lines(i % 2 ? "M0 20H100M0 40H100M0 60H100M0 80H100" : "M20 0V100M40 0V100M60 0V100M80 0V100", "#7d6a34", 1, 0.16)));
const cedar = texture(
  noise({ frequency: "0.008 0.16", color: "#3b1d12", strength: 0.5, octaves: 4, seed: 14 })
  + eachSquare((i) => lines(i % 2 ? "M0 33H100M0 67H100" : "M0 50H100", "#2a130b", 1.4, 0.3)));

const pine = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path fill="#3a2a2c" d="M-3 60L2 0h5l2 60z"/>
  <path fill="#35513f" d="M-34 6c0-12 18-16 34-10C14-14 40-8 40 6zM-24-12c2-12 14-14 24-9 10-8 26-4 27 9z"/></g>`;

export default {
  id: "japan",
  name: "Feudal Japan",
  description: "Tatami and cedar beneath Mount Fuji at dawn",
  board: {
    light: { color: "#eadcae", text: "#6e4a2f", texture: tatami },
    dark: { color: "#a9714d", text: "#fff2d8", texture: cedar },
    frame: { color: "#2b1d20", edge: "#120b0d", trim: "#c8363a" },
  },
  marks: { lastMove: "#ffe03a", arrow: "#128a5c" },
  surroundings: {
    sky: ["#f2a48e", "#fce6cf"],
    ground: ["#8fa77c", "#5c7657"],
    skyline: `<circle cx="560" cy="56" r="34" fill="#e0483f"/>
      <path fill="#7d86a8" d="M150 160C250 128 310 60 350 26h60c40 34 100 102 210 134z"/>
      <path fill="#fdf7f4" d="M350 26h60l34 34-16-4-14 14-14-16-18 16-16-16-16 12-12-12-18 8z"/>
      <path fill="#c3b9c4" opacity=".75" d="M0 160v-22c80-16 160 4 240-6s180 12 280 0 190 4 280-4v32z"/>
      <g fill="#c02f33"><path d="M92 62c40 8 100 8 140 0l4 11c-48 8-100 8-148 0zM102 86h120v8H102zM112 72h10v88h-10zM202 72h10v88h-10z"/></g>
      <g fill="#3a2c38"><path d="M624 160v-20h92v20zM636 128h68v14h-68zM646 98h48v16h-48zM654 68h32v16h-32z"/>
      <path d="M612 142c14-4 20-8 24-16h68c4 8 10 12 24 16zM624 114c12-4 18-8 22-14h48c4 6 10 10 22 14zM636 86c10-4 14-8 18-16h32c4 8 8 12 18 16zM668 68V44h4v24z"/></g>
      ${pine(40, 100, 1)}${pine(764, 96, 1.05)}`,
    foreground: `<g fill="none" stroke="#5a3b36" stroke-width="5"><path d="M0 14c30 2 50 14 84 12M800 10c-34 4-58 18-92 14"/></g>
      <g fill="#f6b9c4">${[[14, 12], [34, 20], [52, 14], [70, 28], [88, 22], [786, 10], [764, 20], [744, 14], [726, 28], [708, 20]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9"/>`).join("")}</g>`,
  },
  lighting: {
    sun: { azimuth: 30, elevation: 30, color: "#ffd9bd", intensity: 0.9 },
    ambient: { color: "#ffe3d8", intensity: 0.65 },
  },
  armies: ["japan", "china", "classic", "medieval"],
};
