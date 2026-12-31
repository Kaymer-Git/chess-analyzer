import { eyes, gown, horse, horseFace, mantle, plinth, robe, soldier, widePlinth } from "./parts.js";

export default {
  id: "china",
  name: "Dynasty Guard",
  description: "Beaded imperial crowns, watchtowers and court scholars",
  palettes: {
    white: { fill: "#f6f3df", shade: "#cfd9b4", accent: "#c22f2a", detail: "#1c2f2a", line: "#1c2f2a", halo: "#1c2f2a", rim: 2 },
    black: { fill: "#1d4a45", shade: "#12302d", accent: "#e6b13f", detail: "#fff0bd", line: "#061513", halo: "#f0e4b8" },
  },
  pieces: {
    P: `${soldier}${plinth}<path class="s" d="M15.5 20.5c-.5-6 2.5-9 7-9s7.5 3 7 9l1.5 4-4-.5v-4.5h-9V24l-4 .5z"/>
      <path class="a" d="M21.5 11.5l1-4 1 4zM22.5 8c-1.5-3 1.5-4.5 4-3.5-1.5.5-2.5 1.5-2.5 3.5z"/>${eyes(21.5, 1.9)}
      <circle class="a" cx="22.5" cy="30.5" r="3.2"/><circle class="f" cx="22.5" cy="30.5" r="1.2"/>`,
    N: `${horse}${plinth}<path class="a" d="M23 8.5c8 1.5 10 8.5 9.7 15.5-1.5-2-2-2-3.2-.5 0-2.5-.5-4-2.5-4 .8-2 0-3.5-1.7-4 .5-2-.5-3.5-3-4z"/>
      <path class="s" d="M12 17l6.7 3.5-.7 1.5-7-3zM15 12.5l5 2.5-.7 1.5-5.3-2.5z"/><circle class="a" cx="17" cy="20" r="1.5"/>
      <path class="a" d="M19.5 8c-2.5-3-1-6.5 2-7-.5 2 1.5 3 1 6.5z"/><path class="a" d="M14.5 33l2-3.5c3 2 4 0 6 .5s4 1.5 9.5-.5v3.5z"/>${horseFace}`,
    B: `${robe}${plinth}<path class="s" d="M16 15.5V10h10v5.5zM16.5 10l1-4.5h7l1 4.5z"/>
      <path class="s" d="M16 12L8.5 10.5v2.8L16 14.5zM26 12l5-1v2.8l-5 .7z"/><path class="a" d="M19.5 11h3v2.7h-3z"/>${eyes(18.8, 1.9, 21)}
      <path class="s" d="M19 21.5h4l-2 7z"/><path class="a" d="M14 29h14v2H14z"/>
      <path class="l" d="M34 38V17" stroke-width="2"/><path class="a" d="M34 18c-4-2.5-4-7 0-9.5 4 2.5 4 7 0 9.5z"/>`,
    R: `${widePlinth}<path class="f" d="M12 35.2l1.5-16h18l1.5 16z"/><path class="s" d="M11 20v-5.5h4V17h4v-2.5h7V17h4v-2.5h4V20z"/>
      <path class="f" d="M17 14.5V11h11v3.5z"/><path class="a" d="M10 11.5c3.5-.5 5.5-2.5 7-5.5h11c1.5 3 3.5 5 7 5.5l-1.5 1h-22zM19.5 6l3-4 3 4z"/>
      <path class="d" d="M18.5 35v-6c0-5 8-5 8 0v6zM15.5 22.5h3v2.5h-3zM26.5 22.5h3v2.5h-3z"/>`,
    Q: `${gown}${plinth}<path class="s" d="M16 17c0-6 3-8.5 6.5-8.5S29 11 29 17c-4-2-9-2-13 0z"/>
      <path class="a" d="M11 14C10 5 16 2 22.5 2S35 5 34 14c-2-3-4.5-4-6-3.5-3-2-8-2-11 0-1.5-.5-4 .5-6 3.5z"/>
      <circle class="f" cx="14" cy="8.5" r="1.5"/><circle class="f" cx="18" cy="5.5" r="1.5"/><circle class="f" cx="22.5" cy="4.7" r="1.7"/><circle class="f" cx="27" cy="5.5" r="1.5"/><circle class="f" cx="31" cy="8.5" r="1.5"/>
      <path class="l" d="M11.5 14v8M33.5 14v8" stroke-width="1.6"/><circle class="a" cx="11.5" cy="22.5" r="1.5"/><circle class="a" cx="33.5" cy="22.5" r="1.5"/>
      ${eyes(19.2)}<path class="a" d="M19 24h7l-3.5 8z"/>`,
    K: `${mantle}${widePlinth}<path class="s" d="M16.5 15.5V9h12v6.5z"/><path class="a" d="M8.5 9V5.5h28V9z"/><path class="a" d="M20.5 5.5l2-4 2 4z"/>
      <path class="l" d="M10 9v7.5M13 9v6M32 9v6M35 9v7.5" stroke-width="1.5"/>
      <circle class="a" cx="10" cy="17" r="1.2"/><circle class="a" cx="13" cy="15.5" r="1.2"/><circle class="a" cx="32" cy="15.5" r="1.2"/><circle class="a" cx="35" cy="17" r="1.2"/>
      ${eyes(18)}<path class="s" d="M18.5 21c2 1.5 6 1.5 8 0-.5 5-2 8-4 9-2-1-3.5-4-4-9z"/>
      <path class="a" d="M10.5 32c.5-4 3-6.5 6-7.5l3 10.7H10zM34.5 32c-.5-4-3-6.5-6-7.5l-3 10.7H35z"/>`,
  },
};
