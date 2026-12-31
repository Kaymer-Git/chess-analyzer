import { eyes, gown, horse, horseFace, mantle, plinth, robe, soldier, widePlinth } from "./parts.js";

export default {
  id: "japan",
  name: "Samurai Clans",
  description: "Horned kabuto, tiered castles and shrine monks",
  palettes: {
    white: { fill: "#fbf6ee", shade: "#e0cdbd", accent: "#c8363a", detail: "#2a1a24", line: "#2a1a24", halo: "#2a1a24", rim: 2 },
    black: { fill: "#2f2b45", shade: "#1d1a2e", accent: "#e0a83a", detail: "#ffe9b8", line: "#0b0912", halo: "#efdcc9" },
  },
  pieces: {
    P: `${soldier}${plinth}<path class="s" d="M10.5 19.5L22.5 9.5l12 10c-7 2-17 2-24 0z"/><circle class="a" cx="22.5" cy="15.5" r="1.8"/>
      <path class="s" d="M17.5 26h10v9.2h-10z"/><path class="l" d="M17.5 29h10M17.5 32h10"/>`,
    N: `${horse}${plinth}<path class="s" d="M23 8.5c7.5 1.5 10 8.5 9.7 15.5l-3-.5c.5-6-2-11-6.7-12.5z"/>
      <path class="a" d="M12.5 16.5l6.5 3.5-1 1.7-6.7-3.2zM14.5 21.5l1.5 5-3-.5zM19 20.5l1.5 6-3-1zM24 22.5l.5 6.5-3-1.5z"/>
      <path class="a" d="M17.5 7.5c1-4 6-5.5 8-2.5-2 0-3.5 1-4 3.5z"/><path class="a" d="M14.5 33l2-4 15 .5.5 3.5z"/>${horseFace}`,
    B: `${robe}${plinth}<path class="s" d="M10.5 17.5C13 10 17 6.5 21 6.5s8 3.5 10.5 11c-7 2-14 2-21 0z"/>
      <path class="l" d="M15 16.5L20 7.5M27 16.5L22 7.5"/><path class="a" d="M17 24l8.5 11.2h-4L15 27z"/>
      <circle class="l" cx="34" cy="10" r="3.2" stroke-width="1.8"/><path class="l" d="M34 38V13.5" stroke-width="2"/>`,
    R: `<path class="s" d="M9.5 40.5h26l-2.5-6H12z"/><path class="f" d="M14 34.5V27h17v7.5zM16 25v-5.5h13V25zM18.5 17v-5h8v5z"/>
      <path class="a" d="M8 28.5c3-.5 4.5-2 5.5-4.5h18c1 2.5 2.5 4 5.5 4.5l-1.5 1h-26zM11 20.5c2.5-.5 4-2 5-4h13c1 2 2.5 3.5 5 4l-1.5 1h-20zM13.5 12.5c3-1 5.5-3.5 6-6.5h6c.5 3 3 5.5 6 6.5l-1.5 1h-15z"/>
      <path class="a" d="M19 6l-1.5-3 3 1.5h4l3-1.5L26 6z"/><path class="d" d="M20.5 34.5v-4.5h4v4.5zM18.5 22.5h2v2h-2zM24.5 22.5h2v2h-2z"/>`,
    Q: `${gown}${plinth}<path class="s" d="M15.5 14c-4 6-2 14-4 19 5-.5 7-4.5 7-10l-1-7zM29.5 14c4 6 2 14 4 19-5-.5-7-4.5-7-10l1-7z"/>
      <path class="s" d="M16 17c0-6 3-8 6.5-8s6.5 2 6.5 8c-4-2-9-2-13 0z"/>
      <path class="a" d="M16 12.5l-5-5.5M18.5 10.5L16 3.5M22.5 9.5v-8M26.5 10.5L29 3.5M29 12.5l5-5.5" stroke-width="2"/>
      <circle class="a" cx="11" cy="7" r="2"/><circle class="a" cx="16" cy="3.5" r="2"/><circle class="a" cx="22.5" cy="2.5" r="2.2"/><circle class="a" cx="29" cy="3.5" r="2"/><circle class="a" cx="34" cy="7" r="2"/>
      ${eyes(19.5)}<path class="a" d="M22.5 35c-6 0-8-3-8-6.5 5-1.5 11-1.5 16 0 0 3.5-2 6.5-8 6.5z"/>`,
    K: `${mantle}${widePlinth}<path class="s" d="M15 15l-6 8.5c3 1.5 5.5 1.5 8 0zM30 15l6 8.5c-3 1.5-5.5 1.5-8 0z"/>
      <path class="s" d="M14.5 17c0-7 3.5-9.5 8-9.5s8 2.5 8 9.5c-5-2-11-2-16 0z"/>
      <path class="a" d="M22.5 14.5C13 14 8.5 7.5 9.5.8c2.5 5.5 6.5 8.5 13 8.5s10.5-3 13-8.5c1 6.7-3.5 13.2-13 13.7z"/>
      <circle class="a" cx="22.5" cy="11.5" r="2.3"/>${eyes(18.5)}<path class="s" d="M18 21.5h9l-1.5 4h-6z"/>
      <path class="s" d="M15.5 27.5h14v7.7h-14z"/><path class="a" d="M15.5 29.5h14v1.5h-14zM15.5 32.5h14v1.5h-14z"/>`,
  },
};
