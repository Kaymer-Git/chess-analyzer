// What a player has chosen: a battlefield and an army for each side.
import { findArmy } from "./armies/index.js";
import { Store } from "../store.js";
import { ENVIRONMENTS, findEnvironment } from "./environments/index.js";

const STORAGE_KEY = "battlefield";
/** `tilted` is about the 2D board. */
export const DEFAULT_LOADOUT = { environment: "medieval", white: "medieval", black: "medieval", tilted: false };

/** The consistent set for a battlefield: its own army on both sides. */
export const matchingLoadout = ({ id, armies }) => ({ environment: id, white: armies[0], black: armies[0] });
export const PRESETS = ENVIRONMENTS.map(matchingLoadout);

/** Look up the ids. Anything missing or no longer available becomes the default. */
export function resolveTheme(loadout) {
  const { environment, white, black, tilted } = cleanLoadout(loadout);
  return { environment: findEnvironment(environment), armies: { white: findArmy(white), black: findArmy(black) }, tilted };
}

export function cleanLoadout(loadout) {
  const { environment, white, black, view, tilted } = loadout ?? {};
  return {
    environment: findEnvironment(environment) ? environment : DEFAULT_LOADOUT.environment,
    white: findArmy(white) ? white : DEFAULT_LOADOUT.white,
    black: findArmy(black) ? black : DEFAULT_LOADOUT.black,
    tilted: tilted === true || view === "tilted", // as it was saved at one time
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

export const chosenLoadout = () => new Store(loadLoadout(), saveLoadout);
