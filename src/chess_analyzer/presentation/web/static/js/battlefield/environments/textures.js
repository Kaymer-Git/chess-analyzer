// Surface textures, drawn as SVG so there are no image files to load. A texture covers
// four by four squares, so that neighbouring squares don't look like copies.
// They are kept faint: the board's grid has to stay clear.

const TILE = 400;

export const texture = (drawing) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${TILE}" viewBox="0 0 ${TILE} ${TILE}">${drawing}</svg>`;

/**
 * Natural irregularity over the whole tile. `frequency` is how fine it is, and two
 * numbers stretch it ("0.01 0.2" gives long horizontal fibres).
 */
export function noise({ frequency, color, strength, octaves = 3, seed = 1, veins = false }) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
  // Veins are where turbulence is lowest, grain is where noise is highest.
  const alpha = veins ? `${-9 * strength} 0 0 0 ${strength}` : `${3 * strength} 0 0 0 ${-1.2 * strength}`;
  const id = `n${seed}`;
  return `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="${veins ? "turbulence" : "fractalNoise"}" baseFrequency="${frequency}" numOctaves="${octaves}" seed="${seed}" stitchTiles="stitch"/>
    <feColorMatrix values="0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} ${alpha}"/></filter>
    <rect width="${TILE}" height="${TILE}" filter="url(#${id})"/>`;
}

/** Repeat a drawing made for a 100 by 100 square on all sixteen, `draw(index)`. */
export const eachSquare = (draw) => Array.from({ length: 16 }, (_, i) =>
  `<g transform="translate(${(i % 4) * 100} ${Math.floor(i / 4) * 100})">${draw(i)}</g>`).join("");

export const lines = (path, color, width, opacity) =>
  `<path d="${path}" fill="none" stroke="${color}" stroke-width="${width}" opacity="${opacity}"/>`;
