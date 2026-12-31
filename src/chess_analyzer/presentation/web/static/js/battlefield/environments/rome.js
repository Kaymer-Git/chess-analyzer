import { eachSquare, lines, noise, texture } from "./textures.js";

const marble = (seed, vein, shine) => texture(
  noise({ frequency: "0.012 0.018", color: vein, strength: 0.55, octaves: 5, seed, veins: true })
  + noise({ frequency: "0.03", color: shine, strength: 0.4, seed: seed + 1 })
  + eachSquare(() => lines("M6 6H94V94H6z", shine, 1.4, 0.45)));

export default {
  id: "rome",
  name: "Ancient Rome",
  description: "Polished marble and porphyry before the Colosseum",
  board: {
    light: { color: "#efe7da", text: "#7c4a4c", texture: marble(4, "#8d7b6c", "#ffffff") },
    dark: { color: "#a56f6c", text: "#fff3e4", texture: marble(8, "#5c2e33", "#e2b8a8") },
    frame: { color: "#d9cbb0", edge: "#96835f", trim: "#a8322f" },
  },
  marks: { lastMove: "#ffcf2e", arrow: "#0f9d58" },
  surroundings: {
    sky: ["#4f93c8", "#f6dfb4"],
    ground: ["#d8b981", "#a88450"],
    skyline: `<path fill="#c9ab86" d="M0 160v-34l90-20 110 18 120-24 160 20 130-22 190 24v38z"/>
      <path fill="#d9bd92" d="M250 160V84c0-12 60-24 130-26l60 2v-24c60 4 110 20 110 34v90z"/>
      <path fill="#b8946a" d="M250 104h300v5H250zM250 134h300v5H250z"/>
      <g fill="#7d5a3e">${[84, 112, 141].map((y) => Array.from({ length: 13 }, (_, i) =>
        `<path d="M${262 + i * 22} ${y + 18}v-10c0-8 11-8 11 0v10z"/>`).join("")).join("")}</g>
      <g fill="#f0e2c6"><path d="M50 160v-6h110v6zM46 84l59-26 59 26v8H46z"/>${[56, 78, 100, 122, 144].map((x) => `<path d="M${x} 92h10v62h-10z"/>`).join("")}
      <path d="M690 160V70h12v90zM682 62h28v8h-28zM730 160v-54l12 6v48zM726 160h20v-6h-20z"/></g>
      <g fill="#4d6a3c"><path d="M606 160V96c0-26 14-26 14 0v64zM630 160v-50c0-22 12-22 12 0v50zM196 160v-58c0-24 13-24 13 0v58z"/></g>`,
    foreground: `<path fill="#e9dabb" d="M0 60V22h46v8h-6v30zM800 60V26h-60v8h8v26z"/><path fill="#c4ac80" d="M8 30h5v30H8zM22 30h5v30h-5zM762 34h5v26h-5zM778 34h5v26h-5z"/>`,
  },
  lighting: {
    sun: { azimuth: 40, elevation: 55, color: "#ffedc2", intensity: 1 },
    ambient: { color: "#ffe9cf", intensity: 0.7 },
  },
  armies: ["rome", "egypt", "classic", "medieval"],
};
