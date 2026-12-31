// Where the user looks at the board from: around it, up and down, closer and further away.
// Only numbers, so that it can be tested without drawing. Distances are in squares.
export const VIEW = { elevation: 0.86, distance: 15.2, height: -0.1 };
export const LIMITS = { elevation: [0.2, 1.5], distance: [3.2, VIEW.distance] };
const CLOSE_HEIGHT = 0.5; // up close the view is on the figures, not on the board under them
const REACH = 4.2; // how far from the middle of the board one can look
const EASE = 0.09; // seconds in which most of the way to a new distance is done
const DONE = 0.002;

const clamp = (value, [low, high]) => Math.min(high, Math.max(low, value));

export class View {
  constructor() {
    this.reset();
  }

  reset() {
    Object.assign(this, { turn: 0, elevation: VIEW.elevation, distance: VIEW.distance, x: 0, z: 0 });
    this.goal = { distance: this.distance, x: 0, z: 0 };
  }

  /** From 0, the whole board, to 1, as close as possible. */
  get closeness() {
    return closenessOf(this.distance);
  }

  /** The height that is looked at. */
  get height() {
    return VIEW.height + (CLOSE_HEIGHT - VIEW.height) * this.closeness;
  }

  get zoomed() {
    return this.goal.distance < VIEW.distance;
  }

  orbit(turn, tilt) {
    this.turn += turn;
    this.elevation = clamp(this.elevation + tilt, LIMITS.elevation);
  }

  /** Come closer by a factor above 1, or back off below 1. `at` is the place { x, z } that stays where it is on the screen. */
  zoom(factor, at = this.goal) {
    const { goal } = this;
    const distance = clamp(goal.distance / factor, LIMITS.distance);
    const share = 1 - distance / goal.distance;
    this.aim(distance, goal.x + (at.x - goal.x) * share, goal.z + (at.z - goal.z) * share);
  }

  /** Move over the board, by squares. It happens at once, because it follows the pointer. */
  pan(x, z) {
    const before = this.goal;
    this.aim(before.distance, before.x + x, before.z + z);
    this.x += this.goal.x - before.x;
    this.z += this.goal.z - before.z;
  }

  /** The further away, the closer to the middle, so that the board never leaves the picture. */
  aim(distance, x, z) {
    const reach = REACH * Math.min(1, closenessOf(distance) * 1.6);
    this.goal = { distance, x: clamp(x, [-reach, reach]), z: clamp(z, [-reach, reach]) };
  }

  /** Get nearer to the goal. Returns whether there is more to do. */
  advance(seconds) {
    const { goal } = this;
    const left = Math.max(Math.abs(goal.distance - this.distance), Math.abs(goal.x - this.x), Math.abs(goal.z - this.z));
    const share = left < DONE ? 1 : 1 - Math.exp(-seconds / EASE);
    for (const key of ["distance", "x", "z"]) this[key] += (goal[key] - this[key]) * share;
    if (share === 1) Object.assign(this, goal);
    return share < 1;
  }
}

function closenessOf(distance) {
  const [nearest, furthest] = LIMITS.distance;
  return (furthest - distance) / (furthest - nearest);
}
