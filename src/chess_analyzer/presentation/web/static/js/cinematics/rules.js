// Whether cinematics may play. The controller and the controls both go by this, so they
// can't disagree.
// `state` is { is3D, settings }.

export const SPECIAL = ["great", "brilliant"];

export const canPlayCinematics = ({ is3D, settings }) => is3D && settings.enabled;

/** Great and brilliant moves can also be switched off one by one. */
export const canPlaySpecial = (state, classification) =>
  canPlayCinematics(state) && SPECIAL.includes(classification) && state.settings[classification];
