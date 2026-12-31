import { eyes, gown, horse, horseFace, mantle, plinth, robe, soldier, widePlinth } from "./parts.js";

export default {
  id: "rome",
  name: "Legions of Rome",
  description: "Crested helmets, scutum shields and triumphal arches",
  palettes: {
    white: { fill: "#f7ecd9", shade: "#d8bd8a", accent: "#b8292f", detail: "#3a2114", line: "#3a2114", halo: "#3a2114", rim: 2 },
    black: { fill: "#4a2527", shade: "#2f1719", accent: "#d7a53c", detail: "#fbe6b4", line: "#150a0a", halo: "#f0d9ae" },
  },
  pieces: {
    P: `${soldier}${plinth}<path class="a" d="M16.5 13c0-7 12-7 12 0l-2 1.5h-8z"/>
      <path class="s" d="M16 19.5c-.5-5 2.5-7.5 6.5-7.5s7 2.5 6.5 7.5l-1 4.5-2-.5.5-4h-8l.5 4-2 .5z"/>${eyes(21, 1.9)}
      <path class="a" d="M17 26.5c3.5-1 7.5-1 11 0v8.5H17z"/><circle class="s" cx="22.5" cy="30.5" r="2"/>`,
    N: `${horse}${plinth}<path class="s" d="M24 9c6.5 2 9 8.5 8.7 15l-2.5-.5c.3-5-1.7-10-6.5-12.5z"/>
      <path class="a" d="M19.5 8.5c0-5.5 7-7.5 10.5-3.5-3 .2-5.5 1.5-6.5 5z"/>
      <path class="l" d="M12.5 17.5l6.5 3.5M15 12.5l8.5 8.5-4 .5"/><path class="s" d="M15.5 32.5l1.5-3 14.7.5v2.5z"/>${horseFace}`,
    B: `${robe}${plinth}<path class="s" d="M14 27c-1-13 1-19.5 7-19.5S29 14 28 27l-3-2.5c1.5-8 0-11.5-4-11.5s-5.5 3.5-4 11.5z"/>
      <path class="a" d="M24 25l4.5 10h-4L20 26z"/>${eyes(18.5, 1.9, 21)}
      <path class="l" d="M33.5 38V13c0-6.5-7-6-6-1.5.5 2 4 1.5 3.3-1" stroke-width="2"/>`,
    R: `${widePlinth}<path class="f" d="M11 35.2V15h23v20.2z"/><path class="s" d="M9 15.5V11h27v4.5zM12 11V6.5h4V9h4.5V6.5h4V9H29V6.5h4V11z"/>
      <path class="d" d="M18 35V25.5c0-6 9-6 9 0V35z"/><path class="s" d="M12.5 18h3v17h-3zM29.5 18h3v17h-3z"/>
      <path class="a" d="M18 16.7h9v2h-9z"/>`,
    Q: `${gown}${plinth}<path class="s" d="M16.5 15.5c-3 2.5-1.5 6-3 9.5 3 .5 5-1 5.5-3.5zM28.5 15.5c3 2.5 1.5 6 3 9.5-3 .5-5-1-5.5-3.5z"/>
      <path class="a" d="M16.5 15.5L9.5 11l6.5.2-3.5-6.7 6 4.5 1-7.5 3 6.5 3-6.5 1 7.5 6-4.5-3.5 6.7 6.5-.2-7 4.5c-3.5-2-8.5-2-12 0z"/>${eyes(19)}
      <path class="a" d="M18 24.5l10.5 10.7h-5L16.5 28z"/>`,
    K: `${mantle}${widePlinth}<path class="a" d="M9.5 14.5C9 .5 36 .5 35.5 14.5l-5.5 1.5c.5-7-15.5-7-15 0z"/>
      <path class="l" d="M15 5.5l2.5 5M22.5 3.5V9M30 5.5L27.5 10.5"/>
      <path class="s" d="M15 19c-1-7 2.5-10.5 7.5-10.5S31 12 30 19l-1.5 7-3-1 .5-6.5h-7l.5 6.5-3 1z"/>${eyes(20.5)}
      <path class="s" d="M16 28c4 1.5 9 1.5 13 0l1 7H15z"/><path class="a" d="M10 35.2c0-6 2-9 5-10.5l.5 10.5zM35 35.2c0-6-2-9-5-10.5l-.5 10.5z"/>`,
  },
};
