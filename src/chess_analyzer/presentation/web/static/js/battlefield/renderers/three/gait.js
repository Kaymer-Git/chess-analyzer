// Walking, as numbers: where the feet are along the way, and how a leg bends to get there.
// A foot that stands on the board stays exactly where it is while the body passes over it.

const DOUBLE_SUPPORT = 0.12; // the part of a step at each end when both feet are down
const LONGEST = 0.5; // squares per step
const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
const ease = (x) => x * x * (3 - 2 * x);

/** Steps for a way: they divide it evenly, and are longer on long ways. */
export function stepsFor(distance, size = 1) {
  const count = Math.max(1, Math.round(distance / (Math.min(LONGEST, 0.32 + 0.03 * distance) * size)));
  return { count, length: distance / count };
}

/**
 * The two feet when the body has come as far as `s`. For each: `at` along the way, `lift` from
 * 0 to 1, and `phase` within its step. The left foot (1) goes first, and both start and end together.
 */
export function feetAt(s, distance, { count, length }) {
  return [0, 1].map((foot) => {
    let last = 0;
    // Step number j ends at j lengths, and is made while the body passes the other foot.
    for (let j = foot ? 1 : 2; j <= count + 1; j += 2) {
      const [low, high] = [(j - 1.5) * length, (j - 0.5) * length].map((x) => clamp(x, 0, distance));
      const end = Math.min(distance, j * length);
      const phase = clamp(((s - low) / (high - low) - DOUBLE_SUPPORT) / (1 - 2 * DOUBLE_SUPPORT));
      if (phase < 1) return { at: last + (end - last) * ease(phase), lift: Math.sin(phase * Math.PI), phase };
      last = end;
    }
    return { at: last, lift: 0, phase: 1 };
  });
}

/** Speeds up, walks evenly, and slows down: from time to way, both from 0 to 1. */
export function pace(p, ramp = 0.18) {
  const x = clamp(p);
  const top = 1 / (1 - ramp);
  if (x < ramp) return (top * x * x) / (2 * ramp);
  if (x > 1 - ramp) return 1 - (top * (1 - x) ** 2) / (2 * ramp);
  return top * (x - ramp / 2);
}

/** How far the hips sink so that a leg of this length reaches a foot this far ahead or behind. */
export const sinkFor = (leg, reach) => leg - Math.sqrt(Math.max(leg * leg * 0.3, leg * leg - reach * reach));

/**
 * Turns of a leg with two parts, `upper` and `lower` (vectors [x, y, z] at rest), that bring its end to
 * `target`, seen from the hip. `knee` is 1 if it points forward and -1 if back. Turns are
 * { side, hip, knee }: about z, and about x for the two joints, each relative to its parent.
 */
export function bend(upper, lower, target, knee = 1) {
  const rest = upper.map((value, i) => value + lower[i]);
  const forward = (y, z) => Math.atan2(z, -y); // 0 is straight down
  const [a, b] = [upper, lower].map(([, y, z]) => Math.hypot(y, z));
  const down = Math.hypot(target[0], target[1]) - Math.hypot(rest[0], rest[1]) - rest[1];
  const reach = clamp(Math.hypot(down, target[2]), Math.abs(a - b) + 1e-4, (a + b) * 0.9995);
  const way = Math.atan2(target[2], down);
  const first = way + knee * Math.acos(clamp((a * a + reach * reach - b * b) / (2 * a * reach), -1, 1));
  const second = Math.atan2(reach * Math.sin(way) - a * Math.sin(first), reach * Math.cos(way) - a * Math.cos(first));
  const hip = forward(upper[1], upper[2]) - first;
  return {
    side: Math.atan2(target[0], -target[1]) - Math.atan2(rest[0], -rest[1]),
    hip,
    knee: forward(lower[1], lower[2]) - second - hip,
  };
}
