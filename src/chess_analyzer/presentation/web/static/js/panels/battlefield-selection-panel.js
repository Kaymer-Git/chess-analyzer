// The section for choosing a battlefield and armies. Changes only show in its own preview
// until they are applied. The preview is in 3D, also while the main board is in 2D.
import { el } from "../dom.js";
import { ARMIES, findArmy, pieceImage } from "../battlefield/armies/index.js";
import { Battlefield } from "../battlefield/battlefield.js";
import { ENVIRONMENTS, findEnvironment } from "../battlefield/environments/index.js";
import { PRESETS } from "../battlefield/loadout.js";
import { applyEnvironment } from "../battlefield/renderers/flat-environment.js";
import { ViewMode } from "../view-mode.js";

const $ = (id) => document.getElementById(id);
const PARTS = ["environment", "white", "black"];
const KINDS = [
  { id: "presets", label: "Matching sets", render: presetCards },
  { id: "environment", label: "Battlefield", render: environmentCards },
  { id: "white", label: "White army", render: (draft) => armyCards(draft, "white") },
  { id: "black", label: "Black army", render: (draft) => armyCards(draft, "black") },
];

export class BattlefieldSelectionPanel {
  constructor({ loadout, viewMode }) {
    Object.assign(this, { loadout, viewMode, draft: loadout.value, kind: KINDS[0] });
    $("battlefield-kinds").append(...KINDS.map((kind) => {
      const button = el("button", { type: "button", onclick: () => this.show(kind) }, kind.label);
      button.dataset.kind = kind.id;
      return button;
    }));
    $("battlefield-apply").addEventListener("click", () => loadout.change(pick(this.draft)));
    $("battlefield-undo").addEventListener("click", () => this.change(pick(loadout.value)));
    loadout.subscribe((value) => this.change(pick(value)));
    viewMode.subscribe(() => this.update());
  }

  /** Previews are of the position that is on the board. */
  open(scene) {
    if (!this.preview) {
      this.preview = new Battlefield({ container: $("preview"), board: $("preview-board") }, this.draft,
        { viewMode: new ViewMode(this.viewMode.unavailable ? "2d" : "3d") });
      this.show(this.kind);
    }
    this.preview.draw(scene);
  }

  show(kind) {
    this.kind = kind;
    for (const button of $("battlefield-kinds").children) {
      button.setAttribute("aria-pressed", String(button.dataset.kind === kind.id));
    }
    const cards = kind.render(this.draft).map(({ label, note, picture, choice }) => {
      const card = el("button", { type: "button", className: "card" }, picture,
        el("strong", {}, label), el("span", { className: "soft" }, note));
      card.choice = choice;
      card.addEventListener("click", () => this.change(choice));
      return card;
    });
    $("battlefield-cards").replaceChildren(...cards);
    $("battlefield-cards").scrollTop = 0;
    this.update();
  }

  change(choice) {
    this.draft = { ...this.draft, ...choice };
    this.preview?.use(this.draft);
    this.update();
  }

  update() {
    const { environment, white, black } = this.draft;
    const armies = white === black ? findArmy(white).name : `${findArmy(white).name} against ${findArmy(black).name}`;
    $("preview-caption").textContent = `${findEnvironment(environment).name}: ${armies}`;
    const applied = PARTS.every((part) => this.draft[part] === this.loadout.value[part]);
    $("battlefield-apply").disabled = $("battlefield-undo").disabled = applied;
    $("battlefield-apply").textContent = applied ? "Applied" : "Apply";
    for (const card of $("battlefield-cards").children) {
      const chosen = Object.entries(card.choice).every(([key, value]) => this.draft[key] === value);
      card.setAttribute("aria-pressed", String(chosen));
    }
    $("battlefield-2d-note").hidden = this.viewMode.is3D;
    $("battlefield-2d-note").textContent = this.viewMode.unavailable
      ? "3D doesn't work in this browser. Your choice is shown on the 2D board."
      : "The battlefield appears when you switch to 3D. Until then, the 2D board shows a flat version of your choice.";
  }
}

const pick = (loadout) => Object.fromEntries(PARTS.map((part) => [part, loadout[part]]));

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
