// "Which names are yours?", shared by the pages about your own play.
import { listPlayers } from "./api.js";
import { el } from "./dom.js";

const STORAGE_KEY = "my-names";

/** Fill the fieldset with everyone in the saved reviews. Resolves to false if there is nobody. */
export async function setUpPlayerPicker(fieldset, onChange) {
  const players = await listPlayers();
  if (!players.length) return false;
  const remembered = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
  let chosen = players.map(({ name }) => name).filter((name) => remembered.includes(name));
  // Whoever is in most of the reviews is probably the user.
  if (!chosen.length && players[0].reviews > (players[1]?.reviews ?? 0)) chosen = [players[0].name];

  const choose = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chosenNames(fieldset)));
    onChange();
  };
  fieldset.replaceChildren(
    el("legend", {}, "Which names are yours?"),
    el("div", { className: "player-list" }, ...players.map(({ name, reviews }) => el("label", {},
      el("input", { type: "checkbox", value: name, checked: chosen.includes(name), onchange: choose }),
      ` ${name} `, el("span", { className: "soft" }, String(reviews))))));
  fieldset.hidden = false;
  return true;
}

export const chosenNames = (fieldset) =>
  [...fieldset.querySelectorAll(":checked")].map((box) => box.value);
