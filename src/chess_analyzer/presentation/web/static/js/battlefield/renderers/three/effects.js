// The building blocks of cinematics in 3D. Each is a function that starts an effect on a stage
// and returns { update(progress, seconds), dispose() }, with progress from 0 to 1. dispose()
// puts everything back as it was, at any moment.
//
// The stage is the renderer. Which effects play when is decided in js/cinematics/.
import { ACTING } from "./acting.js";
import { LIGHTS } from "./lights.js";
import { PASSAGE } from "./passage.js";
import { SHOTS } from "./shots.js";
import { SPARKS } from "./sparks.js";

export const EFFECTS = { ...ACTING, ...LIGHTS, ...SPARKS, ...SHOTS, ...PASSAGE };
