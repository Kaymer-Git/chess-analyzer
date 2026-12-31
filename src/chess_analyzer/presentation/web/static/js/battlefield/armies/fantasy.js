import { gown, horse, mantle, plinth, robe, soldier, widePlinth } from "./parts.js";

const glow = (y, spread = 2.4, x = 22.5) =>
  `<path class="d" d="M${x - spread - 1.4} ${y - 1}l2.8 1.3-.7 1.2-2-.6zM${x + spread + 1.4} ${y - 1}l-2.8 1.3.7 1.2 2-.6z"/>`;

export default {
  id: "fantasy",
  name: "Shadow Host",
  description: "Horned lords, bone towers and nightmare steeds",
  palettes: {
    white: { fill: "#ece6f5", shade: "#b9acd4", accent: "#3fa7b5", detail: "#1b1030", line: "#1b1030", halo: "#1b1030", rim: 2 },
    black: { fill: "#33204a", shade: "#1e112e", accent: "#d2502a", detail: "#ffc14a", line: "#08040e", halo: "#d9c8ee" },
  },
  pieces: {
    P: `${soldier}${plinth}<path class="s" d="M16.5 19l-6-7.5 7 2.5c3-3 7-3 10 0l7-2.5-6 7.5c.5 2.5-.5 4.5-2 6l-4 1.5-4-1.5c-1.5-1.5-2.5-3.5-2-6z"/>
      ${glow(19.5)}<path class="l" d="M20.5 24h4"/><path class="a" d="M22.5 27l3 4-3 4-3-4z"/>`,
    N: `${horse}${plinth}<path class="a" d="M22 9l6-3-1.5 4.5 6-.5-3 4 5 1.5-4 2.5 4 3.5-4.5.5 2 4-4.5-2c.5-6-1-11-6-13.5z"/>
      <path class="s" d="M16 10.5L10.5 1.5l9 7z"/><path class="s" d="M12 17.5l5.5 4-.5 1.5-6.5-3.5z"/>
      <path class="d" d="M15.5 14.5l4-1.5-.7 2.8z"/><circle class="d" cx="10.6" cy="23.6" r=".8"/><path class="a" d="M16 32.5l3-4.5 2 2.5 3-3.5 2 3.5 3.5-3 1.5 5z"/>`,
    B: `${robe}${plinth}<path class="s" d="M21 4c6 4 8.5 11 7 20l-3 1c1-6-.5-10-4-10s-5 4-4 10l-3-1C12.5 15 15 8 21 4z"/>
      <path class="d" d="M17.3 15.5h7.4l-.7 6-3 2-3-2z" opacity=".25"/>${glow(18.7, 1.7, 21)}<path class="a" d="M19.8 25h2.4l1.3 10.2h-5z"/>
      <path class="l" d="M34 38V15M30.5 13.5c0 3 1.5 4 3.5 4s3.5-1 3.5-4" stroke-width="2"/><circle class="a" cx="34" cy="10.5" r="3.4"/>`,
    R: `${widePlinth}<path class="f" d="M14.5 35.2l2-18h12l2 18z"/><path class="s" d="M12 18l-1.5-11 4.5 5 1.5-9 3.5 8 2.5-9.5L25 11l3.5-8L30 12l4.5-5L33 18z"/>
      <path class="d" d="M19 22.5l3 1-1 2.5-2.5-.5zM26 22.5l-3 1 1 2.5 2.5-.5z"/><path class="d" d="M19 35v-4.5l1.5-1.5 1 1.5 1-1.5 1 1.5 1-1.5 1.5 1.5V35z"/>
      <path class="s" d="M14.5 30l-4 1 3.7-4zM30.5 30l4 1-3.7-4z"/>`,
    Q: `${gown}${plinth}<path class="s" d="M16 15c-4 6-1.5 11-4.5 17 5-1 7-5 7-9zM29 15c4 6 1.5 11 4.5 17-5-1-7-5-7-9z"/>
      <path class="a" d="M16 16L9 7l5.5 3L15 2l4 7.5L22.5.5 26 9.5 30 2l.5 8L36 7l-7 9c-4-2.5-9-2.5-13 0z"/>${glow(18.8, 2)}
      <path class="a" d="M22.5 24.5l2.5 3-2.5 5-2.5-5z"/>`,
    K: `${mantle}${widePlinth}<path class="s" d="M16 15C9 15 6 9 8.5 1.5 10 6.5 13 9 18 9.5zM29 15c7 0 10-6 7.5-13.5C35 6.5 32 9 27 9.5z"/>
      <path class="s" d="M15.5 18c-.5-6 2.5-9.5 7-9.5s7.5 3.5 7 9.5l-1 6-6 4-6-4z"/><path class="a" d="M19 9.5L22.5.8 26 9.5l-3.5 3z"/>
      ${glow(18.2, 2.6)}<path class="l" d="M22.5 20v5M19.5 21.5v3M25.5 21.5v3"/>
      <path class="a" d="M10 35.2c0-4 1-7 3-9l-3.5-3.5 7.5 1.5 2 11zM35 35.2c0-4-1-7-3-9l3.5-3.5-7.5 1.5-2 11z"/>`,
  },
};
