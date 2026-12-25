import { CatmullRomCurve3, Color, Vector3 } from "three";
import { forestRandom } from "./forest-geometry";

// The parts every great tree is grown from: limbs, bark and roots. A particle records where it
// sits on its limb's centre line (its axis point) and how far out from that line it is (its offset).

const up = new Vector3(0, 1, 0);
const light = new Vector3(-0.32, 0.88, -0.23).normalize();

// Mixes a list of particles, so drawing only the first part of it thins the whole shape evenly.
export function shuffle(list, random) {
  for (let index = list.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [list[index], list[other]] = [list[other], list[index]];
  }
  return list;
}

export function branch(points, radius, order, pace) {
  const curve = new CatmullRomCurve3(points);
  return { curve, length: curve.getLength(), radius, order, pace };
}

export function orderAt(limb, t) {
  return limb.order + t * limb.length * limb.pace;
}

export function perpendiculars(tangent) {
  const side = Math.abs(tangent.y) > 0.95 ? new Vector3(1, 0, 0) : up;
  const a = new Vector3().crossVectors(tangent, side).normalize();
  const b = new Vector3().crossVectors(tangent, a).normalize();
  return [a, b];
}

// Two directions across an oak limb at a point, measured from one fixed side of that limb, so the
// bark runs on unbroken where the wood bends.
export function acrossLimb(limb, t) {
  const tangent = limb.curve.getTangentAt(t);
  const a = new Vector3().crossVectors(tangent, limb.side).normalize();
  return [a, new Vector3().crossVectors(tangent, a).normalize()];
}

// The axis a limb leans on least, to measure its bark from.
export function sideOf({ curve }) {
  const run = curve.getPoint(1).sub(curve.getPoint(0));
  const [x, y, z] = [Math.abs(run.x), Math.abs(run.y), Math.abs(run.z)];
  return x <= y && x <= z ? new Vector3(1, 0, 0) : z <= y ? new Vector3(0, 0, 1) : new Vector3(0, 1, 0);
}

// How the bark swells and folds at a point of a limb: ridges run along the wood and wind round
// it, forking and closing up as they climb. -1 is the bottom of a furrow, 1 the crest of a ridge.
function barkRidge(limb, t, angle) {
  const along = t * limb.length;
  const wound = angle + along * limb.twist;
  return 0.4 * Math.sin(wound * 6 + Math.sin(along * 2.1 + limb.phase) * 1.1)
    + 0.4 * Math.sin(wound * 13 + Math.sin(along * 3.3 + limb.phase * 2) * 1.4)
    + 0.2 * Math.sin(wound * 3 + along * 3.4 + limb.phase * 3);
}

// A limb's radius at a point: tapering, ridged where it is thick, and at the foot of the trunk
// flaring into buttresses that run out into the ground.
export function barkRadius(limb, t, angle) {
  let radius = limb.radius[0] + (limb.radius[1] - limb.radius[0]) * Math.pow(t, limb.taper);
  if (limb.level > 1) return radius;
  radius *= 1 + 0.17 * barkRidge(limb, t, angle);
  if (limb.level === 0) {
    const foot = Math.exp(-t * limb.length / 0.3);
    radius += foot * (limb.flare ?? 1) * (0.16 + 0.34 * Math.pow(Math.max(0, Math.sin(angle * 2.5 + 0.6)), 2));
    // The trunk swells again where the great limbs leave it.
    radius *= 1 + 0.22 * Math.pow(t, 5);
  }
  return radius;
}

// A root that snakes away along a heading, forking into ever finer ones. `rest` gives its height.
function spreadRoot(limbs, points, heading, length, radius, order, level, random, rest) {
  const between = (min, max) => min + random() * (max - min);
  const steps = [0, 9, 6, 5, 5][level];
  const path = points.slice();
  const at = path[path.length - 1].clone();
  let turn = 0;
  let way = heading;
  for (let step = 1; step <= steps; step++) {
    // Bends carry on for a while before they swing back, so a root snakes instead of zigzagging.
    turn = turn * 0.45 + between(-0.5, 0.5) * (level === 1 ? 0.75 : 1.1);
    way += turn - (way - heading) * 0.25;
    at.x += Math.cos(way) * length / steps;
    at.z += Math.sin(way) * length / steps;
    const thick = radius * (1 - step / steps);
    path.push(new Vector3(at.x, rest(at, thick, step / steps), at.z));
  }
  const limb = Object.assign(branch(path, [radius, Math.max(0.003, radius * 0.1)], order, 1.2), {
    // Bark is carved only where the root is thick enough to show it.
    level: radius > 0.05 ? 1 : Math.min(4, level + 1), twist: between(-2.2, 2.2), phase: between(0, 6), taper: 0.75,
    side: new Vector3(-Math.sin(heading), 0, Math.cos(heading)), main: level === 1,
  });
  limbs.push(limb);
  if (level === 4) return;
  const forks = [0, 6, 3, 2][level];
  for (let fork = 0; fork < forks; fork++) {
    const share = (level === 1 ? 0.3 : 0.2) + (fork + random() * 0.7) / forks * 0.66;
    const start = limb.curve.getPointAt(share);
    const tangent = limb.curve.getTangentAt(share);
    const aside = (fork % 2 ? 1 : -1) * between(0.3, 0.75);
    const girth = radius * (1 - 0.85 * share) * between(0.5, 0.75);
    spreadRoot(limbs, [start], Math.atan2(tangent.z, tangent.x) + aside, length * between(0.4, 0.68), Math.max(0.005, girth), orderAt(limb, share), level + 1, random, rest);
  }
}

// The roots an old oak stands on: they leave the trunk well above the ground, pour down its
// foot as thick cords, then run out over the earth, following every rise and the drop to the
// river. `ground(x, z)` is the height of the earth around this tree, in the tree's own space.
export function buildSurfaceRoots(trunk, ground, seed, density, { great = 15, reach = 1, girth = 1, bare = false } = {}) {
  const random = forestRandom(seed);
  const between = (min, max) => min + random() * (max - min);
  const limbs = [];
  const rest = (point, thick) => Math.max(-0.7, ground(point.x, point.z)) + thick * 0.35 + 0.006;
  for (let index = 0; index < great; index++) {
    // Every third cord carries on from one of the trunk's five buttresses; the rest fill between.
    const buttress = index % 3 === 0;
    const angle = (Math.PI / 2 + (index / 3) * Math.PI - 0.6) / 2.5 + (buttress ? 0 : between(-0.1, 0.1)) + (index < 15 ? 0 : between(-0.25, 0.25));
    const onTrunk = (height, out) => {
      const t = Math.min(1, (height + 0.05) / trunk.length);
      const [a, b] = acrossLimb(trunk, t);
      const normal = a.multiplyScalar(Math.cos(angle)).addScaledVector(b, Math.sin(angle));
      return trunk.curve.getPointAt(t).addScaledVector(normal, barkRadius(trunk, t, angle) * out);
    };
    const radius = (buttress ? between(0.14, 0.18) : between(0.07, 0.12)) * girth;
    // Its top is buried in the trunk, each at its own height, so it swells out of the wood.
    const height = between(0.7, 1.45);
    const top = onTrunk(height, 0.42);
    const waist = onTrunk(height * 0.6, 0.8);
    const knee = onTrunk(0.26, 0.98);
    const foot = onTrunk(0.06, 1.02);
    const heading = Math.atan2(foot.z - trunk.curve.getPoint(0).z, foot.x - trunk.curve.getPoint(0).x);
    foot.x += Math.cos(heading) * 0.12;
    foot.z += Math.sin(heading) * 0.12;
    foot.y = rest(foot, radius);
    spreadRoot(limbs, [top, waist, knee, foot], heading, (buttress ? between(2.3, 3.1) : between(1.6, 2.6)) * reach, radius, 0, 1, random, rest);
  }
  // `bare`: only the cords themselves, for a tree seen from far off.
  if (bare) return { limbs };
  return {
    limbs,
    wood: shuffle(barkParticles(limbs, Math.round(54000 * density), random, ["#828554", "#ab9e66", "#8f8a5c"], true), random),
  };
}

/**
 * The roots below the ground, seen when it opens: a stout taproot the trunk runs straight down
 * into, and thick cords that leave it all round, sinking as they spread and fork. Toward the
 * viewer (+z) they stay short, so none crosses the picture.
 */
export function deepRootLimbs() {
  const random = forestRandom(51207);
  const tap = Object.assign(branch([
    new Vector3(0, 0.05, 0), new Vector3(0, -0.12, 0.02), new Vector3(0.05, -0.55, 0.04), new Vector3(-0.09, -1.25, 0.06),
    new Vector3(0.07, -1.95, 0), new Vector3(-0.03, -2.7, 0.03),
  ], [0.6, 0.02], 0, 1), { level: 1, twist: 0.7, phase: 2, taper: 0.95, side: new Vector3(1, 0, 0) });
  const limbs = [tap];
  for (let index = 0; index < 17; index++) {
    const azimuth = index * 2.39996 + 0.5;
    const across = new Vector3(Math.cos(azimuth), 0, Math.sin(azimuth));
    const near = Math.max(0, across.z);
    const length = (2.0 + random() * 1.1) * (1 - 0.62 * near);
    const depth = -0.1 - (index / 17) * 0.75;
    const dip = 0.35 + random() * 0.95;
    const rest = (point) => depth - 0.1 - dip * Math.pow(Math.max(0, Math.hypot(point.x, point.z) - 0.62) / length, 1.15)
      + 0.07 * Math.sin(point.x * 4 + index) * Math.cos(point.z * 3.4);
    const start = across.clone().multiplyScalar(0.16).setY(depth + 0.2);
    const shoulder = across.clone().multiplyScalar(0.42).setY(depth + 0.05);
    const bend = across.clone().multiplyScalar(0.66).setY(depth - 0.1);
    spreadRoot(limbs, [start, shoulder, bend], azimuth, length, 0.2 - (index % 4) * 0.032, 0, 1, random, rest);
  }
  return limbs;
}

// The oaks finished growing long ago, so their whole order sits well inside full growth and even
// their outermost wood has its full girth.
const grown = 0.3;

// The oak's bark: dots gather on the crests of the ridges, which catch the moon, and thin out in
// the furrows, so the trunk and great limbs read as carved, twisting wood.
// `moonlit` is for roots lying on the ground: more dots on their upper side, and brighter ones.
export function barkParticles(limbs, count, random, palette, moonlit = false) {
  const weights = limbs.map(({ length, radius, level }) => length * (radius[0] + radius[1] + 0.022) * [7, 3, 1, 0.55, 0.45][level]);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const maxOrder = Math.max(...limbs.map((limb) => orderAt(limb, 1)));
  const particles = [];
  limbs.forEach((limb, index) => {
    const share = Math.round(count * weights[index] / total);
    const carved = limb.level < 2;
    for (let step = 0; step < share; step++) {
      let t;
      let angle;
      let ridge;
      do {
        t = random();
        angle = random() * Math.PI * 2;
        ridge = carved ? barkRidge(limb, t, angle) : 0;
      } while (carved && random() > 0.1 + 0.9 * Math.pow(Math.max(0, ridge * 0.5 + 0.5), 2.6));
      // Most roots' dots go to the thick end, by the trunk, which has the most bark.
      if (moonlit && carved && random() < 0.45) t *= t;
      const axis = limb.curve.getPointAt(t);
      const [a, b] = acrossLimb(limb, t);
      const normal = a.multiplyScalar(Math.cos(angle)).addScaledVector(b, Math.sin(angle));
      if (moonlit && normal.y < -0.15 && random() < 0.65) {
        normal.negate();
        angle += Math.PI;
        ridge = carved ? barkRidge(limb, t, angle) : 0;
      }
      const color = new Color(palette[Math.floor(random() * palette.length)]);
      const facing = 0.75 + Math.max(0, normal.dot(light)) * 0.6;
      const crest = carved ? 0.25 + 2.1 * Math.pow(Math.max(0, ridge * 0.5 + 0.5), 2.4) : 1.05;
      color.multiplyScalar(facing * crest * (0.7 + random() * 0.5) * (moonlit ? 1.75 : 1));
      // Here and there a grain catches the moon fully.
      if (moonlit && random() < 0.03) color.multiplyScalar(2.4);
      particles.push({
        axis, offset: normal.multiplyScalar(barkRadius(limb, t, angle)), order: orderAt(limb, t) / maxOrder * grown, color,
        size: (carved ? 0.013 : 0.012) + random() * 0.013,
      });
    }
  });
  return particles;
}

export const trunkHeight = 6.4;
