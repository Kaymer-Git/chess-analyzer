// Every army a player can choose. To add one, write its file and list it here.
import china from "./china.js";
import classic from "./classic.js";
import egypt from "./egypt.js";
import fantasy from "./fantasy.js";
import japan from "./japan.js";
import medieval from "./medieval.js";
import rome from "./rome.js";

export { pieceImage } from "./draw.js";

export const ARMIES = [classic, medieval, rome, japan, china, egypt, fantasy];
export const findArmy = (id) => ARMIES.find((army) => army.id === id);
