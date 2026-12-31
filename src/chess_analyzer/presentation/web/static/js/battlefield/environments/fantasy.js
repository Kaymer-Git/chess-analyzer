import { eachSquare, lines, noise, texture } from "./textures.js";

const CRACKS = ["M0 22L28 34 36 60 62 70 70 100", "M100 30L70 38 58 20 40 0", "M12 100L30 72 22 46", "M100 74L76 66 60 82 48 100"];
const RUNES = ["M50 30V70M50 30l14 12-14 10", "M38 30l24 40M62 30L38 70", "M42 70V30l18 16-18 10", "M40 34l20 14-20 16M60 34V64"];

export default {
  id: "fantasy",
  name: "Dark Fantasy",
  description: "Rune-cut obsidian under a blood moon",
  board: {
    light: {
      color: "#b3a6c9", text: "#3b2757",
      texture: texture(noise({ frequency: "0.03", color: "#4b3a6b", strength: 0.24, seed: 41 }) + eachSquare((i) => lines(CRACKS[(i * 3 + (i >> 2)) % 4], "#2d1d45", 1.6, 0.35))),
    },
    dark: {
      color: "#5d4a7c", text: "#efe4ff",
      texture: texture(noise({ frequency: "0.025", color: "#160b28", strength: 0.32, seed: 43 }) + eachSquare((i) => lines(RUNES[(i * 3 + (i >> 2)) % 4], "#c98bff", 2.2, 0.3))),
    },
    frame: { color: "#1c1229", edge: "#08050d", trim: "#8a3fd1" },
  },
  marks: { lastMove: "#ffc928", arrow: "#25d36b" },
  surroundings: {
    sky: ["#150b26", "#6d2540"],
    ground: ["#2a1a33", "#0e0815"],
    skyline: `<circle cx="600" cy="54" r="38" fill="#d8573f"/><circle cx="588" cy="46" r="7" fill="#b8412f"/><circle cx="612" cy="66" r="10" fill="#b8412f"/>
      <path fill="#3a1c3d" d="M0 160V96l50-40 40 36 60-66 50 60 40-30 70 60 80-50 60 40 90-60 60 60 70-50 60 46 70-40v98z"/>
      <path fill="#190d24" d="M270 160v-50l10-34 10 34v16h22V70l14-46 14 46v24h18V52l22-52 22 52v42h18V70l14-46 14 46v56h22v-16l10-34 10 34v50z"/>
      <g fill="#ff9d3c"><path d="M376 66l4-9 4 9v12h-8zM323 84l3-7 3 7v9h-6zM431 84l3-7 3 7v9h-6zM368 160v-24l12-16 12 16v24z"/></g>
      <g fill="none" stroke="#120918" stroke-width="7"><path d="M70 160c6-40-6-54-2-90M68 110L40 78M70 94l26-30M64 70L52 46M730 160c-6-40 6-50 0-84M732 116l28-28M730 96l-26-22M730 78l10-28"/></g>`,
    foreground: `<path fill="#0b0611" d="M0 60V26l14 14L22 6l14 34 16-18 8 24 20-10 12 24zM800 60V20l-16 20-8-30-14 34-16-16-10 22-18-8-10 18z"/>`,
  },
  lighting: {
    sun: { azimuth: 35, elevation: 40, color: "#ff9a7a", intensity: 0.7 },
    ambient: { color: "#7a5cab", intensity: 0.5 },
  },
  armies: ["fantasy", "medieval", "classic", "egypt"],
};
