import { eyes, gown, horse, horseFace, mantle, plinth, robe, soldier, widePlinth } from "./parts.js";

export default {
  id: "medieval",
  name: "Knights of the Realm",
  description: "Steel helms, crenellated keeps and royal crowns",
  palettes: {
    white: { fill: "#f1efe6", shade: "#c9c5b6", accent: "#b3262e", detail: "#2a2420", line: "#2a2420", halo: "#2a2420", rim: 2 },
    black: { fill: "#34363d", shade: "#1f2026", accent: "#c9a13b", detail: "#f0e6c8", line: "#0c0c0f", halo: "#e3dcc6" },
  },
  pieces: {
    P: `${soldier}${plinth}<path class="s" d="M15.8 20c-.5-6 2.5-9.5 6.7-9.5s7.2 3.5 6.7 9.5z"/>
      <path class="s" d="M12.5 19h20l-1.5 2.5h-17z"/><path class="a" d="M19.5 27.5h6v3.5l-3 3-3-3z"/>`,
    N: `${horse}${plinth}<path class="a" d="M22.5 8.2c7.5 1.5 10.5 8.5 10.2 15.8l-3.5-.5c.5-6.5-2-11.5-7-13z"/>
      <path class="s" d="M19.5 8.7c-3.8 1.5-6.3 5-7.5 8.3l4.5 2.5c.3-4 2.5-7 5-8.5z"/>
      <path class="a" d="M16 32.5l1.5-3.5 14 .5.2 3z"/>${horseFace}`,
    B: `${robe}${plinth}<path class="f" d="M21 4.5c4.5 3.5 6.5 7.5 5.5 12h-11c-1-4.5 1-8.5 5.5-12z"/>
      <path class="a" d="M20 6h2v3h2.5v2H22v5h-2v-5h-2.5V9H20z"/><path class="a" d="M19.5 24.5h3v10.5h-3z"/>
      ${eyes(19, 1.9, 21)}<path class="l" d="M33.5 38V14c0-5-6-4.5-5.5-.5.2 2 3 2 3 0" stroke-width="2"/>`,
    R: `${widePlinth}<path class="f" d="M14 35.2L15 17h15l1 18.2z"/>
      <path class="s" d="M11.5 17.5V8h4.5v3.5h4V8h5v3.5h4V8h4.5v9.5z"/>
      <path class="d" d="M19.5 35v-6c0-4 6-4 6 0v6zM21.5 20h2v5h-2z"/>
      <path class="a" d="M22.5 8V2.5l7 2-6 2.5"/>`,
    Q: `${gown}${plinth}<path class="s" d="M16.5 17c-2.5 4-2 9-3 12 3.5 0 5-2.5 5-6zM28.5 17c2.5 4 2 9 3 12-3.5 0-5-2.5-5-6z"/>
      <path class="a" d="M16 15.5L12 6.5l5 3 1.5-5.5 4 5 4-5 1.5 5.5 5-3-4 9z"/>
      <circle class="a" cx="12" cy="6" r="1.5"/><circle class="a" cx="18.5" cy="3.7" r="1.5"/><circle class="a" cx="26.5" cy="3.7" r="1.5"/><circle class="a" cx="33" cy="6" r="1.5"/>
      ${eyes(19)}<path class="a" d="M18.5 26h8l.5 2h-9z"/>`,
    K: `${mantle}${widePlinth}<path class="s" d="M17 19.5c0 5 2 8.5 5.5 8.5s5.5-3.5 5.5-8.5c-2 2.5-9 2.5-11 0z"/>
      <path class="a" d="M14.5 15.5L13 8l5 2.5 4.5-4 4.5 4L32 8l-1.5 7.5z"/>
      <path class="a" d="M21.5 7V4.7h-2.3v-2h2.3V.8h2v1.9h2.3v2h-2.3V7z"/>${eyes(17.8)}
      <path class="a" d="M10.5 32c.5-4 3-6.5 6-7.5l2 10.5h-8.5zM34.5 32c-.5-4-3-6.5-6-7.5l-2 10.5H35z"/>`,
  },
};
