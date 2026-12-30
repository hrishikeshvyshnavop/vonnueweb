import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, Points, ShaderMaterial, Vector3,
} from "three";
import { closeUps, toView } from "./journey";
import { signalShader, signalUniforms } from "./signals";
import { leafSpray } from "./trees";
import { seeded } from "./valley";

// What the giant (giant.js) stands on: its whole root, hanging free in the dark. All of it comes from the one
// foot and fans out: thick roots set all round with fine hairs, sprays of rootlets like feathers, and, from
// everywhere, long thin threads that wander on down. It is drawn in the same grains as the tree, and grows as
// the view sinks to it. Places are measured from the foot of the giant.
// Then it reaches out to the trees nearby, whose roots come toward it, until they wind round each other and hold;
// and from every such place light goes out into all of them. Higher up the same is told of the trunk, whose strands
// wind into one core, and of the boughs and the crown, which reach those of the other trees.

/** To the right as the visitor sees it, and toward the visitor. */
const [right, toward] = [new Vector3(Math.sin(toView), 0, -Math.cos(toView)), new Vector3(Math.cos(toView), 0, Math.sin(toView))];
const placeAt = (side, near, y) => new Vector3(0, y, 0).addScaledVector(right, side).addScaledVector(toward, near);
/** The trees nearby: where they stand, how full their roots are, and where each of them is met: how far along the way there, and how deep. */
const others = [
  { foot: placeAt(-21, 1, 0.4), full: 1, hands: [[0.62, -2.5], [0.56, -6.0], [0.60, -9.6]] },
  { foot: placeAt(20.5, 1, 0.1), full: 1, hands: [[0.58, -3.2], [0.63, -6.6], [0.56, -10.0]] },
  { foot: placeAt(-13, -17, 0.8), full: 0.45, hands: [[0.52, -3.4]] },
  { foot: placeAt(12, -19, 0.5), full: 0.45, hands: [[0.5, -4.2]] },
];
const inHand = ({ side, near, high }) => placeAt(side, near, high);
const hands = others.flatMap(({ foot, hands }) => hands.map(([way, y], index) => ({ foot, twist: [1.5, 1.9, 1.3][index], at: foot.clone().multiplyScalar(way).setY(y).addScaledVector(toward, [2.6, 3.6, 2.2][index]) })));
// The one that is seen from close by is drawn more finely.
Object.assign(hands[1], { at: inHand(closeUps[0]), fine: true });
/** Where the boughs meet, and the crowns, with the trees to the left and the right. */
const [boughHands, crownHands] = [
  [
    { foot: others[1].foot, at: inHand(closeUps[2]), twist: 1.6, fine: true }, { foot: others[1].foot, at: placeAt(11.6, 1.0, 17.6), twist: 1.4 },
    { foot: others[0].foot, at: placeAt(-12.4, 3.0, 10.2), twist: 1.5 }, { foot: others[0].foot, at: placeAt(-11.6, 1.6, 15.8), twist: 1.8 },
  ],
  [
    { foot: others[0].foot, at: inHand(closeUps[3]), twist: 1.6, fine: true }, { foot: others[0].foot, at: placeAt(-10.4, 0.6, 31.5), twist: 1.4 },
    { foot: others[1].foot, at: placeAt(11.2, 3.0, 24.6), twist: 1.5 }, { foot: others[1].foot, at: placeAt(10.6, 1.0, 30), twist: 1.8 },
  ],
];
/** How far along its root each of them lies, from either side. */
const met = 16;

const vertexShader = `
  uniform float uTime;
  uniform float uHeight;
  uniform float uGrown; // how far from the foot it has grown, in metres
  uniform float uEnd;
  uniform float uQuiet; // how far it steps back for the meeting
  uniform float uFar; // how far away the foot of the giant is
  uniform float uJoined;
  uniform float uDim; // so many strands lie over each other in the trunk that each has to give less
  uniform float uSway; // whether it hangs loose: what stands above the ground keeps to its dark inside
  attribute vec4 grain; // light, seed, size, and how far along its root it lies from the foot
  attribute float hold; // how far it is to the nearest place where two roots hold each other
  varying vec3 vLight;
  ${signalShader}
  void main() {
    // It grows unevenly, some grains a little behind, so that no end is cut off square.
    float reached = uGrown - 3.0 * grain.y * grain.y * (1.0 - smoothstep(uEnd - 4.0, uEnd, uGrown));
    vec4 world = modelMatrix * vec4(position, 1.0);
    float along = grain.w;
    // The deeper it hangs, the more it sways.
    float loose = uSway * smoothstep(4.0, 20.0, along);
    world.x += 0.07 * loose * sin(uTime * 0.45 + along * 0.30 + position.z * 0.2);
    world.z += 0.07 * loose * cos(uTime * 0.38 + along * 0.27 + position.x * 0.2);
    vec4 view = viewMatrix * world;
    float away = max(0.3, -view.z);
    // Light sinks through it, and the tips shine as they grow.
    float wave = 0.5 + 0.5 * sin(along * 0.75 - uTime * 1.1 + sin(position.x * 0.5) + sin(position.z * 0.6));
    wave *= wave * wave;
    float tip = exp(-max(0.0, reached - along) * 1.4) * step(uGrown, uEnd);
    float signal = signalAt(world.xyz, 7.0, 16.0);
    // Where they hold it is bright, and from there rings of light run out into both.
    float ring = 0.5 + 0.5 * sin(hold * 0.8 - uTime * 2.6);
    ring *= ring * ring;
    float held = uJoined * (1.3 * exp(-hold * hold * 0.35) + 1.1 * ring * ring * exp(-hold * 0.13));
    // From further away the grains lie closer together in the picture, and each has to give less.
    float share = min(1.0, pow(19.0 / uFar, 1.6)) * (1.0 - 0.62 * uQuiet * smoothstep(1.0, 6.0, hold));
    float light = grain.x * share * (0.42 + 0.50 * wave + held) + 0.4 * tip * mix(0.25, 1.0, uSway) * share * grain.x + 1.1 * signal * (0.3 + grain.x);
    // Seen whole, the roots are only drawn in outline, finer and darker, or they would run together into one white cluster.
    float whole = uSway * smoothstep(7.0, 15.0, uFar);
    light *= 1.0 - 0.18 * whole;
    // What lies further back steps into the dark, which tells one root from the other.
    float depth = exp(-max(0.0, away - uFar + 7.0) * 0.12);
    vec3 color = mix(vec3(0.06, 0.40, 0.52), vec3(0.30, 0.88, 0.96), clamp(light * 0.9, 0.0, 1.0));
    color = mix(color, vec3(0.80, 0.98, 1.0), clamp(0.42 * wave * grain.x + 0.5 * tip + 0.6 * signal + 0.22 * held, 0.0, 0.85) * (1.0 - 0.6 * whole));
    // The last short stretch of it goes into the dark as it draws in.
    light *= uDim * smoothstep(0.0, 5.0, uGrown);
    float size = grain.z * uHeight * projectionMatrix[1][1] * 0.5 / away;
    float shown = clamp(size, 1.4, uHeight * 0.008);
    vLight = color * light * depth * min(1.0, 0.35 + size / shown) * smoothstep(1.0, 3.5, away);
    gl_PointSize = shown;
    gl_Position = along > reached || fract(grain.y * 37.0) < 0.5 * whole ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * view;
  }
`;
const fragmentShader = `
  varying vec3 vLight;
  void main() {
    gl_FragColor = vec4(vLight * (1.0 - smoothstep(0.08, 0.5, length(gl_PointCoord - 0.5))), 1.0);
    #include <colorspace_fragment>
  }
`;
const longest = 34; // metres from the foot to the end of the last thread

function* grow(density, middle, limbs) {
  const random = seeded(40961);
  const between = (from, to) => from + random() * (to - from);
  const cloud = () => ({ dots: { position: [], grain: [], hold: [] }, black: { position: [], index: [], along: [] } });
  // The giant's own, what sets out afterwards for the meeting, and the core of the trunk.
  const [own, meet, core, boughs, crown] = [cloud(), cloud(), cloud(), cloud(), cloud()];
  let holds = hands;
  let { dots, black } = own;
  const add = (x, y, z, light, size, along) => {
    dots.position.push(x, y, z);
    dots.grain.push(light, random(), size, along);
    if (dots === core.dots) {
      // In the trunk the light goes up from the foot.
      dots.hold.push(Math.max(0, y + 0.5) * 0.5);
      return;
    }
    let near = 1e6;
    for (const { at } of holds) near = Math.min(near, (at.x - x) ** 2 + (at.y - y) ** 2 + (at.z - z) ** 2);
    dots.hold.push(Math.sqrt(near));
  };
  const [across, other, hair] = [new Vector3(), new Vector3(), new Vector3()];
  /** Two ways square to a way, and to each other. */
  const frame = (way) => {
    across.set(0.31, 0.17, 0.93).addScaledVector(way, -(0.31 * way.x + 0.17 * way.y + 0.93 * way.z)).normalize();
    other.crossVectors(way, across);
  };

  /**
   * A line that wanders from a place: where it goes, its way there, and how far along it is.
   * `sink` is how strongly it turns down, a step at a time, and `firm` how firmly it keeps to its way.
   */
  const wander = (from, way, long, step, bend, sink, along, firm = 0) => {
    const line = [];
    const [at, on] = [from.clone(), way.clone().normalize()];
    const [turn, goal] = [new Vector3(), on.clone()];
    for (let gone = 0; gone <= long; gone += step) {
      line.push({ at: at.clone(), way: on.clone(), along: along + gone, t: gone / long });
      turn.multiplyScalar(0.72).add(new Vector3(between(-1, 1), between(-1, 1), between(-1, 1)).multiplyScalar(bend));
      on.add(turn).addScaledVector(goal, firm);
      on.y -= sink;
      goal.y -= sink * 0.6;
      on.normalize();
      at.addScaledVector(on, step);
    }
    return line;
  };

  /** Fine hairs all round a line, in close rings that lean on along it. */
  const bristle = (line, wide, long, rings, light, fine = 1) => {
    const each = fine > 1 ? 22 : 14;
    for (let at = 1; at < line.length; at++) {
      const [last, here] = [line[at - 1], line[at]];
      frame(here.way);
      const thin = 1 - 0.75 * here.t;
      const step = last.at.distanceTo(here.at);
      const count = Math.max(1, Math.round(step * rings * density));
      for (let ring = 0; ring < count; ring++) {
        const k = ring / count;
        for (let one = 0; one < each; one++) {
          if (random() < 0.12) continue;
          const turn = (one + 0.25 * random()) / each * Math.PI * 2;
          hair.copy(across).multiplyScalar(Math.cos(turn)).addScaledVector(other, Math.sin(turn));
          const reach = long * (0.45 + 0.55 * thin) * between(0.8, 1.1);
          const out = wide * thin * 0.7;
          const [x, y, z] = [last.at.x + (here.at.x - last.at.x) * k + hair.x * out, last.at.y + (here.at.y - last.at.y) * k + hair.y * out, last.at.z + (here.at.z - last.at.z) * k + hair.z * out];
          const shine = light * between(0.65, 1.1);
          const grains = Math.max(2, Math.round(reach / 0.038 * fine));
          for (let grain = 0; grain < grains; grain++) {
            const go = reach * grain / grains;
            add(x + (hair.x * 0.62 + here.way.x * 0.78) * go, y + (hair.y * 0.62 + here.way.y * 0.78) * go, z + (hair.z * 0.62 + here.way.z * 0.78) * go,
              shine * (0.55 + 0.65 * grain / grains), fine > 1 ? 0.012 : 0.021, last.along + step * k + go);
          }
        }
      }
    }
  };
  /** The ridges of the bark along a line, so many of them, with so much of the way between two grains. */
  const ridged = (line, wide, many, gap, size, light = 1) => {
    const [across0, other0] = [new Vector3(), new Vector3()];
    for (let at = 1; at < line.length; at++) {
      const [last, here] = [line[at - 1], line[at]];
      frame(last.way);
      across0.copy(across);
      other0.copy(other);
      frame(here.way);
      for (let ridge = 0; ridge < many; ridge++) {
        const [side, seed] = [ridge / many * Math.PI * 2, (ridge * 5.77) % 9];
        for (let k = 0; k < 1; k += gap) {
          const thin = 1 - 0.75 * (last.t + (here.t - last.t) * k);
          // Fewer of them where it is thinner.
          if ((ridge * 0.618) % 1 > 1.4 * thin) break;
          // Ridges that break off and start again.
          const along = at + k;
          if (Math.sin(along * 1.1 + seed) + 0.6 * Math.sin(along * 2.7 + seed * 3) < -0.35) continue;
          const turn = side + 0.10 * Math.sin(along * 0.9 + seed);
          const out = wide * 0.79 * thin;
          const [c, s] = [Math.cos(turn) * out, Math.sin(turn) * out];
          const on = (axis) => last.at[axis] + (here.at[axis] - last.at[axis]) * k + (across0[axis] + (across[axis] - across0[axis]) * k) * c + (other0[axis] + (other[axis] - other0[axis]) * k) * s;
          add(on("x"), on("y"), on("z"), between(0.5, 1) * light, size, last.along + (here.along - last.along) * k);
        }
      }
    }
  };
  /** A thick root as it is seen from close by: fine short hairs, and its bark. */
  const barked = (line, wide) => {
    bristle(line, wide * 1.05, 0.13, 34, 0.7, 2);
    ridged(line, wide, 26, 0.055, 0.013);
  };
  /** Leaves, like those of the trees (trees.js), on a twig that goes out from a place. */
  const leafy = (from, out, long, light, along, fine = false) => {
    const flat = new Vector3(out.x, 0, out.z).normalize();
    leafSpray(({ x, y, z, a }, tier) => {
      if (a <= 0 || (tier && !fine) || (tier === 2 && density < 1)) return;
      add(x, y, z, 3.2 * a ** 1.3, fine ? 0.020 : 0.036, along + Math.hypot(x - from.x, z - from.z));
    }, random, { root: from, out: flat, side: new Vector3(-flat.z, 0, flat.x), long, light, height: 0 });
  };
  /** The dark body of a root, which hides what lies behind it. */
  const solid = (line, wide) => {
    const round = 6;
    const base = black.position.length / 3;
    line.forEach(({ at, way, t, along = 0 }, index) => {
      frame(way);
      for (let side = 0; side < round; side++) {
        black.along.push(along);
        const turn = side / round * Math.PI * 2;
        const out = wide * (1 - 0.75 * t);
        for (const axis of ["x", "y", "z"]) black.position.push(at[axis] + (across[axis] * Math.cos(turn) + other[axis] * Math.sin(turn)) * out);
        if (!index) continue;
        const [now, next] = [base + index * round + side, base + index * round + (side + 1) % round];
        black.index.push(now - round, now, next - round, next - round, now, next);
      }
    });
  };
  /** One fine thread, with others that part from it. */
  const thread = (from, way, long, light, along, forks) => {
    const room = Math.min(long, longest - along);
    if (room < 0.5) return;
    const line = wander(from, way, room, 0.13, 0.17, 0.010, along, 0.22);
    const gap = 0.034 / Math.min(1, density * 1.2);
    for (let at = 1; at < line.length; at++) {
      const [last, here] = [line[at - 1], line[at]];
      for (let go = 0; go < 0.13; go += gap) {
        const k = go / 0.13;
        add(last.at.x + (here.at.x - last.at.x) * k, last.at.y + (here.at.y - last.at.y) * k, last.at.z + (here.at.z - last.at.z) * k, light * (1 - 0.45 * here.t), 0.019, last.along + go);
      }
      if (forks && at > 6 && random() < 0.022) {
        thread(here.at, here.way.clone().add(new Vector3(between(-0.8, 0.8), between(-0.5, 0.2), between(-0.8, 0.8))), room * (1 - here.t) * between(0.4, 0.9), light * 0.85, here.along, forks - 1);
      }
    }
  };
  /** A spray of rootlets, to both sides of a line, like a feather. */
  const feather = function* (line, wide, light) {
    const { way } = line[Math.floor(line.length / 2)];
    // It lies in a plane of its own, most often turned to the visitor.
    const flat = new Vector3(-Math.sin(toView), between(-0.3, 0.3), Math.cos(toView));
    flat.addScaledVector(way, -flat.dot(way)).normalize();
    for (let at = 1; at < line.length; at++) {
      yield;
      const here = line[at];
      const reach = wide * Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * here.t)) ** 0.7 * between(0.75, 1.1);
      if (reach < 0.15) continue;
      for (const side of [-1, 1]) {
        const out = here.way.clone().multiplyScalar(0.9).addScaledVector(flat, side * 0.75).add(new Vector3(between(-0.15, 0.15), between(-0.15, 0.15), between(-0.15, 0.15)));
        const lines = wander(here.at, out, reach, 0.11, 0.03, 0.01, here.along);
        for (let one = 1; one < lines.length; one++) {
          const { at: place, way: on, along, t } = lines[one];
          // Rootlets of the rootlets, in the same plane.
          for (const turn of [-1, 1]) {
            const long = 0.20 * (1 - 0.6 * t) * between(0.8, 1.2);
            const go = on.clone().multiplyScalar(0.8).addScaledVector(flat, turn * 0.62).add(new Vector3(between(-0.12, 0.12), between(-0.12, 0.12), between(-0.12, 0.12)));
            const grains = Math.ceil(long / 0.034 * Math.min(1, density * 1.2));
            for (let grain = 0; grain < grains; grain++) add(place.x + go.x * long * grain / grains, place.y + go.y * long * grain / grains, place.z + go.z * long * grain / grains, light * (0.6 + 0.5 * grain / grains), 0.020, along + long * grain / grains);
          }
          const before = lines[one - 1].at;
          for (let k = 0; k < 1; k += 0.34) add(before.x + (place.x - before.x) * k, before.y + (place.y - before.y) * k, before.z + (place.z - before.z) * k, light * 0.9, 0.020, along);
        }
      }
    }
  };

  const many = 25;
  let mark = null;
  for (let root = 0; root < many; root++) {
    yield;
    const turn = root * 2.39996 + between(-0.15, 0.15);
    // Some run out flat under the ground, others go straight down. None comes straight at the visitor.
    const facing = Math.cos(turn - toView);
    let steep = 0.18 + 1.5 * ((root * 7 % many) / many) ** 1.3;
    if (facing > 0.75) steep = Math.max(steep, 0.95);
    const start = between(0.5, 1) * (steep > 1 ? 1.3 : 2.4);
    const long = between(10, 15) * (steep < 0.6 ? 1.25 : 1);
    const wide = between(0.11, 0.20);
    const from = new Vector3(Math.cos(turn) * start, -0.9 - 0.2 * steep, Math.sin(turn) * start);
    const line = wander(from, new Vector3(Math.cos(turn), -steep, Math.sin(turn)), long, 0.24, 0.028, 0.012, 0.3);
    solid(line, wide * 0.4);
    bristle(line, wide, 0.27, 13, steep > 0.9 ? 0.8 : 1);
    if (!mark || Math.abs(line[20].at.x * Math.sin(toView) - line[20].at.z * Math.cos(toView) + 3) + (facing > 0.3 ? 0 : 9) < mark.off) {
      mark = { at: line[20].at, off: Math.abs(line[20].at.x * Math.sin(toView) - line[20].at.z * Math.cos(toView) + 3) + (facing > 0.3 ? 0 : 9) };
    }

    // Branches, each of which may end as a feather.
    for (let at = 9; at < line.length - 3; at += Math.round(between(6, 11))) {
      const here = line[at];
      frame(here.way);
      const side = random() * Math.PI * 2;
      const out = here.way.clone().multiplyScalar(0.9).addScaledVector(across, Math.cos(side) * 0.8).addScaledVector(other, Math.sin(side) * 0.8);
      const branch = wander(here.at, out, between(2.2, 5.5) * (1 - 0.35 * here.t), 0.2, 0.035, 0.016, here.along);
      bristle(branch, wide * 0.4, 0.19, 13, 0.62);
      const end = branch[branch.length - 1];
      if (random() < 0.55) {
        const plume = wander(end.at, end.way, between(2.2, 4.4), 0.17, 0.02, 0.02, end.along);
        yield* feather(plume, between(0.8, 1.6), between(0.95, 1.4));
      }
      for (let one = 0; one < 3; one++) {
        const place = branch[Math.floor(between(0.3, 1) * (branch.length - 1))];
        thread(place.at, place.way.clone().add(new Vector3(between(-0.7, 0.7), between(-0.7, 0.2), between(-0.7, 0.7))), between(6, 14), between(0.6, 1.2), place.along, 2);
      }
    }
    // Threads from the root itself, more of them toward its end, and a brush of them at the tip.
    for (let one = 0; one < 11; one++) {
      const place = line[Math.floor((1 - (1 - random()) * random() ** 0.6 * 0.9) * (line.length - 1))];
      thread(place.at, place.way.clone().add(new Vector3(between(-0.8, 0.8), between(-0.9, 0.1), between(-0.8, 0.8))), between(7, 18), between(0.6, 1.25), place.along, 2);
    }
  }
  /** Above, where the tree itself is not shown, all the roots draw together to one point. */
  const neck = (foot, wide, tall, many) => {
    for (let one = 0; one < many; one++) {
      const [turn, own, light] = [random() * Math.PI * 2, 0.35 + 0.65 * Math.sqrt(random()), between(0.35, 0.95)];
      const [from, wind] = [random() * 0.5, between(-0.5, 0.5)];
      for (let t = from; t < 0.82 + 0.4 * own; t += 0.034 / tall) {
        const out = wide * own * (0.05 + 0.95 * t ** 2.4);
        const side = turn + wind * (1 - t) + 0.05 * Math.sin(t * 14 + turn * 5);
        add(foot.x + Math.cos(side) * out, foot.y + tall * (1 - t) - 1.05, foot.z + Math.sin(side) * out, light * (0.16 + 0.5 * t * t), 0.020, t * tall * 0.35);
      }
    }
  };
  neck(new Vector3(0, 0, 0), 2.5, 3.6, 900 * density);

  // The meeting.
  ({ dots, black } = meet);
  /** A root on its way to a hand, over its hold and a little beyond, winding round the other. `half` tells which of the two it is. */
  const arm = function* (from, hand, half, wide, full, leaves = false) {
    yield;
    const there = new Vector3().copy(hand.at).sub(from);
    const flat = there.clone().setY(0).normalize();
    const bent = from.clone().lerp(hand.at, 0.45);
    // Roots hang on their way, boughs rise.
    bent.y = leaves ? Math.max(from.y, hand.at.y) + 0.5 : Math.min(from.y, hand.at.y) - 1.2;
    const [sway, up] = [new Vector3(-flat.z, 0, flat.x), new Vector3(0, 1, 0)];
    const [long, past, step] = [there.length() * 1.06, 2.9, 0.2];
    const places = [];
    const seed = random() * 9;
    for (let gone = 0; gone <= long + past; gone += step) {
      const t = Math.min(1, gone / long);
      const over = gone - long;
      const place = from.clone().multiplyScalar((1 - t) ** 2).addScaledVector(bent, 2 * t * (1 - t)).addScaledVector(hand.at, t * t);
      if (over > 0) place.addScaledVector(flat, over);
      const wild = Math.min(1, gone / 3) * Math.min(1, Math.max(0, -over / 4));
      place.addScaledVector(sway, 0.45 * Math.sin(gone * 0.7 + seed) * wild);
      place.y += 0.35 * Math.sin(gone * 0.9 + seed * 2) * wild;
      // Both wind the same way round the line between them, on opposite sides of it.
      const close = Math.max(0, 1 - Math.abs(over) / 3.4);
      const turn = over * hand.twist * (half ? -1 : 1) + (half ? Math.PI : 0);
      const round = (hand.fine ? (leaves ? 0.30 : 0.25) : 0.36) * Math.min(1, close * 2.2);
      place.addScaledVector(sway, Math.cos(turn) * round * (half ? -1 : 1) * -1).addScaledVector(up, Math.sin(turn) * round);
      places.push({ at: place, along: gone * met / long, t: 0.85 * gone / (long + past) + 0.46 * Math.min(1, Math.max(0, (over - past + 1.6) / 1.6)) ** 1.5 });
    }
    const line = places.map((one, index) => ({ ...one, way: new Vector3().subVectors(places[Math.min(places.length - 1, index + 1)].at, places[Math.max(0, index - 1)].at).normalize() }));
    solid(line, wide * 0.5);
    if (leaves) {
      const from = hand.fine ? line.findIndex(({ along }) => along > met - 5) : line.length - 1;
      ridged(line.slice(0, from + 1), wide * 0.72, 12, 0.14, 0.026, 1.6);
      if (hand.fine) ridged(line.slice(from), wide * 0.72, 52, 0.045, 0.013, 1.7);
      // Leaves all the way, but for where they hold each other, and a tuft at the end.
      for (let at = 9; at < line.length; at += 2) {
        const here = line[at];
        const off = here.at.distanceTo(hand.at);
        if (off < 1.5) {
          // Small young ones where they hold each other.
          if (hand.fine) leafy(here.at, here.way.clone().addScaledVector(sway, between(-1.2, 1.2)), between(0.5, 0.85), between(0.8, 1.2), here.along, true);
          continue;
        }
        for (const side of [-1, 1]) {
          const go = here.way.clone().multiplyScalar(0.7).addScaledVector(sway, side * between(0.5, 1.1));
          leafy(here.at, go, between(0.9, 1.6) * (off < 3 ? 0.75 : 1), between(0.8, 1.25), here.along, hand.fine && off < 6);
        }
      }
    } else if (hand.fine) {
      // From close by: the two thick roots, bark and all.
      const from = line.findIndex(({ along }) => along > met - 6);
      bristle(line.slice(0, from + 1), wide, 0.26, 13, 1.2);
      barked(line.slice(from), wide);
    } else bristle(line, wide, 0.26, 13 * full, 1.2);
    // Fingers: fine threads that close round the other one.
    for (let finger = 0; finger < (leaves ? 9 : hand.fine ? 34 : 10); finger++) {
      const [start, tight, spin] = [between(-2.4, 0.8), hand.fine ? between(0.42, 0.68) : between(0.5, 0.95), between(0.9, 2.2) * (half ? -1 : 1)];
      const turned = random() * Math.PI * 2;
      for (let go = 0; go < between(2.6, 4.4); go += hand.fine ? 0.012 : 0.028) {
        const [over, opens] = [start + go, Math.min(1, go / 0.7)];
        const turn = turned + go * spin;
        const place = hand.at.clone().addScaledVector(flat, over).addScaledVector(sway, Math.cos(turn) * tight * opens).addScaledVector(up, Math.sin(turn) * tight * opens);
        add(place.x, place.y, place.z, hand.fine ? 0.8 : 1.1, hand.fine ? 0.012 : 0.026, met + over + 1.2);
      }
    }
    if (leaves) return;
    // Branches and threads on the way there.
    for (let at = 12; at < line.length - 16; at += Math.round(between(9, 15) / full)) {
      const here = line[at];
      const out = here.way.clone().add(new Vector3(between(-0.8, 0.8), between(-0.9, 0.3), between(-0.8, 0.8)));
      const branch = wander(here.at, out, between(1.4, 3.2), 0.2, 0.035, 0.016, here.along);
      bristle(branch, wide * 0.4, 0.17, 9 * full, 0.7);
      thread(branch[branch.length - 1].at, out, between(3, 8), between(0.6, 1.1), here.along + 1.5, 1);
    }
  };
  for (const hand of hands) {
    const flat = hand.at.clone().setY(0).normalize();
    const full = others.find(({ foot }) => foot === hand.foot).full;
    yield* arm(flat.clone().multiplyScalar(1.9).setY(-1.1), hand, 0, hand.fine ? 0.36 : 0.24, full);
    yield* arm(hand.foot.clone().addScaledVector(flat, -1.0).add(new Vector3(0, -0.9, 0)), hand, 1, hand.fine ? 0.36 : 0.24, full);
  }
  // The other trees have roots of their own.
  for (const { foot, full } of others) {
    yield;
    neck(foot, 1.3, 2.6, 380 * density * full);
    for (let root = 0; root < 12; root++) {
      yield;
      const turn = root * 2.39996 + foot.x;
      const steep = 0.35 + 1.3 * (root * 5 % 12) / 12;
      const out = new Vector3(Math.cos(turn), -steep, Math.sin(turn));
      const line = wander(foot.clone().add(new Vector3(out.x * 1.0, -0.8, out.z * 1.0)), out, between(6, 10), 0.24, 0.028, 0.012, 1);
      solid(line, 0.05);
      bristle(line, 0.12, 0.21, 9 * full, 0.8);
      for (let one = 0; one < 7 * full; one++) {
        const place = line[Math.floor(between(0.3, 1) * (line.length - 1))];
        thread(place.at, place.way.clone().add(new Vector3(between(-0.8, 0.8), between(-0.9, 0.1), between(-0.8, 0.8))), between(4, 9), between(0.5, 1), place.along, 1);
      }
      if (root % 3 === 0) yield* feather(wander(line[line.length - 1].at, line[line.length - 1].way, between(2, 3.4), 0.2, 0.02, 0.02, 10), between(0.7, 1.2), 0.8);
    }
  }

  // The core of the trunk: strands come in from the roots all round, wind about each other, and part again under the crown.
  ({ dots, black } = core);
  const soft = (from, to, y) => { const t = Math.min(1, Math.max(0, (y - from) / (to - from))); return t * t * (3 - 2 * t); };
  /** One strand, `out` metres from the middle where it is wound, `spin` how fast it goes round. */
  const strand = (phase, out, spin, top, step) => {
    const places = [];
    let along = 0;
    for (let y = -0.9; y <= top; y += step) {
      const wild = 0.05 * Math.sin(y * 1.3 + phase * 5);
      const round = out + (2.5 - out) * (1 - soft(-0.6, 2.4, y)) + (1.15 - out) * 0.75 * soft(10.5, 16, y) + wild;
      const turn = phase + spin * Math.max(0, y - 0.6);
      const [mx, mz] = middle(y);
      const at = new Vector3(mx + Math.cos(turn) * round, y, mz + Math.sin(turn) * round);
      if (places.length) along += at.distanceTo(places[places.length - 1].at);
      places.push({ at, along, y, t: 0.12 + 0.75 * soft(8, top, y) });
    }
    return places.map((one, index) => ({ ...one, way: new Vector3().subVectors(places[Math.min(places.length - 1, index + 1)].at, places[Math.max(0, index - 1)].at).normalize() }));
  };
  for (let one = 0; one < 5; one++) {
    yield;
    const line = strand(one / 5 * Math.PI * 2, 0.46, 0.62, 16.5, 0.16);
    const [from, to] = [line.findIndex(({ y }) => y > 1.8), line.findIndex(({ y }) => y > 8)];
    solid(line, 0.17);
    bristle(line.slice(0, from + 1), 0.30, 0.2, 14, 0.9);
    barked(line.slice(from, to + 1), 0.30);
    bristle(line.slice(to), 0.30, 0.2, 14, 0.9);
  }
  // Thinner ones wind round those, the other way.
  for (let one = 0; one < 7; one++) {
    yield;
    const line = strand(one / 7 * Math.PI * 2 + 0.3, 0.86, -0.38, between(13, 17), 0.16);
    solid(line, 0.04);
    bristle(line, 0.08, 0.10, 26, 1.1, 2);
    ridged(line, 0.09, 6, 0.1, 0.014, 1.5);
  }
  // And fine threads, over all of it.
  for (let one = 0; one < 90 * density; one++) {
    if (one % 10 === 0) yield;
    const line = strand(random() * 7, between(0.75, 1.25), between(0.25, 0.9) * (random() < 0.5 ? -1 : 1), between(6, 17), 0.12);
    const light = between(0.35, 0.8);
    for (let at = 1; at < line.length; at++) {
      const [last, here] = [line[at - 1], line[at]];
      const count = Math.ceil(last.at.distanceTo(here.at) / 0.028);
      for (let k = 0; k < 1; k += 1 / count) add(last.at.x + (here.at.x - last.at.x) * k, last.at.y + (here.at.y - last.at.y) * k, last.at.z + (here.at.z - last.at.z) * k, light, 0.013, last.along);
    }
  }

  /** The upper part of one of the other trees: its trunk between two heights, and a few boughs of its own. */
  const neighbour = function* (foot, low, top) {
    const line = [];
    for (let y = low; y <= top; y += 0.5) line.push({ at: new Vector3(foot.x + 0.25 * Math.sin(y * 0.2), y, foot.z + 0.2 * Math.sin(y * 0.17)), way: new Vector3(0, 1, 0), along: 0.5 + (y - low) * 0.45, t: 0.35 * y / 38 + 0.95 * Math.max(0, (y - 27) / 11) ** 1.4 });
    solid(line, 0.92);
    ridged(line, 1.24, 34, 0.09, 0.030, 2.4);
    for (let bough = 0; bough < 9; bough++) {
      yield;
      const place = line[Math.floor((0.08 + 0.88 * bough / 9) * (line.length - 1))];
      const turn = bough * 2.4 + foot.x;
      const long = between(5, 7.5) * (1 - 0.35 * place.at.y / 36);
      const way = new Vector3(Math.cos(turn), 0.42, Math.sin(turn));
      const out = wander(place.at.clone().addScaledVector(way, 0.7), way, long, 0.25, 0.02, 0.016, place.along);
      solid(out, 0.14);
      ridged(out, 0.2, 7, 0.16, 0.028, 2.2);
      for (let at = 6; at < out.length; at += 2) {
        for (const side of [-1, 1]) leafy(out[at].at, new Vector3(Math.cos(turn + side * between(0.5, 1.2)), 0, Math.sin(turn + side * between(0.5, 1.2))), between(1.0, 1.9), between(0.7, 1.2), out[at].along);
      }
    }
  };
  for (const [own, places, low, top] of [[boughs, boughHands, 0, 25], [crown, crownHands, 13, 38]]) {
    ({ dots, black } = own);
    holds = places;
    for (const { foot } of others.slice(0, 2)) yield* neighbour(foot, low, top);
    for (const hand of places) {
      // From the bough of the giant that ends nearest to it.
      const [from] = limbs.map((limb) => limb[8]).sort((a, b) => a.distanceTo(hand.at) + 3 * Math.max(0, a.y - hand.at.y) - b.distanceTo(hand.at) - 3 * Math.max(0, b.y - hand.at.y));
      const wide = hand.fine ? 0.66 : 0.36;
      yield* arm(from.clone(), hand, 0, wide, 1, true);
      const flat = hand.at.clone().sub(hand.foot).setY(0).normalize();
      yield* arm(new Vector3(hand.foot.x, hand.at.y - 1.6, hand.foot.z).addScaledVector(flat, 0.6), hand, 1, wide, 1, true);
    }
  }
  return { own, meet, core, boughs, crown, mark: mark.at };
}

/** Puts the grains in the order in which they grow, so that only those that are there need to be drawn. `upTo` tells how many have, by a tenth of a metre. */
function inOrder({ position, grain, hold }, end) {
  const slots = Math.ceil(end * 10) + 1;
  const slotOf = (at) => Math.min(slots - 1, Math.max(0, Math.floor(grain[at * 4 + 3] * 10)));
  const upTo = new Uint32Array(slots + 1);
  for (let at = 0; at < hold.length; at++) upTo[slotOf(at) + 1]++;
  for (let slot = 0; slot < slots; slot++) upTo[slot + 1] += upTo[slot];
  const next = upTo.slice();
  const sorted = { position: new Float32Array(position.length), grain: new Float32Array(grain.length), hold: new Float32Array(hold.length) };
  for (let at = 0; at < hold.length; at++) {
    const to = next[slotOf(at)]++;
    for (let k = 0; k < 3; k++) sorted.position[to * 3 + k] = position[at * 3 + k];
    for (let k = 0; k < 4; k++) sorted.grain[to * 4 + k] = grain[at * 4 + k];
    sorted.hold[to] = hold[at];
  }
  return { ...sorted, upTo };
}

/** `middle` tells where the middle of the trunk lies, by height (see giant.js), and `limbs` are its boughs. */
export function* createGiantRoots({ uTime, uHeight, density, middle, limbs }) {
  const { own, meet, core, boughs, crown, mark } = yield* grow(density, middle, limbs);
  const uFar = { value: 19 };
  const group = new Group();
  const show = ({ dots, black }, end, sway = 1, dim = 1) => {
    const [uGrown, uQuiet, uJoined] = [{ value: 0 }, { value: 0 }, { value: 0 }];
    const body = new BufferGeometry();
    body.setAttribute("position", new Float32BufferAttribute(black.position, 3));
    body.setAttribute("along", new Float32BufferAttribute(black.along, 1));
    body.setIndex(black.index);
    // The dark inside of each grows with it, a little behind its tip.
    const solids = new Mesh(body, new ShaderMaterial({
      uniforms: { uGrown }, side: DoubleSide,
      vertexShader: `
        attribute float along;
        varying float vAlong;
        void main() {
          vAlong = along;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uGrown;
        varying float vAlong;
        void main() {
          if (vAlong > uGrown - 0.8) discard;
          gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
        }
      `,
    }));
    solids.renderOrder = -1;
    const { position, grain, hold, upTo } = inOrder(dots, end);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(position, 3));
    geometry.setAttribute("grain", new BufferAttribute(grain, 4));
    geometry.setAttribute("hold", new BufferAttribute(hold, 1));
    const points = new Points(geometry, new ShaderMaterial({
      uniforms: { uTime, uHeight, uGrown, uQuiet, uFar, uJoined, uEnd: { value: end - 1 }, uSway: { value: sway }, uDim: { value: dim }, ...signalUniforms }, vertexShader, fragmentShader, blending: AdditiveBlending, transparent: true, depthWrite: false,
    }));
    points.renderOrder = 3;
    group.add(solids, points);
    return (grown, joined = 0, quiet = 0) => {
      uJoined.value = joined;
      uQuiet.value = quiet;
      points.visible = grown > 0;
      solids.visible = grown > 0;
      uGrown.value = grown * end;
      geometry.setDrawRange(0, upTo[Math.min(upTo.length - 1, Math.ceil(grown * end * 10) + 1)]);
    };
  };
  const growOwn = show(own, longest);
  yield;
  const growActs = [];
  for (const [own, end, sway, dim] of [[meet, 21, 1], [core, 26, 0, 0.42], [boughs, 21, 0], [crown, 21, 0]]) {
    yield;
    growActs.push(show(own, end, sway, dim));
  }
  for (const object of group.children) object.frustumCulled = false;
  group.visible = false;
  return {
    group,
    /** The place on it that is marked (see nodes.js), from the foot of the giant. */
    mark,
    /** Where the climb is (see climbAt in journey.js). */
    update(climb) {
      const { grown = 0, acts = [], away: far = 19 } = climb ?? {};
      group.visible = grown > 0 || acts.some((act) => act.grown > 0);
      if (!group.visible) return;
      growOwn(grown, acts[0].joined, Math.min(1, acts[0].grown * 1.6));
      acts.forEach((act, index) => growActs[index](act.grown, act.joined));
      uFar.value = far;
    },
  };
}
