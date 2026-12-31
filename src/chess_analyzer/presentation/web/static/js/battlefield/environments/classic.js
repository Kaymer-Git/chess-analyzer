export default {
  id: "classic",
  name: "Classic",
  description: "A plain board without scenery",
  board: {
    light: { color: "#ecead8", text: "#56733f" },
    dark: { color: "#7a9a5e", text: "#f3f2e6" },
  },
  marks: { lastMove: "#ffd600", arrow: "#0aac23" },
  armies: ["classic", "medieval", "rome", "japan", "china", "egypt", "fantasy"],
};
