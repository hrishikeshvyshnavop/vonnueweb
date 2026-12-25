import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, Vector3 } from "three";
import { clientGiants, clientSoilHeight, forestFloor, forestRandom, heroGiant, walkTrees } from "./forest-geometry";

// The mycorrhizal network: the fungus that lives on the roots of a forest and joins every tree in
// it. Hair-fine threads fan out from each tree's foot and weave from tree to tree, and light runs
// along them: warm light is food, sent out by the giants and climbing into the young trees; cool
// light is signals, coming back. All of it is points on curves, brightened by travelling pulses.

const vertexShader = `
  attribute vec4 flow; // how far along its thread in metres, the pulse's offset, 1 for a signal, when it grows (0-1)
  attribute vec2 grain; // size, brightness
  uniform float uTime;
  uniform float uNetwork;
  uniform float uSection;
  uniform float uHeight;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vPulse;
  void main() {
    float signal = flow.z;
    // One pulse every few metres, bright at its head with a tail thinning out behind it.
    float turn = fract(flow.x / 3.4 - uTime * mix(0.19, 0.26, signal) + flow.y);
    float pulse = pow(turn, 16.0) * (1.0 - smoothstep(0.99, 1.0, turn));
    // The threads' own tips glow while the network is still growing.
    float tip = (1.0 - smoothstep(0.0, 0.07, uNetwork - flow.w)) * step(uNetwork, 0.995);
    vPulse = max(pulse, tip * 0.6);
    vec3 thread = mix(vec3(0.20, 0.33, 0.68), vec3(0.42, 0.56, 0.86), grain.y);
    vec3 light = mix(vec3(1.0, 0.58, 0.20), vec3(0.12, 0.86, 0.80), signal);
    vColor = thread * (0.16 + 0.34 * grain.y) * (1.0 - vPulse * 0.8) + light * vPulse * 0.4;
    vec3 place = position;
    place.y += sin(uTime * 0.5 + position.x * 1.7 + position.z * 2.3) * 0.006;
    vec4 view = modelViewMatrix * vec4(place, 1.0);
    gl_Position = projectionMatrix * view;
    float depth = max(0.3, -view.z);
    vColor *= exp(-max(0.0, depth - 6.0) * 0.05);
    float wide = grain.x * (1.0 + 2.2 * vPulse) * uHeight * projectionMatrix[1][1] * 0.5 / depth;
    gl_PointSize = clamp(wide, 1.0, 9.0 * uPixelRatio);
    float seed = fract(flow.y * 37.7 + flow.x * 91.3);
    if (flow.w > uNetwork || seed >= uSection) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }
`;
const fragmentShader = `
  varying vec3 vColor;
  varying float vPulse;
  void main() {
    float radius = length(gl_PointCoord - 0.5) * 2.0;
    if (radius > 1.0) discard;
    float soft = mix(1.0 - radius * radius, exp(-radius * radius * 4.0), vPulse);
    // These are screen colours already: the threads add up where they cross, so each is kept faint.
    gl_FragColor = vec4(vColor, soft * 0.8);
  }
`;

export function createMycelium(density, { uTime, uNetwork, uSection, uHeight, uPixelRatio }) {
  const random = forestRandom(60413);
  const between = (min, max) => min + random() * (max - min);
  const positions = [];
  const flows = [];
  const grains = [];
  const spacing = 0.013 / Math.max(0.4, density);
  const put = (point, along, phase, signal, order, size, bright) => {
    positions.push(point.x, point.y, point.z);
    flows.push(along, phase, signal, order);
    grains.push(size, bright);
  };

  const trees = [
    ...clientGiants.map(({ base, scale }, index) => ({ foot: base.clone(), scale, hero: index === heroGiant })),
    ...walkTrees.filter(([, distance, scale]) => scale < 1 && distance > 18).map(([x, distance, scale]) => ({
      foot: new Vector3(x, forestFloor(x, distance), -distance), scale, young: true,
    })),
    ...walkTrees.filter(([x, distance, scale]) => scale > 1 && Math.abs(x) > 11 && Math.abs(distance - 21) < 1.6).map(([x, distance, scale]) => ({
      foot: new Vector3(x, forestFloor(x, distance), -distance), scale: scale * 0.6,
    })),
  ];
  const giants = trees.slice(0, clientGiants.length);
  const young = trees.filter((tree) => tree.young);
  const outer = trees.filter((tree) => !tree.young && !giants.includes(tree));
  // The threads keep to the near side of the earth's cut face, where they can be seen.
  const near = (z) => Math.min(-18.2, Math.max(-20.25, z));

  // A side thread: a short wandering hair that thins out to nothing, sometimes forking again.
  const hair = (from, heading, length, along, phase, signal, order, level) => {
    const at = from.clone();
    const way = heading.clone().normalize();
    const steps = Math.max(4, Math.round(length / spacing));
    const forkAt = level < 2 ? Math.round(steps * between(0.25, 0.65)) : -1;
    for (let step = 0; step < steps; step++) {
      way.x += between(-0.13, 0.13);
      way.y += between(-0.13, 0.13);
      way.z += between(-0.1, 0.1);
      way.normalize();
      at.addScaledVector(way, spacing);
      if (at.y > clientSoilHeight - 0.04) way.y = -Math.abs(way.y);
      const gone = step / steps;
      put(at, along + step * spacing, phase, signal, Math.min(0.97, order + gone * length * 0.12), 0.015 * (1 - gone * 0.5), (1 - gone) * 0.7);
      if (step === forkAt) {
        const aside = way.clone().add(new Vector3(between(-0.9, 0.9), between(-0.9, 0.5), between(-0.5, 0.5)));
        hair(at, aside, length * between(0.4, 0.75), along + step * spacing, phase, signal, Math.min(0.97, order + gone * length * 0.12), level + 1);
      }
    }
  };

  // A cord between two trees: a bundle of threads that leave one root together, wander apart and
  // cross on the way, and gather again at the other.
  const cord = (from, to, threads, start) => {
    const reach = (tree, toward) => {
      const side = Math.sign(toward.foot.x - tree.foot.x) || 1;
      const out = tree.young ? 0.05 : 0.5 * tree.scale;
      return new Vector3(tree.foot.x + side * out, Math.min(tree.foot.y, clientSoilHeight) - (tree.young ? 0.12 : 0.42 * tree.scale), near(tree.foot.z + (tree.young ? 0.15 : 0.55)));
    };
    const a = reach(from, to);
    const b = reach(to, from);
    const length = a.distanceTo(b) * 1.12;
    const sag = 0.16 + length * 0.13;
    for (let thread = 0; thread < threads; thread++) {
      const signal = thread % 3 === 2 ? 1 : 0;
      const phase = random();
      const drop = sag * between(0.35, 1.5);
      const waves = Array.from({ length: 4 }, (_, wave) => ({
        turns: (wave + 1) * between(0.8, 1.5), y: between(0, 6.28), z: between(0, 6.28), tall: between(0.05, 0.16) / (1 + wave * 0.55),
      }));
      const bright = between(0.35, 1);
      const steps = Math.round(length / spacing);
      const point = new Vector3();
      const before = new Vector3();
      let next = random() * 0.12;
      for (let step = 0; step <= steps; step++) {
        const u = step / steps;
        const free = Math.sin(u * Math.PI);
        before.copy(point);
        point.lerpVectors(a, b, u);
        point.y -= drop * free;
        for (const wave of waves) {
          point.y += Math.sin(u * wave.turns * 6.28 + wave.y) * wave.tall * free * Math.min(1.6, length * 0.45);
          point.z += Math.sin(u * wave.turns * 6.28 + wave.z) * wave.tall * free * 2.2;
        }
        point.y = Math.min(point.y, clientSoilHeight - 0.05);
        const order = start + u * 0.5;
        // Food runs from the first tree to the second; signals come back the other way.
        const along = (signal ? 1 - u : u) * length;
        put(point, along, phase, signal, order, 0.018, bright);
        if (step && u > next) {
          next = u + between(0.05, 0.13) * 3 / length;
          const heading = point.clone().sub(before).normalize().multiplyScalar(signal ? -0.7 : 0.7)
            .add(new Vector3(between(-0.5, 0.5), between(-1.1, 0.7), between(-0.5, 0.5)));
          hair(point, heading, between(0.18, 0.7), along, phase, signal, order, 1);
        }
      }
    }
  };

  // The fan at a tree's foot, where the fungus wraps its root tips.
  const fan = ({ foot, scale, young: small, hero }) => {
    const arms = small ? 22 : hero ? 46 : 32;
    for (let arm = 0; arm < arms; arm++) {
      const angle = Math.PI * (1.04 + 0.92 * (arm + random()) / arms);
      const heading = new Vector3(Math.cos(angle), Math.sin(angle) * 0.8, between(-0.35, 0.45));
      const from = new Vector3(foot.x, Math.min(foot.y, clientSoilHeight) - (small ? 0.06 : 0.3 * scale), near(foot.z + 0.2)).addScaledVector(heading, small ? 0.04 : 0.45 * scale);
      hair(from, heading, (small ? between(0.35, 0.8) : between(0.7, 1.5) * scale), 0, random(), random() < 0.4 ? 1 : 0, small ? 0.5 : 0.02, 0);
    }
  };

  // Food reaching a young tree climbs on up its trunk into the leaves.
  const climb = ({ foot, scale }) => {
    for (let thread = 0; thread < 9; thread++) {
      const phase = random();
      const turn = random() * 6.28;
      const height = scale * between(1.9, 2.7);
      const steps = Math.round(height / spacing);
      for (let step = 0; step < steps; step++) {
        const u = step / steps;
        const round = turn + u * 1.8;
        const wide = scale * (0.36 - 0.1 * Math.min(1, u * 2));
        put(new Vector3(foot.x + Math.cos(round) * wide, foot.y - 0.05 + u * height, foot.z + Math.sin(round) * wide), step * spacing, phase, 0, 0.72 + u * 0.25, 0.012, 0.25);
      }
    }
  };

  trees.forEach(fan);
  young.forEach(climb);
  const [first, hero, last] = giants;
  cord(hero, first, 15, 0.08);
  cord(hero, last, 15, 0.08);
  young.forEach((tree) => {
    cord(hero, tree, 9, 0.14);
    cord(tree.foot.x < hero.foot.x ? first : last, tree, 7, 0.2);
  });
  outer.forEach((tree) => cord(tree.foot.x < hero.foot.x ? first : last, tree, 9, 0.42));

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("flow", new Float32BufferAttribute(flows, 4));
  geometry.setAttribute("grain", new Float32BufferAttribute(grains, 2));
  const points = new Points(geometry, new ShaderMaterial({
    vertexShader, fragmentShader,
    uniforms: { uTime, uNetwork, uSection, uHeight, uPixelRatio },
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  }));
  points.frustumCulled = false;
  points.renderOrder = 20;
  return points;
}
