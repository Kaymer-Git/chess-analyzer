// The player's animation settings, saved in the browser.

const STORAGE_KEY = "animations";
export const INTENSITY = { min: 0.4, max: 1.6 };

const prefersReducedMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Reduced motion follows the device until the player decides otherwise. */
export const defaultSettings = () => ({
  enabled: true, sound: true, camera: true, intensity: 1, reducedMotion: prefersReducedMotion(),
});

export function cleanSettings(saved) {
  const settings = defaultSettings();
  for (const [name, standard] of Object.entries(settings)) {
    if (typeof saved?.[name] === typeof standard) settings[name] = saved[name];
  }
  const { min, max } = INTENSITY;
  settings.intensity = Math.min(max, Math.max(min, settings.intensity || 1));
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
