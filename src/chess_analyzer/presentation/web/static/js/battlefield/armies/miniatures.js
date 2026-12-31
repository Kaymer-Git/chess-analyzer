// The paint for each army's 3D miniatures, as plain data. The models themselves are in
// assets/armies and are made by tools/miniatures.
//
// Every surface of a model names one of these colours. The colours are muted, as pigments
// are: light and materials do the rest.

/** In the order in which the models refer to them. */
export const COLORS = [
  "main", "shade", "accent", "line", "skin", "iron", "gilt", "hide", "timber", "locks",
  "white", "dark", "horse", "rock", "earth", "glow", "grass", "masonry", "masonry2",
];

const COMMON = {
  iron: "#b9bcbf", gilt: "#c99b4e", hide: "#5b3a22", timber: "#5d4027", white: "#cfc6b2", dark: "#1b1917",
  rock: "#8d8373", earth: "#6d563d", grass: "#6d7438", glow: "#8fd3e6",
};
const LIGHT = { ...COMMON, horse: "#8a8378", masonry: "#b9ad95", masonry2: "#958a74" };
const DARK = { ...COMMON, iron: "#7c8087", white: "#a99f8c", horse: "#2f2019", masonry: "#57534f", masonry2: "#413e3c", rock: "#6b665f", glow: "#ffa24a" };

export const PAINTS = {
  medieval: {
    white: { ...LIGHT, main: "#cdc4ae", shade: "#a49a82", accent: "#8c2323", line: "#4b3a2a", skin: "#c08a68", locks: "#6b4a2c" },
    black: { ...DARK, main: "#2b2f3a", shade: "#1f2129", accent: "#a87f35", line: "#1a1613", skin: "#a9775a", locks: "#231a14" },
  },
  rome: {
    white: { ...LIGHT, earth: "#8d7250", main: "#cfc3a8", shade: "#ab9468", accent: "#92261f", line: "#4d3422", skin: "#b98260", locks: "#3b2819", masonry: "#c4b79e", masonry2: "#a29478" },
    black: { ...DARK, main: "#571c1b", shade: "#381413", accent: "#b48a3c", line: "#20120e", skin: "#a06d4e", locks: "#1c1410", masonry: "#6b4c3f", masonry2: "#4d372f" },
  },
  japan: {
    white: { ...LIGHT, main: "#cbbfa9", shade: "#a5937b", accent: "#9b2a26", line: "#3d2c26", skin: "#c9977a", locks: "#1c1614", horse: "#a99e90" },
    black: { ...DARK, main: "#24243a", shade: "#191927", accent: "#b1832f", line: "#0f0e14", skin: "#b48265", locks: "#141110", horse: "#1d1613" },
  },
  china: {
    white: { ...LIGHT, main: "#c9c3a6", shade: "#94a07a", accent: "#9a2b24", line: "#33372a", skin: "#c79472", locks: "#201a16", horse: "#b5aca0" },
    black: { ...DARK, main: "#1d423c", shade: "#15302c", accent: "#b98f38", line: "#0e1b19", skin: "#b07e5e", locks: "#15110f" },
  },
  egypt: {
    white: { ...LIGHT, main: "#c7ad72", shade: "#a68851", accent: "#2c566f", earth: "#a5814f", line: "#5b4425", skin: "#94603f", locks: "#1a1412", masonry: "#c2a673", masonry2: "#a3854f" },
    black: { ...DARK, earth: "#a5814f", main: "#1f3454", shade: "#16243a", accent: "#b88a30", line: "#131823", skin: "#704327", locks: "#120e0c", masonry: "#6d5a3f", masonry2: "#52432f", white: "#8f8876" },
  },
  fantasy: {
    white: { ...LIGHT, main: "#b9b4c4", shade: "#8b84a0", accent: "#2f7f8b", line: "#3a3448", skin: "#b39a90", locks: "#c9c3b8", masonry: "#a19dab", masonry2: "#7f7a8c", horse: "#bdb7b4" },
    black: { ...DARK, main: "#2c1d3b", shade: "#1f1529", accent: "#9c3a1c", line: "#120c18", skin: "#87766f", locks: "#3a3034", masonry: "#3c3742", masonry2: "#2a2630", iron: "#62646e" },
  },
  classic: {
    white: { ...LIGHT, main: "#c79a62" },
    black: { ...DARK, main: "#3b2218" },
  },
};
