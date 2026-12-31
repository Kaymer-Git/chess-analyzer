import { eachSquare, lines, noise, texture } from "./textures.js";

// A fret, the angular spiral on temple beams, in each corner of a square.
const FRET = "M8 30V8H30M8 20H20V14H14";
const frets = (color, opacity) => eachSquare(() => [0, 90, 180, 270].map((angle) =>
  `<g transform="rotate(${angle} 50 50)">${lines(FRET, color, 1.8, opacity)}</g>`).join(""));

export default {
  id: "china",
  name: "Imperial China",
  description: "Ivory and red lacquer beside the Great Wall",
  board: {
    light: { color: "#f3e9cb", text: "#8c3a2c", texture: texture(noise({ frequency: "0.02", color: "#b59c5c", strength: 0.4, seed: 21 }) + frets("#a5822f", 0.42)) },
    dark: { color: "#b65745", text: "#ffeec2", texture: texture(noise({ frequency: "0.015 0.05", color: "#5e1712", strength: 0.5, seed: 23 }) + frets("#f0c763", 0.4)) },
    frame: { color: "#7a1c18", edge: "#430c0b", trim: "#e0ae3c" },
  },
  marks: { lastMove: "#ffdc2e", arrow: "#0a8f6a" },
  surroundings: {
    sky: ["#7fb7ae", "#f5ecc8"],
    ground: ["#6f9468", "#41664a"],
    skyline: `<path fill="#a7c6b4" d="M0 160V96c40-6 60-56 84-56s30 40 60 44 40-66 66-66 34 60 70 62 50-42 74-42 40 40 76 42 40-60 68-60 36 56 72 60 40-44 70-44 50 44 80 46v78z"/>
      <path fill="#7da38a" d="M0 160v-30c90-26 160 10 250-6s170-34 270-10 190-20 280 8v38z"/>
      <path fill="none" stroke="#c7ab78" stroke-width="13" d="M0 136c70-20 130 14 210-6s110-30 180-20 120 32 200 12 130-22 210-2"/>
      <path fill="none" stroke="#8c7148" stroke-width="4" stroke-dasharray="7 6" d="M0 128c70-20 130 14 210-6s110-30 180-20 120 32 200 12 130-22 210-2"/>
      <g fill="#a98b58"><path d="M192 140v-40h36v40zM576 136V92h36v44z"/></g><g fill="#8a2a22"><path d="M182 100c14-4 18-10 20-18h16c2 8 6 14 20 18zM566 92c14-4 18-10 20-18h16c2 8 6 14 20 18z"/></g>
      <g fill="#a5302a"><path d="M356 160v-38h88v38zM368 108v-20h64v20z"/></g>
      <g fill="#d99b2b"><path d="M334 124c22-4 30-10 34-20h64c4 10 12 16 34 20zM346 90c20-4 28-14 32-24h44c4 10 12 20 32 24z"/></g>
      <path fill="#4c1512" d="M392 160v-22h16v22zM366 132h12v12h-12zM422 132h12v12h-12z"/>`,
    foreground: `<g stroke="#3e6b43" stroke-width="6" fill="none"><path d="M16 60V0M38 60V8M784 60V0M758 60V10"/></g>
      <g fill="#558a55"><path d="M16 14l30-10-20 18zM38 28l28-4-22 14zM16 40L-6 30l18-2zM784 16l-32-8 22 16zM758 32l-28-2 22 12z"/></g>`,
  },
  lighting: {
    sun: { azimuth: 330, elevation: 50, color: "#fff3cf", intensity: 0.85 },
    ambient: { color: "#e9f2dc", intensity: 0.7 },
  },
  armies: ["china", "japan", "classic", "fantasy"],
};
