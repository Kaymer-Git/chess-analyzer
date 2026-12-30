// The "Progress" section of the Insights page.
import { el } from "./dom.js";
import { lineChart } from "./line-chart.js";

const PERIODS = {
  months: { label: "By month", heading: "Month", format: { month: "short", year: "numeric" } },
  weeks: { label: "By week", heading: "Week of", format: { day: "numeric", month: "short" } },
};
const oneDecimal = (value) => value.toFixed(1);
const wholePercent = (value) => `${Number(value.toFixed(1))}%`;

let chosen = null; // remembered while ticking names redraws the page

/** `makeTable` takes headings and rows, so tables look the same across the page. */
export function progressSection(progress, makeTable) {
  const missing = progress.undated
    ? el("p", { className: "soft" }, `${count(progress.undated, "game")} left out: no exact date.`) : "";
  if (!progress.months.length) {
    return [el("p", { className: "soft" }, "None of these games has an exact date, so there is no timeline.")];
  }
  const content = el("div");
  const select = (key) => {
    chosen = key;
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.value === key));
    content.replaceChildren(...view(progress[key], PERIODS[key], makeTable));
  };
  const buttons = Object.entries(PERIODS).map(([key, { label }]) =>
    el("button", { type: "button", value: key, onclick: () => select(key) }, label));
  // One month is only a dot, so start with weeks until there is more.
  select(chosen ?? (progress.months.length > 1 ? "months" : "weeks"));
  return [el("div", { className: "actions toggle" }, ...buttons), content, missing];
}

function view(periods, { heading, format }, makeTable) {
  const name = ({ start }) =>
    new Date(`${start}T00:00Z`).toLocaleDateString(undefined, { ...format, timeZone: "UTC" });
  const points = (key) => periods.map((period) => ({
    label: name(period),
    value: period[key],
    solid: period.enough_games,
    detail: period.games ? count(period.games, "game") : "",
  }));
  const show = (value, text) => (value === null ? "–" : text(value));
  const sparse = periods.some(({ games, enough_games }) => games && !enough_games);
  return [
    lineChart({ title: "Accuracy (higher is better)", points: points("accuracy"), format: wholePercent, min: 0, max: 100 }),
    lineChart({
      title: "Mistakes and blunders per 100 moves (lower is better)",
      points: points("errors_per_100_moves"), format: (value) => String(Number(oneDecimal(value))), min: 0, max: 100,
    }),
    sparse ? el("p", { className: "soft" }, "Hollow dots have few games, so don't read much into them.") : "",
    el("details", {}, el("summary", {}, "Show as a table"),
      makeTable([heading, "Games", "Accuracy", "Mistakes and blunders per 100 moves"],
        periods.map((period) => [name(period), period.games,
          show(period.accuracy, (value) => `${oneDecimal(value)}%`), show(period.errors_per_100_moves, oneDecimal)]))),
  ];
}

const count = (number, noun) => `${number} ${noun}${number === 1 ? "" : "s"}`;
