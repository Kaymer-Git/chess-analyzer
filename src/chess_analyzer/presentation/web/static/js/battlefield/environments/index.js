// Every battlefield a player can choose. To add one, write its file and list it here.
// docs/battlefields.md describes the fields. They hold no HTML or CSS, so that
// any renderer can use them.
import china from "./china.js";
import classic from "./classic.js";
import egypt from "./egypt.js";
import fantasy from "./fantasy.js";
import japan from "./japan.js";
import medieval from "./medieval.js";
import rome from "./rome.js";

export const ENVIRONMENTS = [classic, medieval, rome, japan, china, egypt, fantasy];
export const findEnvironment = (id) => ENVIRONMENTS.find((environment) => environment.id === id);
