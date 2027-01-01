// Whether cinematics may play. The controller and the controls both go by this, so they
// can't disagree.
// `state` is { is3D, settings }.

export const SPECIAL = ["great", "brilliant"];

export const canPlayCinematics = ({ is3D, settings }) => is3D && settings.enabled;

/** Whether the 2D board may turn to 3D for a cinematic. That is a lot of motion. */
export const canVisit = ({ settings }, classification) =>
  settings.from2D && !settings.reducedMotion && canPlaySpecial({ is3D: true, settings }, classification);

/** Great and brilliant moves can also be switched off one by one. */
export const canPlaySpecial = (state, classification) =>
  canPlayCinematics(state) && SPECIAL.includes(classification) && state.settings[classification];
