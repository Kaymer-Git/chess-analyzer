// How a piece gets to its square: on its feet, except for those that have none.

/** Fortresses and turned pieces have no legs, so they are moved. */
export const canWalk = ({ army, type }) => type !== "R" && army !== "classic";

/** In squares, from one square's name to another's. */
export const distanceOf = (from, to) => Math.hypot(from.charCodeAt(0) - to.charCodeAt(0), from[1] - to[1]);

/** Seconds that the way takes. Longer ways are walked faster. */
export function travelTime({ from, to, army, type }) {
  if (!from) return 0;
  const distance = distanceOf(from, to);
  return canWalk({ army, type }) ? 0.4 + 0.52 * distance ** 0.8 : 0.35 + 0.12 * distance;
}
