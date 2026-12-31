import { eachSquare, lines, noise, texture } from "./textures.js";

// Carved like hieroglyphs: water, ankh, eye, reed.
const GLYPHS = [
  "M24 42l9-8 9 8 9-8 9 8 9-8 9 8M24 60l9-8 9 8 9-8 9 8 9-8 9 8",
  "M50 78V48M34 54H66M50 48C34 34 40 20 50 20S66 34 50 48",
  "M22 48C36 32 64 32 80 48 64 60 36 60 22 48M50 40a8 8 0 1 0 .100 0M44 58l-6 18M56 58c4 12 12 14 18 10",
  "M42 78V26c14 4 18 14 16 28l-16 4",
];
const sandstone = (seed, color, strength, carved) => texture(
  noise({ frequency: "0.9", color, strength, seed })
  + noise({ frequency: "0.01 0.06", color, strength: strength * 0.8, seed: seed + 1 })
  + eachSquare((i) => lines(GLYPHS[(i * 3 + (i >> 2) + seed) % 4], color, 2.4, carved)));

export default {
  id: "egypt",
  name: "Ancient Egypt",
  description: "Carved sandstone at the foot of the pyramids",
  board: {
    light: { color: "#f3e2b6", text: "#7a4f1d", texture: sandstone(31, "#a87b36", 0.35, 0.2) },
    dark: { color: "#c18a4c", text: "#fff3d2", texture: sandstone(34, "#6b3d14", 0.4, 0.26) },
    frame: { color: "#9c6f38", edge: "#5e3f1b", trim: "#1f7f9c" },
  },
  marks: { lastMove: "#fff04a", arrow: "#0b8a5a" },
  surroundings: {
    sky: ["#e98d4b", "#fbe0a0"],
    ground: ["#dfb266", "#b07f3c"],
    skyline: `<circle cx="250" cy="70" r="30" fill="#fff1c4"/>
      <path fill="#d99d58" d="M0 160v-18c120-26 220 6 340-10s260-10 460 4v24z"/>
      <path fill="#d3a258" d="M330 160l110-132 110 132z"/><path fill="#a87436" d="M440 28l110 132h-74z"/>
      <path fill="#cc9850" d="M520 160l74-88 74 88z"/><path fill="#9f6c31" d="M594 72l74 88h-50z"/>
      <path fill="#c8934b" d="M660 160l44-52 44 52z"/><path fill="#98662d" d="M704 108l44 52h-30z"/>
      <path fill="#8d5c28" d="M150 160v-16h70c10 0 14-8 12-18-8-2-8-24 6-28 16-2 26 6 26 20 0 10-6 12-6 20 14 2 22 10 24 22z"/>
      <path fill="#73481d" d="M58 160l6-112 6-10 6 10 6 112zM96 160l5-90 5-9 5 9 5 90z"/>
      <g stroke="#5f4324" stroke-width="6" fill="none"><path d="M776 160c4-40-6-60-2-84"/></g>
      <g fill="#4f7040"><path d="M774 78c-18-18-36-12-44 4 16-8 30-6 44-4zM774 78c-10-24-28-28-42-20 18 0 32 8 42 20zM774 78c2-22 16-30 30-24-16 2-24 12-30 24zM774 78c14-10 26-4 30 8-10-8-20-10-30-8z"/></g>`,
    foreground: `<path fill="#c99448" d="M0 60V30c60-14 90 12 150 30zM800 60V26c-50-12-100 16-160 34z"/>`,
  },
  lighting: {
    sun: { azimuth: 300, elevation: 35, color: "#ffdf9e", intensity: 1 },
    ambient: { color: "#ffe6bd", intensity: 0.7 },
  },
  armies: ["egypt", "rome", "classic", "fantasy"],
};
