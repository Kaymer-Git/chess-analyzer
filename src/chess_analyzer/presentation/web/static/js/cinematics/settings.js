// The player's animation settings, saved in the browser. They are kept in 2D too, where
// nothing plays (see rules.js).
import { Store } from "../store.js";

const STORAGE_KEY = "animations";
/** How strong effects are, compared to how they were designed. */
export const INTENSITIES = { low: 0.6, medium: 1, high: 1.5 };

const prefersReducedMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Reduced motion follows the device until the player decides otherwise. */
export const defaultSettings = () => ({
  enabled: true, great: true, brilliant: true, from2D: true, intensity: "medium", camera: true, sound: true,
  reducedMotion: prefersReducedMotion(),
});

export function cleanSettings(saved) {
  const settings = defaultSettings();
  for (const [name, standard] of Object.entries(settings)) {
    if (typeof saved?.[name] === typeof standard) settings[name] = saved[name];
  }
  // It used to be a number.
  if (typeof saved?.intensity === "number") settings.intensity = saved.intensity < 0.8 ? "low" : saved.intensity > 1.2 ? "high" : "medium";
  if (!Object.hasOwn(INTENSITIES, settings.intensity)) settings.intensity = "medium";
  return settings;
}

export function loadSettings(storage = localStorage) {
  try {
    return cleanSettings(JSON.parse(storage.getItem(STORAGE_KEY)));
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(settings, storage = localStorage) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage is full or blocked. The settings still apply until the page is closed.
  }
}

export const animationSettings = () => new Store(loadSettings(), saveSettings);
