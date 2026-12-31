// Turns an army's drawings into images. An image is made once and then reused.
//
// Drawings are SVG markup on a 45 by 45 canvas, standing on y = 40. They use these
// classes for colour, so one drawing serves both sides:
//   f main material, s shaded material, a accent (cloth, gold), d dark details, l line only

const cache = new Map();

/** The address of a piece's image. `type` is a letter from "PNBRQK". */
export function pieceImage(army, side, type) {
  if (army.imageUrl) return army.imageUrl(side, type);
  const key = `${army.id}/${side}/${type}`;
  if (!cache.has(key)) cache.set(key, `data:image/svg+xml,${encodeURIComponent(pieceSvg(army, side, type))}`);
  return cache.get(key);
}

export function pieceSvg({ palettes, pieces }, side, type) {
  const { fill, shade, accent, detail, line, halo, rim = 3.4 } = palettes[side];
  const drawing = pieces[type];
  // The halo is a contrasting rim that keeps the outline clear on any square.
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -2 47 47"><style>
    g{stroke-linejoin:round;stroke-linecap:round;stroke-width:1.2;stroke:${line}}
    .f{fill:${fill}}.s{fill:${shade}}.a{fill:${accent}}.d{fill:${detail};stroke:none}.l{fill:none}
    .halo *{fill:${halo};stroke:${halo};stroke-width:${rim}}.halo .l{fill:none;stroke-width:${rim}}
  </style><g class="halo">${drawing}</g><g>${drawing}</g></svg>`;
}
