const LETTERS = { white: "w", black: "b" };

export default {
  id: "classic",
  name: "Classic",
  description: "The familiar tournament pieces",
  imageUrl: (side, type) => `/pieces/${LETTERS[side]}${type}.svg`, // drawn by the server
};
