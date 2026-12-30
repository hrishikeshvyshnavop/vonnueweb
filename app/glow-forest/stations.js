import { heightAt, pathAt, surfaceAt } from "./valley";

// Seven places along the river where the forest is at work (works.js), one for each of the services. The view leaves the
// water for each of them in turn, comes up close, and swings over to the next, now on this bank, now on that.

const first = 78;
const apart = 6.6;
/** How many metres along the valley they take up, from the first to the last. */
export const stationsFrom = first - 3;
export const stationsTo = first + 6 * apart + 1;

// `off`: how far to the side of the river's middle. `size`: how large it stands. `back`: how far the view comes from behind rather than from the
// water. `eye` and `goal`: where the view rests and what it looks at, to the right, up, and toward the visitor, in metres. `clear`: how far
// behind and to the sides no tree may stand.
const plan = [
  { off: 3.5, size: 1, back: 0.5, eye: [1.2, 0.95, 3.9], goal: [0, 0.2, -0.5], clear: [2.6, 1.9] },
  { off: -6.2, size: 0.82, back: 0.7, eye: [0.9, 2.5, 5.2], goal: [0, 3.2, 0], clear: [1.6, 2.6] },
  { off: 3.3, size: 1, back: 0.45, eye: [-0.9, 2.5, 4.4], goal: [0, 0.6, -1.4], clear: [5.5, 2.6] },
  { off: -5.7, size: 0.6, back: 0.7, eye: [0.5, 0.75, 3.7], goal: [0, 1.6, 0], clear: [1.8, 2.4] },
  { off: 6.6, size: 1, back: 8, eye: [0.1, 1.7, 3.6], goal: [-0.2, 0.3, -2.6], clear: [14, 1.7] },
  { off: -5.0, size: 0.42, back: 0.6, eye: [0.35, 0.5, 2.15], goal: [0, 0.72, 0], clear: [1.4, 2.0] },
  { off: 5.2, size: 0.8, back: 0.7, eye: [0.6, 2.2, 6.2], goal: [0.3, 1.6, 0], clear: [3, 2.8] },
];

export const stations = plan.map(({ off, back, ...own }, index) => {
  const ahead = first + index * apart;
  const x = pathAt(ahead) + off;
  // Toward the visitor, and to the right of one who looks from there.
  const [towardX, towardZ] = [-Math.sign(off), back].map((part) => part / Math.hypot(Math.sign(off), back));
  const at = (right, toward) => [x + towardZ * right + towardX * toward, -ahead - towardX * right + towardZ * toward];
  const foot = surfaceAt(x, ahead);
  /** A place given as above, in the forest's own metres. */
  const spot = ([right, up, toward], to) => {
    const [px, pz] = at(right, toward);
    return to.set(px, foot + up, pz);
  };
  return { ...own, x, ahead, foot, at, spot, land: (px, pz) => heightAt(px, -pz), top: (px, pz) => surfaceAt(px, -pz) };
});

/** Whether a tree here would stand in one of them, or in the way of seeing it. */
export function hidesStation(x, ahead) {
  if (ahead < first - 16 || ahead > stationsTo + 16) return false;
  return stations.some(({ at, eye, clear: [behind, beside] }) => {
    if (!beside) return false;
    const [fromX, fromZ] = at(0, -behind);
    const [toX, toZ] = at(eye[0], eye[2] + 1);
    const [long, deep] = [toX - fromX, toZ - fromZ];
    const t = Math.min(1, Math.max(0, ((x - fromX) * long + (-ahead - fromZ) * deep) / (long * long + deep * deep)));
    return Math.hypot(x - fromX - long * t, -ahead - fromZ - deep * t) < beside;
  });
}
