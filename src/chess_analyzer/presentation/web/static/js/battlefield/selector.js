// The menu for choosing a battlefield and armies. Changes only show in its own preview
// until they are applied.
import { el } from "../dom.js";
import { ARMIES, findArmy, pieceImage } from "./armies/index.js";
import { Battlefield } from "./battlefield.js";
import { ENVIRONMENTS, findEnvironment } from "./environments/index.js";
import { PRESETS } from "./loadout.js";
import { applyEnvironment } from "./renderers/flat-environment.js";

const $ = (id) => document.getElementById(id);
const viewInputs = () => document.querySelectorAll("input[name=battlefield-view]");
const TABS = [
  { id: "presets", label: "Matching sets", render: presetCards },
  { id: "environment", label: "Battlefield", render: environmentCards },
  { id: "white", label: "White army", render: (draft) => armyCards(draft, "white") },
  { id: "black", label: "Black army", render: (draft) => armyCards(draft, "black") },
];

export class BattlefieldSelector {
  /** `onApply` receives the new loadout. */
  constructor(onApply) {
    this.dialog = $("battlefield-dialog");
    this.onApply = onApply;
    this.tab = TABS[0];
    $("battlefield-tabs").append(...TABS.map((tab) => {
      const button = el("button", { type: "button", onclick: () => this.open(tab) }, tab.label);
      button.dataset.tab = tab.id;
      return button;
    }));
    for (const input of viewInputs()) input.addEventListener("change", () => this.change({ view: input.value }));
    $("battlefield-cancel").addEventListener("click", () => this.dialog.close());
    $("battlefield-apply").addEventListener("click", () => {
      this.onApply(this.draft);
      this.dialog.close();
    });
    this.dialog.addEventListener("click", (event) => {
      if (event.target === this.dialog) this.dialog.close(); // outside the menu
    });
  }

  /** Previews are of the position that is on the board. */
  show(loadout, scene) {
    this.draft = { ...loadout };
    this.preview ??= new Battlefield({ container: $("preview"), board: $("preview-board") }, this.draft,
      { onFallback: () => { $("no-3d").hidden = false; } });
    this.preview.draw(scene);
    for (const input of viewInputs()) input.checked = input.value === loadout.view;
    this.change({});
    this.open(this.tab);
    this.dialog.showModal();
  }

  open(tab) {
    this.tab = tab;
    for (const button of $("battlefield-tabs").children) {
      button.setAttribute("aria-pressed", String(button.dataset.tab === tab.id));
    }
    const cards = tab.render(this.draft).map(({ label, note, picture, choice }) => {
      const card = el("button", { type: "button", className: "card" }, picture,
        el("strong", {}, label), el("span", { className: "soft" }, note));
      card.choice = choice;
      card.addEventListener("click", () => this.change(choice));
      return card;
    });
    $("battlefield-cards").replaceChildren(...cards);
    $("battlefield-cards").scrollTop = 0;
    this.markChosen();
  }

  change(choice) {
    this.draft = { ...this.draft, ...choice };
    this.preview.use(this.draft);
    const { environment, white, black } = this.draft;
    const armies = white === black ? findArmy(white).name : `${findArmy(white).name} against ${findArmy(black).name}`;
    $("preview-caption").textContent = `${findEnvironment(environment).name}: ${armies}`;
    this.markChosen();
  }

  markChosen() {
    for (const card of $("battlefield-cards").children) {
      const chosen = Object.entries(card.choice).every(([key, value]) => this.draft[key] === value);
      card.setAttribute("aria-pressed", String(chosen));
    }
  }
}

function presetCards() {
  return PRESETS.map((choice) => {
    const environment = findEnvironment(choice.environment);
    return {
      label: environment.name, note: findArmy(choice.white).name, choice,
      picture: landscape(environment, findArmy(choice.white), findArmy(choice.black)),
    };
  });
}

function environmentCards(draft) {
  return ENVIRONMENTS.map((environment) => ({
    label: environment.name, note: environment.description, choice: { environment: environment.id },
    picture: landscape(environment, findArmy(draft.white), findArmy(draft.black)),
  }));
}

/** Armies that suit the chosen battlefield come first. */
function armyCards(draft, side) {
  const suited = findEnvironment(draft.environment).armies;
  const place = ({ id }) => (suited.includes(id) ? suited.indexOf(id) : suited.length);
  return [...ARMIES].sort((a, b) => place(a) - place(b)).map((army) => ({
    label: army.name, choice: { [side]: army.id },
    note: suited[0] === army.id ? `Matches this battlefield. ${army.description}` : army.description,
    picture: lineUp(findEnvironment(draft.environment), army, side),
  }));
}

function landscape(environment, white, black) {
  const picture = thumbnail(environment, "landscape");
  picture.append(...["K", "N", "N", "K"].map((type, i) =>
    square(i, i < 2 ? pieceImage(white, "white", type) : pieceImage(black, "black", type))));
  return picture;
}

function lineUp(environment, army, side) {
  const picture = thumbnail(environment, "line-up");
  picture.append(...[..."KQRBNP"].map((type, i) => square(i, pieceImage(army, side, type))));
  return picture;
}

function thumbnail(environment, className) {
  const node = el("span", { className: `thumbnail ${className}` });
  applyEnvironment(node, environment);
  return node;
}

function square(index, src) {
  const node = el("span", { className: index % 2 ? "square dark" : "square" }, el("img", { src, alt: "" }));
  node.style.setProperty("--part-x", index % 4);
  node.style.setProperty("--part-y", 0);
  return node;
}
