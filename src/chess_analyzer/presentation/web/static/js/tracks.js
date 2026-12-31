// Values that change over time, as a few keys: [[time, value], ...]. Between keys they flow
// smoothly, without stopping at each one and without overshooting.

export function along(keys, time) {
  if (time <= keys[0][0]) return keys[0][1];
  const next = keys.findIndex(([at]) => at > time);
  if (next < 0) return keys.at(-1)[1];
  const [[t0, a], [t1, b]] = [keys[next - 1], keys[next]];
  const length = t1 - t0;
  const x = (time - t0) / length;
  const [from, to] = [slopeAt(keys, next - 1) * length, slopeAt(keys, next) * length];
  return a + (b - a) * x * x * (3 - 2 * x) + from * x * (1 - x) ** 2 - to * x * x * (1 - x);
}

/** How fast the value changes at a key: not at all at the ends and where it turns round. */
function slopeAt(keys, i) {
  if (i === 0 || i === keys.length - 1) return 0;
  const [before, after] = [[i - 1, i], [i, i + 1]].map(([a, b]) => (keys[b][1] - keys[a][1]) / (keys[b][0] - keys[a][0]));
  return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
}
