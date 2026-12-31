import { eyes, gown, horse, horseFace, mantle, plinth, robe, soldier, widePlinth } from "./parts.js";

export default {
  id: "egypt",
  name: "Host of the Pharaoh",
  description: "Nemes headdresses, temple pylons and jackal priests",
  palettes: {
    white: { fill: "#fbf1d3", shade: "#e2c178", accent: "#1f6f9c", detail: "#33240f", line: "#33240f", halo: "#33240f", rim: 2 },
    black: { fill: "#1f3350", shade: "#132137", accent: "#dfa92f", detail: "#ffeab0", line: "#070d18", halo: "#f3e0ad" },
  },
  pieces: {
    P: `${soldier}${plinth}<path class="s" d="M16.5 15c1-3.5 3.5-4.5 6-4.5s5 1 6 4.5l3 11h-4.5l-.5-6h-8l-.5 6h-4.5z"/>
      <path class="a" d="M16.5 15h12l.5 2H16z"/>${eyes(20.5, 1.9)}<path class="a" d="M16 28.5c4 2.5 9 2.5 13 0l.5 3c-4 2-10 2-14 0z"/>`,
    N: `${horse}${plinth}<path class="s" d="M24 9.5c6.5 2 9 8 8.7 14.5l-2.5-.5c.2-5-2-10-6.5-12z"/>
      <path class="a" d="M18.5 8.5c-3-4-1-7.5 1.5-8 .5 1.5 1 2 2.5 0 2.5.5 4.5 4 1.5 8.5z"/>
      <path class="a" d="M12.3 16.5l6.5 3.5-.8 1.6-7-3zM15 32.8l1.5-3.8 15 .5.3 3.3z"/><path class="s" d="M17.3 27.5l2-3.5 12.5.5-.5 3.5z"/>${horseFace}`,
    B: `<path class="f" d="M12 35.2c.3-8 3.5-12.6 9-12.6s8.7 4.6 9 12.6z"/>${plinth}
      <path class="s" d="M16 24c-1.5-6 0-9 1-11L16 4l4.5 5.5h2L26.5 4l-1 9c2 3 2.5 6 1.5 11z"/>
      <path class="f" d="M18 14.5c3-2.5 6-1 6.5 1.5l-1 3-9.5 3.5c-2 0-2.5-2-1-3z"/><circle class="d" cx="19.5" cy="15.8" r="1"/>
      <path class="a" d="M14.5 27c4 2.5 9 2.5 13 0l1 3.5c-5 2-10 2-15 0z"/>
      <path class="l" d="M34 38V16M30.5 18h7" stroke-width="2"/><ellipse class="l" cx="34" cy="11.5" rx="2.4" ry="3.9" stroke-width="2"/>`,
    R: `${widePlinth}<path class="f" d="M9.5 35.2L12 10.5h7l1.5 24.7zM35.5 35.2L33 10.5h-7l-1.5 24.7z"/><path class="s" d="M18.5 21h8l.5 14.2h-9z"/>
      <path class="s" d="M10.5 11V7.5h9.5V11zM25 11V7.5h9.5V11z"/><path class="d" d="M20.5 35v-8.5h4V35z"/><path class="a" d="M17.5 18.5h10V21h-10z"/>
      <path class="a" d="M13 15.5h4v2h-4zM12.5 20h5v2h-5zM28 15.5h4v2h-4zM27.5 20h5v2h-5zM12 25h5v2h-5zM28 25h5v2h-5z"/>
      <path class="a" d="M14 7.5V2l5 1.7-4 1.5M31 7.5V2l-5 1.7 4 1.5"/>`,
    Q: `${gown}${plinth}<path class="a" d="M17 15.5L12 4c6-3 15-3 21 0l-5 11.5c-3-1.5-8-1.5-11 0z"/>
      <path class="s" d="M14.2 9l1 2.5c4.5-1.7 10-1.7 14.6 0l1-2.5c-5-1.7-11.6-1.7-16.6 0z"/>
      <path class="f" d="M21.5 12.5c-1-3 3-3 2 0z"/>${eyes(19)}
      <path class="a" d="M16 26.5c4 3 9 3 13 0l1.5 4c-5 2.5-11 2.5-16 0z"/><path class="s" d="M17.5 26.2c3 2 7 2 10 0v1.7c-3 1.7-7 1.7-10 0z"/>`,
    K: `${mantle}${widePlinth}<path class="f" d="M19 9c-1.5-4 0-8 3.5-8s5 4 3.5 8z"/>
      <path class="s" d="M14.5 13.5C16 9.5 19 8 22.5 8s6.5 1.5 8 5.5L35 28c-2.5 1.5-5 1.5-7.5.5L27.5 19h-10v9.5c-2.5 1-5 1-7.5-.5z"/>
      <path class="l" d="M12.5 23l5-1M11.5 26l6-1M32.5 23l-5-1M33.5 26l-6-1"/><path class="a" d="M15 13h15l.7 2.5H14.3z"/>
      <path class="a" d="M21.2 13c-1.5-5 4-5 2.6 0z"/>${eyes(18.7)}<path class="a" d="M21 23.5h3l-.5 6h-2z"/>
      <path class="a" d="M14.5 30.5c5 2.5 11 2.5 16 0l1.5 4c-6 1.5-13 1.5-19 0z"/>`,
  },
};
