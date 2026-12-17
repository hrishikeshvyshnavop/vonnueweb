import { CatmullRomCurve3, Color, Vector3 } from "three";
import { forestRandom } from "./forest-geometry";

// The seed's tree and roots, built at full size and grown from their tips. Every particle
// records where it sits on its branch's centre line (its axis point), how far out from that
// line it sits at full girth (its offset), and its growth order: how far growth has to travel
// from the seed to reach it, normalised to 0–1. The shader reveals a particle once growth
// passes its order, then thickens the wood with age, so the tree grows the way trees do:
// tips push outward, branches sprout at their final heights, and girth comes later.

const up = new Vector3(0, 1, 0);
const light = new Vector3(-0.32, 0.88, -0.23).normalize();

function branch(points, radius, order, pace) {
  const curve = new CatmullRomCurve3(points);
  return { curve, length: curve.getLength(), radius, order, pace };
}

function orderAt(limb, t) {
  return limb.order + t * limb.length * limb.pace;
}

function perpendiculars(tangent) {
  const side = Math.abs(tangent.y) > 0.95 ? new Vector3(1, 0, 0) : up;
  const a = new Vector3().crossVectors(tangent, side).normalize();
  const b = new Vector3().crossVectors(tangent, a).normalize();
  return [a, b];
}

function treeLimbs(random) {
  const trunk = branch([
    new Vector3(0, 0, 0), new Vector3(0.05, 1.2, 0.03), new Vector3(-0.08, 2.6, 0.06),
    new Vector3(0.06, 4.2, -0.04), new Vector3(-0.05, 5.8, 0.02), new Vector3(0.04, 7.2, 0),
  ], [0.3, 0.035], 0, 1);
  const limbs = [trunk];
  const twigs = [];
  const primaries = 9;
  for (let index = 0; index < primaries; index++) {
    const share = index / (primaries - 1);
    const t = (1.9 + share * 4.7) / 7.2;
    const start = trunk.curve.getPointAt(t);
    const azimuth = index * 2.39996 + 0.3;
    const lean = (62 - share * 24) * Math.PI / 180;
    const direction = new Vector3(Math.sin(lean) * Math.cos(azimuth), Math.cos(lean), Math.sin(lean) * Math.sin(azimuth));
    const length = 2.7 * (1 - 0.45 * share) + (random() - 0.5) * 0.4;
    const primary = branch([
      start,
      start.clone().addScaledVector(direction, length * 0.5).addScaledVector(up, length * 0.12),
      start.clone().addScaledVector(direction, length).addScaledVector(up, length * 0.02),
    ], [0.11 * (1 - 0.5 * share), 0.015], orderAt(trunk, t), 1.35);
    limbs.push(primary);
    for (const along of [0.35, 0.6, 0.82]) {
      const root = primary.curve.getPointAt(along);
      const turn = azimuth + (random() < 0.5 ? -1 : 1) * (0.6 + random() * 0.4);
      const tilt = lean - 0.25;
      const reach = length * (0.2 + random() * 0.16);
      const toward = new Vector3(Math.sin(tilt) * Math.cos(turn), Math.cos(tilt), Math.sin(tilt) * Math.sin(turn));
      const twig = branch([
        root,
        root.clone().addScaledVector(toward, reach * 0.55),
        root.clone().addScaledVector(toward, reach).addScaledVector(up, -reach * 0.08),
      ], [0.035, 0.008], orderAt(primary, along), 1.5);
      limbs.push(twig);
      twigs.push(twig);
    }
    twigs.push({ ...primary, leafFrom: 0.65 });
  }
  twigs.push({ ...trunk, leafFrom: 0.86 });
  return { limbs, twigs };
}

function rootLimbs(random) {
  const tap = branch([
    new Vector3(0, 0, 0), new Vector3(0.05, -0.6, 0.04), new Vector3(-0.1, -1.4, 0.08), new Vector3(0.05, -2.2, 0),
  ], [0.15, 0.02], 0, 1);
  const limbs = [tap];
  for (let index = 0; index < 7; index++) {
    const t = 0.04 + (index / 6) * 0.2;
    const start = tap.curve.getPointAt(t);
    const azimuth = index * 2.39996 + 1.1;
    const across = new Vector3(Math.cos(azimuth), 0, Math.sin(azimuth));
    const length = 1.8 + random() * 0.8;
    const dip = 0.6 + random() * 0.4;
    const lateral = branch([
      start,
      start.clone().addScaledVector(across, length * 0.35).add(new Vector3(0, -dip * 0.25, 0)),
      start.clone().addScaledVector(across, length * 0.7).add(new Vector3(0, -dip * 0.55, (random() - 0.5) * 0.2)),
      start.clone().addScaledVector(across, length).add(new Vector3(0, -dip, 0)),
    ], [0.065, 0.01], orderAt(tap, t), 1.2);
    limbs.push(lateral);
    for (const along of [0.4, 0.7]) {
      const root = lateral.curve.getPointAt(along);
      const turn = azimuth + (random() - 0.5) * 1.6;
      const reach = 0.5 + random() * 0.4;
      limbs.push(branch([
        root,
        root.clone().add(new Vector3(Math.cos(turn) * reach * 0.5, -reach * 0.4, Math.sin(turn) * reach * 0.5)),
        root.clone().add(new Vector3(Math.cos(turn) * reach, -reach * 0.85, Math.sin(turn) * reach)),
      ], [0.025, 0.004], orderAt(lateral, along), 1.3));
    }
  }
  return limbs;
}

// Spreads `count` particles over the limbs' bark, in proportion to each limb's bark area.
function woodParticles(limbs, count, random, palette) {
  const weights = limbs.map(({ length, radius }) => length * (radius[0] + radius[1]));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const maxOrder = Math.max(...limbs.map((limb) => orderAt(limb, 1)));
  const particles = [];
  limbs.forEach((limb, index) => {
    const share = Math.round(count * weights[index] / total);
    for (let step = 0; step < share; step++) {
      let t;
      do t = random(); while (random() > (limb.radius[0] + (limb.radius[1] - limb.radius[0]) * t) / limb.radius[0]);
      const axis = limb.curve.getPointAt(t);
      const [a, b] = perpendiculars(limb.curve.getTangentAt(t));
      const angle = random() * Math.PI * 2;
      const normal = a.multiplyScalar(Math.cos(angle)).addScaledVector(b, Math.sin(angle));
      const radius = limb.radius[0] + (limb.radius[1] - limb.radius[0]) * t;
      const color = new Color(palette[Math.floor(random() * palette.length)]);
      color.multiplyScalar((0.35 + Math.max(0, normal.dot(light)) * 0.75) * (0.62 + random() * 0.64));
      particles.push({ axis, offset: normal.multiplyScalar(radius), order: orderAt(limb, t) / maxOrder, color, size: 0.016 + random() * 0.018 });
    }
  });
  return particles;
}

// One leaf blade's particles: a pointed oval with a raised midrib, folded and drooping.
function leafParticles(attach, direction, length, order, count, random, palette, particles) {
  const side = new Vector3().crossVectors(direction, up).normalize();
  if (side.lengthSq() < 0.01) side.set(1, 0, 0);
  const normal = new Vector3().crossVectors(side, direction).normalize();
  const width = length * (0.3 + random() * 0.1);
  for (let index = 0; index < count; index++) {
    let u;
    let v;
    let half;
    do {
      u = random();
      v = random() * 2 - 1;
      half = Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.08)), 0.8) * (1 - 0.2 * u);
    } while (Math.abs(v) > half);
    const offset = direction.clone().multiplyScalar(u * length)
      .addScaledVector(side, v * width * 0.5)
      .addScaledVector(normal, -Math.abs(v) * width * 0.14)
      .addScaledVector(up, -u * u * length * 0.22);
    const color = new Color(palette[Math.floor(random() * palette.length)]);
    color.multiplyScalar((0.35 + Math.abs(normal.dot(light)) * 0.75) * (0.62 + random() * 0.64));
    particles.push({ axis: attach.clone(), offset, order, color, size: 0.018 + random() * 0.022 });
  }
}

export const trunkHeight = 7.2;

export function buildGrowingTree(density) {
  const random = forestRandom(51207);
  const { limbs, twigs } = treeLimbs(random);
  const treeMaxOrder = Math.max(...limbs.map((limb) => orderAt(limb, 1)));
  const bark = ["#828554", "#ab9e66", "#636e40"];
  const foliage = ["#476e33", "#6b873d", "#879c4a", "#364f29"];
  const wood = woodParticles(limbs, Math.round(26000 * density), random, bark);

  const leaves = [];
  const leafCount = twigs.reduce((sum, twig) => sum + Math.round((1 - (twig.leafFrom ?? 0.3)) * twig.length / 0.11), 0);
  const perLeaf = Math.max(24, Math.round(16000 * density / leafCount));
  for (const twig of twigs) {
    const from = twig.leafFrom ?? 0.3;
    const total = Math.round((1 - from) * twig.length / 0.11);
    for (let index = 0; index < total; index++) {
      const t = from + (1 - from) * (index + random() * 0.6) / total;
      const attach = twig.curve.getPointAt(Math.min(1, t));
      const tangent = twig.curve.getTangentAt(Math.min(1, t));
      const [a] = perpendiculars(tangent);
      const outward = a.applyAxisAngle(tangent, random() * Math.PI * 2);
      const direction = tangent.multiplyScalar(0.45).add(outward.multiplyScalar(0.85)).addScaledVector(up, 0.15).normalize();
      leafParticles(attach, direction, 0.22 + random() * 0.16, orderAt(twig, Math.min(1, t)) / treeMaxOrder + 0.01, perLeaf, random, foliage, leaves);
    }
  }
  // Seedling leaves ride the climbing tip (order -1 marks them) and drop away as the crown fills.
  for (let index = 0; index < 4; index++) {
    const azimuth = index * Math.PI / 2 + 0.4;
    const direction = new Vector3(Math.cos(azimuth) * 0.8, 0.55 + (index % 2) * 0.2, Math.sin(azimuth) * 0.8).normalize();
    leafParticles(new Vector3(0, -0.02 * index, 0), direction, 0.13 + (index % 2) * 0.03, -1, Math.round(150 * Math.max(0.6, density)), random, foliage, leaves);
  }

  const roots = woodParticles(rootLimbs(random), Math.round(16000 * density), random, ["#d1a566", "#aa8553", "#e3ba7b"]);
  const shuffle = (list) => {
    for (let index = list.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1));
      [list[index], list[other]] = [list[other], list[index]];
    }
    return list;
  };
  return {
    wood: shuffle(wood),
    leaves: shuffle(leaves),
    roots: shuffle(roots),
    // The trunk point growth has reached, for the seedling leaves to ride on.
    trunkTip(growth, target) {
      const t = Math.min(1, growth * treeMaxOrder / limbs[0].length);
      return limbs[0].curve.getPointAt(t, target);
    },
  };
}
