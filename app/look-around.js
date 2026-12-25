// Looking around with the mouse. Moving it turns the view the same way: the turn gathers softly, then
// coasts to rest where it was left. Scrolling on brings the view back to the way ahead. The lake and the
// forest share one gaze, so it carries across from one to the other.

const reach = 0.17; // radians turned by moving the mouse across the whole window
const follow = 3.7; // how quickly the view catches up, per second
// The most it turns, so the edges of the woods stay out of sight.
const limit = { yaw: 0.1, pitch: 0.07 };

const goal = { yaw: 0, pitch: 0 };
const gaze = { yaw: 0, pitch: 0 };
let from = null;
let scrolled = 0;
let last = 0;

const within = (value, most) => Math.max(-most, Math.min(most, value));

function onMove(event) {
  if (event.pointerType !== "mouse") return;
  const x = event.clientX / window.innerWidth;
  const y = event.clientY / window.innerHeight;
  if (from) {
    goal.yaw = within(goal.yaw - (x - from.x) * reach, limit.yaw);
    goal.pitch = within(goal.pitch - (y - from.y) * reach, limit.pitch);
  }
  from = { x, y };
}

// Coming back in at another edge is not a sweep across the picture.
function onLeave() {
  from = null;
}

let watchers = 0;

/** Starts following the mouse; returns a function that stops. */
export function watchMouse() {
  if (watchers++ === 0) {
    scrolled = window.scrollY;
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
  }
  return () => {
    if (--watchers > 0) return;
    window.removeEventListener("pointermove", onMove);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    from = null;
  };
}

/** Turns a camera that is already facing the way ahead. */
export function lookAround(camera, amount = 1) {
  const now = performance.now();
  const step = Math.min(0.05, (now - last) / 1000);
  last = now;
  const screens = Math.abs(window.scrollY - scrolled) / window.innerHeight;
  scrolled = window.scrollY;
  const back = Math.exp(-screens * 2);
  goal.yaw *= back;
  goal.pitch *= back;
  const blend = 1 - Math.exp(-step * follow);
  gaze.yaw += (goal.yaw - gaze.yaw) * blend;
  gaze.pitch += (goal.pitch - gaze.pitch) * blend;
  camera.rotateY(gaze.yaw * amount);
  camera.rotateX(gaze.pitch * amount);
}
