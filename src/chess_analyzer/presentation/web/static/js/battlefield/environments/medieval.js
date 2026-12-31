import { eachSquare, lines, noise, texture } from "./textures.js";

const FLAGSTONES = ["M0 48H58V100M58 30H100M58 0V48", "M42 0V60H100M0 60H42V100", "M0 36H100M66 36V100", "M34 0V100M34 62H100"];
const stone = (seed, color, strength) => texture(
  noise({ frequency: "0.035", color, strength: strength * 0.8, seed })
  + noise({ frequency: "0.7", color, strength, seed: seed + 1 })
  + eachSquare((i) => lines(FLAGSTONES[(i * 5 + seed) % 4], "#26241f", 1.6, 0.22)
    + lines(FLAGSTONES[(i * 5 + seed) % 4], "#fff", 1, 0.18).replace("<path", '<path transform="translate(1.5 1.5)"')));

export default {
  id: "medieval",
  name: "Medieval Europe",
  description: "Castle flagstones under a grey morning sky",
  board: {
    light: { color: "#d8d2c2", text: "#4b4a44", texture: stone(1, "#6b6455", 0.18) },
    dark: { color: "#83857f", text: "#f6f3ea", texture: stone(3, "#2e302f", 0.24) },
    frame: { color: "#5a4632", edge: "#33261a", trim: "#a58a5c" },
  },
  marks: { lastMove: "#f2c230", arrow: "#17a53a" },
  surroundings: {
    sky: ["#8ea6b8", "#d9d6c6"],
    ground: ["#6d7c4c", "#46542f"],
    skyline: `<path fill="#9aa9a6" d="M0 160V92l70-30 60 26 90-48 80 44 100-36 90 40 110-46 80 38 60-22 60 24v78z"/>
      <g fill="#5c6468"><path d="M250 160V74h12v-10h10v10h12v-10h10v10h12v26h70V60h10V48h10v12h12V48h12v12h12V48h10v12h10v40h70V74h12v-10h10v10h12v-10h10v10h12v86z"/>
      <path d="M255 64l22-34 23 34zM500 64l22-34 23 34zM366 48l34-42 34 42z"/></g>
      <path fill="#b3262e" d="M277 30V14l20 6-20 6zM400 6v-6l24 5-24 6zM522 30V14l20 6-20 6z"/>
      <path fill="#2f353a" d="M386 160v-34c0-18 28-18 28 0v34zM272 90h8v16h-8zM518 90h8v16h-8zM396 72h8v18h-8z"/>
      <path fill="#4a5a38" d="M0 160v-24l30-30 26 28 22-38 28 42 24-22 40 44zM640 160l34-46 22 24 30-44 26 40 20-20 28 46z"/>`,
    foreground: `<path fill="#3a4727" d="M0 60V34l12 8 6-16 8 18 10-12 6 16 12-14 8 16 14-8 8 18zM800 60V30l-14 12-6-18-10 20-10-14-6 16-12-14-10 18-12-8-8 18z"/>`,
  },
  lighting: {
    sun: { azimuth: 315, elevation: 45, color: "#fff4dc", intensity: 0.8 },
    ambient: { color: "#c9d3dc", intensity: 0.6 },
  },
  armies: ["medieval", "fantasy", "classic", "rome"],
};
