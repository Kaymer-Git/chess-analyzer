// Turns a battlefield's configuration into CSS variables, for the board and the previews.

const url = (markup) => `url("data:image/svg+xml,${encodeURIComponent(markup)}")`;
const picture = (width, height, drawing, align) => url(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="${align} slice">${drawing}</svg>`);
const radians = (degrees) => (degrees * Math.PI) / 180;

export function applyEnvironment(node, { id, board, marks, surroundings, lighting }) {
  const { light, dark, frame } = board;
  const values = {
    "--light": light.color,
    "--light-text": light.text,
    "--light-texture": light.texture && url(light.texture),
    "--dark": dark.color,
    "--dark-text": dark.text,
    "--dark-texture": dark.texture && url(dark.texture),
    "--last-move": marks.lastMove,
    "--arrow": marks.arrow,
    "--frame": frame?.color,
    "--frame-edge": frame?.edge,
    "--frame-trim": frame?.trim,
    "--sky": surroundings && `linear-gradient(${surroundings.sky.join()})`,
    "--ground": surroundings && `linear-gradient(${surroundings.ground.join()})`,
    "--skyline": surroundings && picture(800, 160, surroundings.skyline, "xMidYMax"),
    "--foreground": surroundings && picture(800, 60, surroundings.foreground, "xMidYMax"),
    ...(lighting && lightingValues(lighting)),
  };
  clearEnvironment(node);
  for (const [name, value] of Object.entries(values)) if (value) node.style.setProperty(name, value);
  node.classList.toggle("has-scenery", Boolean(surroundings));
  node.dataset.environment = id;
}

export function clearEnvironment(node) {
  for (const name of ALL_VALUES) node.style.removeProperty(name);
}

const ALL_VALUES = [
  "--light-texture", "--dark-texture", "--frame", "--frame-edge", "--frame-trim", "--sky", "--ground",
  "--skyline", "--foreground", "--shadow-x", "--shadow-y", "--sun", "--sun-x", "--sun-y", "--shade",
];

/** The azimuth is clockwise from the top of the board, where 0 shines from behind it. */
function lightingValues({ sun, ambient }) {
  const [x, y] = [Math.sin(radians(sun.azimuth)), -Math.cos(radians(sun.azimuth))];
  const reach = Math.min(6, 3 / Math.tan(radians(sun.elevation))); // low light casts long shadows
  return {
    "--shadow-x": `${(-x * reach).toFixed(1)}cqw`,
    "--shadow-y": `${(-y * reach).toFixed(1)}cqh`,
    "--sun": `color-mix(in srgb, ${sun.color} ${sun.intensity * 45}%, transparent)`,
    "--sun-x": `${50 + x * 60}%`,
    "--sun-y": `${50 + y * 60}%`,
    "--shade": `rgb(0 0 0 / ${((1 - ambient.intensity) * 0.6).toFixed(2)})`,
  };
}
