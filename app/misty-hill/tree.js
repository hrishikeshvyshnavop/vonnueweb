import { Vector3 } from "three";
import { leafSpray } from "../glow-forest/trees";
import { seeded } from "../glow-forest/valley";

// The lone tree on the hill: several stems fused at the foot, spreading into a wide crown of the
// same leaf sprays as the trees of the forest. The wood is solid, with ridged bark (see woodFragment in view.js); threads of light
// run along the ridges, down the roots and out into the twigs.

const sides = [16, 12, 8, 5, 4, 3]; // of a limb, by order

/** @param {(x: number, z: number) => number} rise how the ground lies round the foot */
export function growTree(density, rise) {
  const random = seeded(90217);
  const between = (from, to) => from + random() * (to - from);
  const dots = { position: [], bead: [] };
  const wood = { position: [], normal: [], bark: [], index: [] };
  const dot = (place, size, seed, light, sway = 0) => {
    dots.position.push(place.x, place.y, place.z);
    dots.bead.push(size, seed, light, sway);
  };

  // How far the ridges stand out, round a limb and along it.
  const ridge = (round, along, phase) => 0.10 * Math.sin(round * 3 + phase + along * 0.9) + 0.06 * Math.sin(round * 7 - phase * 2 + along * 1.7);

  /** Skins a line of places with bark, and runs threads of light along it. */
  function skin(line, radii, order, light) {
    const round = sides[order];
    const base = wood.position.length / 3;
    const phase = random() * 6.28;
    const across = new Vector3(1, 0, 0.3);
    const [way, other, out] = [new Vector3(), new Vector3(), new Vector3()];
    const frames = [];
    let along = 0;
    line.forEach((place, at) => {
      way.subVectors(line[Math.min(line.length - 1, at + 1)], line[Math.max(0, at - 1)]).normalize();
      across.addScaledVector(way, -across.dot(way)).normalize();
      other.crossVectors(way, across);
      if (at) along += place.distanceTo(line[at - 1]);
      frames.push({ across: across.clone(), other: other.clone(), along });
      for (let side = 0; side <= round; side++) {
        const turn = (side / round) * Math.PI * 2;
        out.copy(across).multiplyScalar(Math.cos(turn)).addScaledVector(other, Math.sin(turn));
        const wide = radii[at] * (1 + (order < 3 ? ridge(turn, along, phase) : 0));
        wood.position.push(place.x + out.x * wide, place.y + out.y * wide, place.z + out.z * wide);
        wood.normal.push(out.x, out.y, out.z);
        wood.bark.push(turn, along, radii[at]);
        if (at && side) {
          const here = base + at * (round + 1) + side;
          wood.index.push(here - round - 2, here - 1, here - round - 1, here - round - 1, here - 1, here);
        }
      }
    });
    const threads = Math.ceil([64, 30, 13, 5, 2, 1][order] * (order < 3 ? density : 1));
    for (let thread = 0; thread < threads; thread++) {
      const [turn, seed, slow] = [random() * 6.28, random(), between(-0.25, 0.25)];
      const [from, to] = order < 3 ? [random() * 0.7, 0] : [0, 1];
      const end = to || Math.min(1, from + between(0.15, 0.5));
      const steps = Math.ceil((end - from) * along / (order < 3 ? 0.022 : 0.032));
      for (let step = 0; step < steps; step++) {
        const at = (from + (end - from) * step / steps) * (line.length - 1);
        const [low, part] = [Math.floor(at), at % 1];
        const next = Math.min(line.length - 1, low + 1);
        const frame = frames[low];
        const bend = turn + slow * frame.along;
        const wide = (radii[low] + (radii[next] - radii[low]) * part) * (1.02 + (order < 3 ? ridge(bend, frame.along, phase) : 0));
        out.copy(line[low]).lerp(line[next], part)
          .addScaledVector(frame.across, Math.cos(bend) * wide).addScaledVector(frame.other, Math.sin(bend) * wide);
        dot(out, random() < 0.03 ? 0.015 : 0.0075, seed, light * (0.35 + 0.65 * Math.sin(Math.PI * step / steps)) * (0.6 + 0.4 * seed));
      }
    }
  }

  // Where leaves can hang, and which way they point; the forest's own sprays go there (see below).
  const sites = [];
  const leafy = (root, way) => sites.push({ root: root.clone(), way: way.clone() });

  function limb(start, heading, long, thick, order) {
    const steps = [15, 10, 8, 6, 5, 4][order];
    const [line, radii] = [[start.clone()], [thick * (order ? 1.25 : 1)]];
    const way = heading.clone().normalize();
    const [bendA, bendB] = [between(0, 6.28), between(0, 6.28)];
    const kids = [];
    for (let at = 1; at <= steps; at++) {
      const t = at / steps;
      // It winds as it goes; high limbs level out, and their ends lift again.
      const wind = [0.11, 0.17, 0.2, 0.24, 0.26, 0.28][order];
      way.x += wind * Math.sin(bendA + at * 0.9) + between(-0.05, 0.05);
      way.z += wind * Math.cos(bendB + at * 0.8) + between(-0.05, 0.05);
      way.y += order === 0 ? 0.03 : (order < 3 ? 0.26 - way.y : 0.18 - way.y) * 0.14;
      way.normalize();
      const place = line[at - 1].clone().addScaledVector(way, long / steps);
      line.push(place);
      radii.push(thick * (1 - 0.52 * t));
      if (order < 5 && t > (order ? 0.22 : 0.4) && t < 0.97 && random() < [0.5, 0.55, 0.62, 0.6, 0.5][order]) kids.push([place, way.clone(), radii[at]]);
      if (order >= 3 && random() < 0.3) leafy(place, way);
    }
    if (order === 0) {
      // The stems flare and run together at the foot.
      line.forEach((place, at) => { radii[at] *= 1 + 1.15 * Math.exp(-Math.max(0, place.y + 0.2) * 2.6); });
    }
    skin(line, radii, order, [0.30, 0.28, 0.26, 0.24, 0.20, 0.18][order]);
    if (order === 5) {
      leafy(line[steps], way);
      return;
    }
    // It goes on as the next order, as thick as it ended, and sends others out to the sides.
    limb(line[steps], way, long * between(0.62, 0.78), radii[steps] / 1.25, order + 1);
    for (const [place, along, wide] of kids) {
      const turn = random() * 6.28;
      const aside = new Vector3(Math.cos(turn), between(-0.1, 0.35), Math.sin(turn));
      limb(place, along.clone().multiplyScalar(0.5).add(aside).normalize(), long * between(0.5, 0.74), wide * between(0.42, 0.62), Math.min(5, order + 1 + (random() < 0.25 ? 1 : 0)));
    }
    // Vines hang from the low limbs.
    if (order > 0 && order < 3 && random() < 0.3 * density) {
      const from = line[Math.ceil(steps * between(0.4, 0.9))];
      const [seed, drop] = [random(), between(0.4, 1.3)];
      for (let at = 0; at < drop / 0.03; at++) {
        const t = at * 0.03;
        dot(new Vector3(from.x + 0.04 * Math.sin(t * 5 + seed * 9), from.y - t, from.z), at % 6 === 0 ? 0.013 : 0.007, seed, 0.34 * (1 - 0.5 * t / drop), t * 0.35);
      }
    }
  }

  for (const [x, z, lean, side, long, thick] of [
    [-0.20, 0.04, -0.62, 0.12, 2.5, 0.20], [-0.02, -0.16, -0.10, -0.25, 2.9, 0.19], [0.17, 0.08, 0.34, 0.16, 2.6, 0.17], [0.26, -0.04, 0.86, -0.05, 2.4, 0.18],
  ]) limb(new Vector3(x, -0.35, z), new Vector3(lean, 1, side), long, thick, 0);

  // Roots creep out over the ground.
  for (let root = 0; root < 11; root++) {
    let turn = (root / 11) * 6.28 + between(-0.2, 0.2);
    const [long, thick] = [between(0.9, 2.3), between(0.07, 0.13)];
    const [line, radii] = [[], []];
    let [x, z] = [Math.cos(turn) * 0.12, Math.sin(turn) * 0.12];
    for (let at = 0; at <= 14; at++) {
      const t = at / 14;
      line.push(new Vector3(x, rise(x, z) + 0.34 * Math.exp(-t * 7) + 0.03 - 0.10 * t * t, z));
      radii.push(thick * (1 - 0.8 * t));
      turn += between(-0.32, 0.32);
      x += Math.cos(turn) * long / 14;
      z += Math.sin(turn) * long / 14;
    }
    skin(line, radii, 2, 0.5);
  }
  // The leaves: as many sprays as the tree needs, spread evenly over the crown.
  const leaves = { position: [], grain: [] };
  const shade = { position: [], grain: [] };
  for (let index = sites.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [sites[index], sites[other]] = [sites[other], sites[index]];
  }
  // This tree is far smaller than those of the forest, and so are its leaves; they lie in flatter layers.
  const scale = 0.52;
  const origin = new Vector3();
  let root = origin;
  const add = ({ x, y, z, a, b }, tier) => {
    // On phones the finest dots are left out.
    if (tier === 2 && density < 1) return;
    const to = a < 0 ? shade : leaves;
    to.position.push(root.x + x * scale, root.y + 0.06 + y * scale * 0.75, root.z + z * scale);
    to.grain.push(Math.abs(a), b);
  };
  for (const site of sites.filter(({ root }) => root.y > 1.7 && root.y < 5).slice(0, 640 * (0.4 + 0.6 * density))) {
    root = site.root;
    const turn = Math.atan2(site.way.z, site.way.x) + between(-0.7, 0.7);
    const out = new Vector3(Math.cos(turn), 0, Math.sin(turn));
    const side = new Vector3(-Math.sin(turn), 0, Math.cos(turn));
    // Brightest at the outer and upper edge of the crown.
    const outer = Math.min(1, Math.hypot(root.x, root.z) / 4) * 0.5 + Math.min(1, Math.max(0, root.y - 2) / 3) * 0.5;
    leafSpray(add, random, { root: origin, out, side, long: between(1.0, 1.9), light: between(0.65, 1.2) * (0.5 + 0.55 * outer), height: 0 });
  }
  return { dots, wood, leaves, shade };
}
