// What a player has chosen: a battlefield, an army for each side and a way to view them.
import { findArmy } from "./armies/index.js";
import { ENVIRONMENTS, findEnvironment } from "./environments/index.js";

const STORAGE_KEY = "battlefield";
export const VIEWS = ["3d", "tilted", "flat"];
export const DEFAULT_LOADOUT = { environment: "medieval", white: "medieval", black: "medieval", view: "3d" };

/** The consistent set for a battlefield: its own army on both sides. */
export const matchingLoadout = ({ id, armies }) => ({ environment: id, white: armies[0], black: armies[0] });
export const PRESETS = ENVIRONMENTS.map(matchingLoadout);

/** Look up the ids. Anything missing or no longer available becomes the default. */
export function resolveTheme(loadout) {
  const { environment, white, black, view } = cleanLoadout(loadout);
  return { environment: findEnvironment(environment), armies: { white: findArmy(white), black: findArmy(black) }, tilted: view === "tilted" };
}

export function cleanLoadout(loadout) {
  const { environment, white, black, view, tilted } = loadout ?? {};
  return {
    environment: findEnvironment(environment) ? environment : DEFAULT_LOADOUT.environment,
    white: findArmy(white) ? white : DEFAULT_LOADOUT.white,
    black: findArmy(black) ? black : DEFAULT_LOADOUT.black,
    // Earlier versions had no 3D and saved whether the board was tilted.
    view: VIEWS.includes(view) ? view : tilted === true ? "tilted" : DEFAULT_LOADOUT.view,
  };
}

export function loadLoadout(storage = localStorage) {
  try {
    return cleanLoadout(JSON.parse(storage.getItem(STORAGE_KEY)));
  } catch {
    return { ...DEFAULT_LOADOUT };
  }
}

export function saveLoadout(loadout, storage = localStorage) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(cleanLoadout(loadout)));
  } catch {
    // Storage is full or blocked. The choice still applies until the page is closed.
  }
}
