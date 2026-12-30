// A line over time for a single measure, with a value readout on hover or focus.
import { el, svg } from "./dom.js";

const HEIGHT = 170;
const MARGIN = { top: 14, right: 52, bottom: 26, left: 44 };
const DOT = 4.5;
const LABEL_WIDTH = 76;

/**
 * `points` are evenly spaced: { label, value, solid, detail }. A null value leaves
 * a gap, and points that aren't `solid` are drawn hollow. `format` turns a value
 * into text. `min` and `max` are the furthest the axis may reach.
 */
export function lineChart({ title, points, format, min, max }) {
  const plot = el("div", { className: "plot", tabIndex: 0 });
  plot.setAttribute("role", "img");
  plot.setAttribute("aria-label", `${title}, by period. The table below has the values.`);
  // Drawn at its real size, so that text stays readable on small screens.
  new ResizeObserver(([{ contentRect }]) => {
    if (contentRect.width) draw(plot, contentRect.width, { points, format, min, max });
  }).observe(plot);
  return el("figure", { className: "line-chart" }, el("figcaption", {}, title), plot);
}

function draw(plot, width, { points, format, min, max }) {
  const values = points.map(({ value }) => value).filter((value) => value !== null);
  const ticks = niceTicks(Math.min(...values), Math.max(...values), min, max);
  const [low, high] = [ticks[0], ticks.at(-1)];
  const right = width - MARGIN.right;
  const bottom = HEIGHT - MARGIN.bottom;
  const step = points.length > 1 ? (right - MARGIN.left) / (points.length - 1) : 0;
  const x = (i) => (points.length > 1 ? MARGIN.left + i * step : (MARGIN.left + right) / 2);
  const y = (value) => bottom - ((value - low) / (high - low)) * (bottom - MARGIN.top);

  const chart = svg("svg", { width, height: HEIGHT, "aria-hidden": "true" });
  for (const tick of ticks) {
    chart.append(
      svg("line", { class: "grid", x1: MARGIN.left, x2: right, y1: y(tick), y2: y(tick) }),
      svg("text", { x: MARGIN.left - 8, y: y(tick) + 4, "text-anchor": "end" }, format(tick)));
  }
  // Counted back from the latest period, which should always be labelled.
  const every = Math.max(1, Math.ceil(LABEL_WIDTH / (step || LABEL_WIDTH)));
  points.forEach(({ label }, i) => {
    if ((points.length - 1 - i) % every === 0) {
      chart.append(svg("text", { x: x(i), y: HEIGHT - 6, "text-anchor": "middle" }, label));
    }
  });

  let path = "";
  points.forEach(({ value }, i) => {
    if (value === null) return;
    path += `${i > 0 && points[i - 1].value !== null ? "L" : "M"}${x(i)} ${y(value)}`;
  });
  const crosshair = svg("line", { class: "crosshair", y1: MARGIN.top, y2: bottom, visibility: "hidden" });
  chart.append(crosshair, svg("path", { class: "line", d: path }));
  points.forEach(({ value, solid }, i) => {
    if (value === null) return;
    chart.append(svg("circle", { class: solid ? "dot" : "dot hollow", cx: x(i), cy: y(value), r: DOT }));
  });
  const last = points.at(-1);
  if (last.value !== null) {
    chart.append(svg("text", { class: "latest", x: x(points.length - 1) + 10, y: y(last.value) + 4 },
      format(last.value)));
  }

  const tip = el("div", { className: "tip", hidden: true });
  let current = points.length - 1;
  const show = (i) => {
    current = Math.max(0, Math.min(points.length - 1, i));
    const { label, value, detail } = points[current];
    crosshair.setAttribute("x1", x(current));
    crosshair.setAttribute("x2", x(current));
    crosshair.setAttribute("visibility", "visible");
    tip.replaceChildren(el("strong", {}, value === null ? "No games" : format(value)), ` ${label}`,
      ...(detail ? [`, ${detail}`] : []));
    tip.style.left = `clamp(80px, ${x(current)}px, calc(100% - 80px))`;
    tip.hidden = false;
  };
  const hide = () => {
    crosshair.setAttribute("visibility", "hidden");
    tip.hidden = true;
  };
  plot.onpointermove = ({ clientX }) =>
    show(step ? Math.round((clientX - plot.getBoundingClientRect().left - MARGIN.left) / step) : 0);
  plot.onfocus = () => show(current);
  plot.onpointerleave = plot.onblur = hide;
  plot.onkeydown = (event) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!move) return;
    event.preventDefault();
    show(current + move);
  };
  plot.replaceChildren(chart, tip);
}

/** Three to six round numbers that enclose the values. */
function niceTicks(lowest, highest, min, max) {
  const span = Math.max(highest - lowest, 1);
  const power = 10 ** Math.floor(Math.log10(span / 3));
  const step = [1, 2, 5, 10].map((factor) => factor * power).find((size) => span / size <= 4);
  let first = Math.max(min, Math.floor(lowest / step) * step);
  let last = Math.min(max, Math.ceil(highest / step) * step);
  if (last - first < 2 * step) {
    first = Math.max(min, first - step);
    last = Math.min(max, last + step);
  }
  const count = Math.round((last - first) / step);
  return Array.from({ length: count + 1 }, (_, i) => first + i * step);
}
