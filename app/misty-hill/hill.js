import { heightAt, seeded } from "../glow-forest/valley";
import { growTree } from "./tree";

// The misty hill in the forest's own hand: fine chains of light on black. In front a grassy brow, on the
// left a lone wide tree, and far ridges. Beyond the hollow stands the forest itself (see approach.js).
// Places are in metres: x across, y up, and `ahead` along the view.

const bump = (value, middle, width) => Math.exp(-(((value - middle) / width) ** 2));
/** How far it is from the hill to the forest, in metres. */
export const distance = 28;
/** Where the hill's own ground gives way to the forest's. */
export const hillEnd = distance - 5.5;

export const smooth = (from, to, value) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export const treeAhead = 9.6;
const treeAside = -10.5;

export function hillAt(x, ahead) {
  const own = bump(ahead, 5.6, 2.7) * (0.72 + 0.26 * Math.sin(x * 0.42 + 1.1) + 0.06 * Math.sin(x * 1.7))
    + 0.95 * bump(x, treeAside, 3.6) * bump(ahead, treeAhead, 3)
    - 0.5 * smooth(8, 15, ahead) + 0.22 * Math.sin(x * 0.23 + ahead * 0.31) * smooth(9, 16, ahead);
  // It runs on into the land of the forest.
  const forest = smooth(distance - 16, distance - 7, ahead);
  return forest ? own + (heightAt(x, ahead - distance) - own) * forest : own;
}

// Each dot has a size in metres, a seed, a brightness, and how much the wind moves it.
const dots = () => ({ position: [], bead: [] });
const add = (to, x, y, ahead, size, seed, light, sway = 0) => {
  to.position.push(x, y, -ahead);
  to.bead.push(size, seed, light, sway);
};

function* paintGround(density) {
  const random = seeded(5511);
  const out = dots();
  const reach = (ahead) => 3 + ahead * 1.05;
  // Chains along the curve of the land. The last of them lie thick along the way to the forest, as on its own floor.
  const [all, near] = [13000 * density, 12000 * density];
  for (let strand = 0; strand < all + near; strand++) {
    if (strand % 200 === 0) yield;
    const late = strand >= all;
    let ahead = late ? 9 + (hillEnd - 9) * Math.sqrt(random()) : 0.8 + (hillEnd - 0.8) * random() ** 1.35;
    let x = (random() * 2 - 1) * (late ? 9 : reach(ahead));
    const [seed, strong, long] = [random(), 0.35 + 0.65 * random() ** 2, strand % 7 === 0 ? 26 : 9];
    const step = (long > 9 ? 0.085 : 0.03) * (1 + ahead * 0.03);
    for (let at = 0; at <= long && ahead < hillEnd + 0.5; at++) {
      const tip = at === long;
      add(out, x, hillAt(x, ahead) + 0.015, ahead, tip ? 0.008 + random() ** 6 * 0.018 : 0.0065, seed, (tip ? 1 : strong * (0.3 + 0.7 * at / long)) * 0.8);
      const steepX = hillAt(x + 0.1, ahead) - hillAt(x - 0.1, ahead);
      const steepA = hillAt(x, ahead + 0.1) - hillAt(x, ahead - 0.1);
      const heading = Math.atan2(-steepA, steepX) + 0.5 * Math.sin(x * 0.9 + ahead * 0.6);
      x += Math.cos(heading) * step;
      ahead += Math.sin(heading) * step;
    }
  }
  // Grass, in tufts, thickest along the brow.
  for (let blade = 0; blade < 15000 * density; blade++) {
    if (blade % 400 === 0) yield;
    const ahead = random() < 0.62 ? 5.6 + (random() + random() - 1) * 3 : 7.5 + (hillEnd - 7.5) * random();
    const x = (random() * 2 - 1) * reach(ahead);
    const tuft = 0.35 + 0.65 * Math.max(0, Math.sin(x * 2.3 + ahead) * Math.sin(x * 0.83 + 1.3) + 0.3);
    const high = (0.16 + 0.5 * random() ** 2) * tuft * (1 + ahead * 0.02);
    const [seed, lean, base] = [random(), (random() - 0.42) * high * 0.9, hillAt(x, ahead)];
    for (let at = 1; at <= 7; at++) {
      const t = at / 7;
      add(out, x + lean * t * t, base + high * t * (1 - 0.18 * t), ahead, at === 7 ? 0.008 + random() ** 6 * 0.016 : 0.0065, seed, at === 7 ? 0.8 : 0.12 + 0.4 * t * t, t * t * high);
    }
  }
  return out;
}

/** Far ridges, each a bright crest with light falling away below it. */
function paintRidges(density) {
  const random = seeded(733);
  const out = dots();
  for (const [ahead, base, high, phase] of [[62, 4.5, 4.5, 0.4], [82, 8, 7, 2.2], [104, 12, 10, 4.4]]) {
    const crest = (x) => base + high * (0.5 + 0.34 * Math.sin(x * 0.055 + phase) + 0.13 * Math.sin(x * 0.15 + phase * 2) + 0.035 * Math.sin(x * 0.5));
    for (let at = 0; at < 9000 * density; at++) {
      const x = (random() * 2 - 1) * ahead * 1.15;
      const deep = random() ** 1.8 * 8;
      add(out, x + deep * 0.3 * Math.sin(x), crest(x) - deep, ahead, 0.05 + 0.07 * random() ** 4, random(), 0.42 * Math.exp(-deep * 0.4));
    }
  }
  return out;
}

/** Motes adrift in the mist. */
function paintMotes(density) {
  const random = seeded(177);
  const out = dots();
  for (let mote = 0; mote < 1800 * density; mote++) {
    const ahead = 1.5 + 24 * random();
    add(out, (random() * 2 - 1) * (2 + ahead), -0.4 + 7 * random() ** 1.7, ahead, 0.010 + 0.022 * random() ** 4, random(), 0.5 * random(), -1);
  }
  return out;
}

export function* paintHill(density) {
  const ground = yield* paintGround(density);
  yield;
  const tree = growTree(density, (x, z) => hillAt(treeAside + x, treeAhead - z) - hillAt(treeAside, treeAhead));
  yield;
  return { ground, tree, ridges: paintRidges(density), motes: paintMotes(density) };
}
