// How each army's soldiers are equipped as 3D miniatures. The names refer to the parts in
// renderers/three/equipment.js; colours come from the army's own palettes.
//
// body: armor, robe, gown or royal. right and left are what the hands hold.

export const MINIATURES = {
  medieval: {
    skin: "#d9a784", rook: "keep",
    P: { body: "armor", head: "kettle", right: "spear", left: "heater" },
    N: { body: "armor", head: "greatHelm", right: "sword", left: "heater" },
    B: { body: "robe", head: "mitre", right: "crozier" },
    Q: { body: "gown", head: "crown", right: "scepter" },
    K: { body: "royal", head: "highCrown", right: "sword", beard: true },
  },
  rome: {
    skin: "#cf9a72", rook: "arch",
    P: { body: "armor", head: "galea", right: "gladius", left: "scutum" },
    N: { body: "armor", head: "galea", right: "gladius", left: "round" },
    B: { body: "robe", head: "veil", right: "crozier" },
    Q: { body: "gown", head: "radiate", right: "scepter" },
    K: { body: "royal", head: "greatCrest", right: "gladius" },
  },
  japan: {
    skin: "#e0b48e", rook: "pagoda",
    P: { body: "armor", head: "jingasa", right: "spear" },
    N: { body: "armor", head: "kabuto", right: "katana" },
    B: { body: "robe", head: "jingasa", right: "ringStaff" },
    Q: { body: "gown", head: "hairpins", right: "fan" },
    K: { body: "royal", head: "greatKabuto", right: "katana" },
  },
  china: {
    skin: "#e2b68c", rook: "gatehouse",
    P: { body: "armor", head: "plumedHelm", right: "glaive", left: "round" },
    N: { body: "armor", head: "plumedHelm", right: "glaive" },
    B: { body: "robe", head: "scholar", right: "lanternStaff", beard: true },
    Q: { body: "gown", head: "phoenix", right: "fan" },
    K: { body: "royal", head: "beaded", right: "jian", beard: true },
  },
  egypt: {
    skin: "#a8714a", rook: "pylon",
    P: { body: "armor", head: "nemes", right: "spear", left: "hide" },
    N: { body: "armor", head: "nemes", right: "khopesh", left: "round" },
    B: { body: "robe", head: "jackal", right: "ankhStaff" },
    Q: { body: "gown", head: "tallCap", right: "scepter" },
    K: { body: "royal", head: "pharaoh", right: "khopesh", beard: true },
  },
  fantasy: {
    skin: "#8f86a8", rook: "spire",
    P: { body: "armor", head: "imp", right: "axe", left: "round" },
    N: { body: "armor", head: "horned", right: "sword" },
    B: { body: "robe", head: "hood", right: "orbStaff" },
    Q: { body: "gown", head: "radiate", right: "orbStaff" },
    K: { body: "royal", head: "greatHorned", right: "axe" },
  },
};
