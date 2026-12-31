// Mouse, trackpad and touch on the 3D board.
//   drag                        look around
//   wheel, pinch                zoom, towards the pointer
//   right or Shift drag, two fingers   move over the board
//   double-click                back to the whole board
const SPEED = { turn: 0.008, tilt: 0.006, wheel: 0.0016, pinch: 0.011 };
const LINE = 16; // pixels, for mice that report lines
const RUN_ON = 0.3; // seconds in which a wheel that zoomed out doesn't go on to scroll the page

/**
 * `view` is changed, and `onChange` called after it. `placeAt(x, y)` finds the place on the board
 * under a point of the canvas, `squareSize()` is how many pixels a square takes, and `turn()`
 * from which side the board is seen.
 */
export function listenToView(canvas, view, { placeAt, squareSize, turn, onChange, canZoom }) {
  const fingers = new Map(); // where each pointer that is down was last
  let zoomedOut = -Infinity;

  const pan = (dx, dy) => {
    const size = squareSize();
    const [right, back] = [-dx / size, -dy / size / Math.max(0.35, Math.sin(view.elevation))];
    const [cos, sin] = [Math.cos(turn()), Math.sin(turn())];
    view.pan(right * cos + back * sin, back * cos - right * sin);
  };
  canvas.addEventListener("pointerdown", (event) => {
    canvas.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, { x: event.offsetX, y: event.offsetY });
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    canvas.addEventListener(type, (event) => fingers.delete(event.pointerId));
  }
  canvas.addEventListener("pointermove", (event) => {
    const last = fingers.get(event.pointerId);
    if (!last) return;
    const now = { x: event.offsetX, y: event.offsetY };
    const [dx, dy] = [now.x - last.x, now.y - last.y];
    fingers.set(event.pointerId, now);
    const other = [...fingers].find(([id]) => id !== event.pointerId)?.[1];
    if (other && canZoom) {
      const spread = (point) => Math.hypot(point.x - other.x, point.y - other.y) || 1;
      view.zoom(spread(now) / spread(last), placeAt((now.x + other.x) / 2, (now.y + other.y) / 2));
      pan(dx / 2, dy / 2); // the middle moves half as far as the finger
    } else if (canZoom && (event.shiftKey || event.buttons & 2)) {
      pan(dx, dy);
    } else {
      view.orbit(-dx * SPEED.turn, dy * SPEED.tilt);
    }
    onChange();
  });
  canvas.addEventListener("dblclick", () => {
    view.reset();
    onChange();
  });
  if (canZoom) {
    canvas.addEventListener("contextmenu", (event) => event.preventDefault());
    canvas.addEventListener("wheel", (event) => {
      const now = event.timeStamp / 1000;
      if (event.deltaY > 0 && !view.zoomed) {
        if (now - zoomedOut < RUN_ON) {
          zoomedOut = now;
          event.preventDefault();
        }
        return; // the whole board is in view already, so the page scrolls
      }
      event.preventDefault();
      zoomedOut = now;
      const pixels = event.deltaY * (event.deltaMode ? LINE : 1);
      // Browsers report a pinch on a trackpad as a wheel with Ctrl.
      view.zoom(Math.exp(-pixels * (event.ctrlKey ? SPEED.pinch : SPEED.wheel)), placeAt(event.offsetX, event.offsetY));
      onChange();
    }, { passive: false });
  }
  canvas.style.touchAction = touchActionFor(view);
}

/** Over the whole board a swipe up or down scrolls the page. Up close it moves the view. */
export const touchActionFor = (view) => (view.zoomed ? "none" : "pan-y");
