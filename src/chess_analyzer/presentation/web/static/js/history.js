// The list of saved reviews. Each one is a link, so the browser's own
// navigation (back, open in new tab, bookmarks) works.
import { el } from "./dom.js";

const PREFIX = "#review/";

export const reviewLink = (id) => PREFIX + id;

/** The review the address bar points to, or null. */
export function linkedReview() {
  const id = location.hash.startsWith(PREFIX) ? location.hash.slice(PREFIX.length) : "";
  return /^\d+$/.test(id) ? Number(id) : null;
}

export function renderHistory(list, reviews, onDelete) {
  list.replaceChildren(...reviews.map((review) => {
    const { White = "?", Black = "?", Result = "*" } = review.headers;
    const title = `${White} vs ${Black}`;
    const link = el("a", { href: reviewLink(review.id) },
      el("span", {}, `${title} (${Result})`),
      el("span", { className: "soft" }, describe(review)));
    const remove = el("button", { type: "button", title: "Delete", ariaLabel: `Delete ${title}` }, "✕");
    remove.addEventListener("click", () => onDelete(review.id, title));
    return el("li", {}, link, remove);
  }));
  markCurrent(list);
}

export function markCurrent(list) {
  for (const link of list.querySelectorAll("a")) {
    if (link.hash === location.hash) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
}

function describe({ ply_count, settings, created_at }) {
  const moves = Math.ceil(ply_count / 2);
  const when = new Date(created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  return `${moves} ${moves === 1 ? "move" : "moves"}, depth ${settings.depth}, ${when}`;
}
