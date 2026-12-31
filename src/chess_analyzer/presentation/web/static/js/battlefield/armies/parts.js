// Shapes that several armies share. Each rank keeps its own outline in every army, so
// that players can tell pieces apart whatever the theme:
//   pawn    small soldier          knight  horse's head
//   bishop  robed figure, staff    rook    fortified building
//   queen   slim, wide crown       king    broadest and tallest, high crown

export const plinth = '<path class="s" d="M11.5 40.5h22V38l-2.5-2.8H14L11.5 38z"/>';
export const widePlinth = '<path class="s" d="M9.5 40.5h26V38L33 35.2H12L9.5 38z"/>';

export const soldier = '<path class="f" d="M14 35.2c0-6.5 3-9.8 8.5-9.8s8.5 3.3 8.5 9.8z"/>'
  + '<circle class="f" cx="22.5" cy="20.5" r="5.2"/>';
export const robe = '<path class="f" d="M12 35.2c.3-8 3.5-12.6 9-12.6s8.7 4.6 9 12.6z"/>'
  + '<circle class="f" cx="21" cy="18" r="5"/>';
export const gown = '<path class="f" d="M12.5 35.2c1.5-4.5 6-6 6-12h8c0 6 4.5 7.5 6 12z"/>'
  + '<circle class="f" cx="22.5" cy="18.5" r="5"/>';
export const mantle = '<path class="f" d="M10 35.2c0-8 4.5-11.7 12.5-11.7S35 27.2 35 35.2z"/>'
  + '<circle class="f" cx="22.5" cy="18.5" r="5.8"/>';

export const eyes = (y, spread = 2.2, x = 22.5) =>
  `<circle class="d" cx="${x - spread}" cy="${y}" r=".9"/><circle class="d" cx="${x + spread}" cy="${y}" r=".9"/>`;

/** A horse's head facing left. Armies add their own mane and armour. */
export const horse = '<path class="f" d="M13 35.2c.5-7.5 6-9 6.5-14-2 1.8-4.5 1.8-6 4-1.4 2-4.2 1.8-5-.4'
  + '-.8-2.4 1.6-4.6 3.2-7.6 1.5-3.6 4-6.7 7.6-8l1-4.2 3.6 3.2c7.3 1.6 10 8.5 9.7 15.8-.2 4.5-.9 7.5-.2 11.2z"/>';
export const horseFace = '<circle class="d" cx="17.7" cy="15" r="1.2"/><circle class="d" cx="10.6" cy="23.6" r=".8"/>';
