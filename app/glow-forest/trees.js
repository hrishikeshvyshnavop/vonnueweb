import {
  AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Frustum, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh,
  Matrix4, MeshBasicMaterial, Points, Quaternion, ShaderMaterial, Sphere, Vector3,
} from "three";
import { gathering } from "./gathering";
import { forestLength, heightAt, pathAt, seeded } from "./valley";

// The trees, all particles: tall straight trunks, almost black, with only their edges picked out in
// grains, and high above, layer on layer of beech leaves, every leaf nothing but a few fine dots of teal light in the shape of a leaf.
// Inside each trunk and bough is a black, unseen shape that hides what lies behind the tree.

const kinds = 4;
const storeyCount = 6;
const storeyHeight = 4.8; // metres
const up = new Vector3(0, 1, 0);
const at = new Vector3();

function shuffle(list, random) {
  for (let index = list.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [list[index], list[other]] = [list[other], list[index]];
  }
  return list;
}

/**
 * One spray, as a beech carries them: a twig with side twigs to left and right in one flat, drooping
 * plane, and small leaves along each. A leaf is six fine dots: its stalk, its two broad sides, its
 * middle and its tip, brightest at the tip; black between them hides the leaves behind. `add` takes each grain.
 */
function leafSpray(add, random, { root, out, side, long, light, height }) {
  const spot = new Vector3();
  const rise = 0.1 + random() * 0.2;
  const droop = 0.62 + random() * 0.4;
  const tilt = (random() - 0.5) * 0.5;
  // A place on the spray, by how far out it is and how far to the side: the edges hang lowest.
  const place = (x, across) => {
    spot.copy(root).addScaledVector(out, x).addScaledVector(side, across);
    spot.y += rise * x - droop * x * x / long - 0.9 * across * across / long + tilt * across;
    return spot;
  };
  const leaf = (x, across, ahead, aside, bright) => {
    const size = 0.085 * (0.75 + random() * 0.5);
    const drop = random() * 0.05;
    const seed = random();
    // How far along the leaf each dot is, how far off its middle line, how bright, and which tier.
    const dot = (along, off, shine, tier) => {
      place(x + (ahead * along - aside * off) * size, across + (aside * along + ahead * off) * size);
      add({ x: spot.x, y: spot.y - drop - along * along * size * 0.4, z: spot.z, a: bright * shine, b: seed, c: height }, tier);
    };
    const often = random();
    dot(1, 0, 1.15, often < 0.55 ? 0 : 1);
    dot(0.55, 0.26, 0.8, often < 0.3 ? 0 : 1);
    dot(0.55, -0.26, 0.8, often > 0.75 ? 0 : 1);
    dot(0.5, 0, 0.6, 2);
    dot(0.05, 0, 0.55, 2);
    place(x + ahead * size * 0.5, across + aside * size * 0.5);
    add({ x: spot.x, y: spot.y - drop - size * 0.1, z: spot.z, a: -1, b: seed, c: height }, often < 0.4 ? 0 : 1);
  };
  const gap = 0.115;
  const twigs = Math.round(long / gap);
  for (let twig = 1; twig <= twigs; twig++) {
    const u = twig / twigs;
    const hand = twig % 2 ? 1 : -1;
    // Widest a third of the way out, narrowing to a point, but never evenly.
    const reach = long * 0.5 * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * u ** 0.8)) * (0.55 + random() * 0.6) + 0.05;
    const lean = 0.75 + random() * 0.25;
    const count = Math.max(1, Math.round(reach / 0.058));
    for (let index = 0; index < count; index++) {
      const t = (index + 0.5 + random() * 0.4) / count;
      const turn = index % 2 ? 0.55 : -0.55;
      leaf(u * long + t * reach * lean, hand * t * reach, 0.8 - turn * 0.5, hand * (0.6 + turn), light * (0.16 + 0.62 * u + 0.42 * t));
    }
  }
}

/** One kind of tree, in metres: its black core, the grains of its bark and its leaves. */
function growTree(kind) {
  const random = seeded(7919 + kind * 433);
  const tall = 25 + kind * 1.6;
  const bend = [random() * 6, 0.12 + random() * 0.22];
  const middle = (y, out) => out.set(
    (Math.sin(y * 0.16 + bend[0]) - Math.sin(bend[0])) * bend[1], y, (Math.cos(y * 0.13 + bend[0]) - Math.cos(bend[0])) * bend[1],
  );
  // The foot spreads a little where it goes into the ground.
  const girth = (y) => (1 - 0.86 * Math.max(0, y) / tall) * (1 + 0.55 * Math.exp(-Math.max(0, y) * 2.6)) * 0.27;

  const core = { position: [], index: [] };
  const arms = { position: [], index: [] };
  const sides = 9;
  const rings = [-0.8, 0, 0.35, 1.1, 4, 7, 10, 13, 16, 19, 22, tall];
  rings.forEach((y, ring) => {
    middle(y, at);
    for (let side = 0; side < sides; side++) {
      const turn = side / sides * Math.PI * 2;
      core.position.push(at.x + Math.cos(turn) * girth(y) * 0.97, y, at.z + Math.sin(turn) * girth(y) * 0.97);
      if (!ring) continue;
      const now = ring * sides + side;
      const next = ring * sides + (side + 1) % sides;
      core.index.push(now - sides, now, next - sides, next - sides, now, next);
    }
  });
  // The boughs too are black, and show only against the light of the leaves.
  const bough = (points, radii) => {
    const first = arms.position.length / 3;
    points.forEach((point, ring) => {
      for (let corner = 0; corner < 3; corner++) {
        const turn = corner / 3 * Math.PI * 2;
        arms.position.push(point.x + Math.cos(turn) * radii[ring], point.y + Math.sin(turn) * radii[ring], point.z + Math.sin(turn + 1) * radii[ring]);
        if (!ring) continue;
        const now = first + ring * 3 + corner;
        const next = first + ring * 3 + (corner + 1) % 3;
        arms.index.push(now - 3, now, next - 3, next - 3, now, next);
      }
    });
  };

  // Bark: grains in long upright runs, as its ridges are, thickest low down where the eye passes.
  const bark = [];
  for (let run = 0; run < 300; run++) {
    const from = -0.1 + random() ** 1.8 * (tall - 1);
    const long = 0.35 + random() * 1.5;
    const turn = random() * Math.PI * 2;
    const light = 0.35 + random() * 0.65;
    for (let grain = 0; grain < 16; grain++) {
      const y = from + long * (grain + random() * 0.5) / 16;
      const round = turn + Math.sin(y * 1.7 + run) * 0.07;
      middle(y, at);
      bark.push({ x: at.x + Math.cos(round) * girth(y), y, z: at.z + Math.sin(round) * girth(y), a: round, b: light, c: random() });
    }
  }

  // The crown is kept in storeys, one above another, so only those in view are drawn; and each storey
  // in tiers, all evenly spread, so that drawn with fewer it still looks combed.
  const storeys = Array.from({ length: storeyCount }, () => [[], [], []]);
  let tiers = storeys[0];
  const add = (grain, tier) => tiers[tier].push(grain);
  const layers = 14;
  const out = new Vector3();
  const side = new Vector3();
  for (let layer = 0; layer < layers; layer++) {
    // The boughs come off the trunk in layers, with dark between one and the next.
    const level = 0.21 + 0.76 * (layer + random() * 0.35) / layers;
    const begin = random() * Math.PI * 2;
    for (let limb = 0; limb < 3; limb++) {
      const height = level + (random() - 0.5) * 0.014;
      tiers = storeys[Math.min(storeyCount - 1, Math.floor(height * tall / storeyHeight))];
      const from = middle(height * tall, new Vector3());
      const round = begin + (limb + (random() - 0.5) * 0.5) * Math.PI * 2 / 3;
      // Longest low in the crown, short at the tip.
      const long = (0.5 + 2.5 * Math.sin(Math.PI * Math.min(1, 0.38 + (height - 0.21) * 0.78))) * (0.65 + random() * 0.55);
      const rise = 0.18 + random() * 0.3;
      const droop = 0.25 + random() * 0.25;
      const place = (t, to) => to.set(from.x + Math.cos(round) * long * t, from.y + long * (rise * t - droop * t * t), from.z + Math.sin(round) * long * t);
      bough([0, 0.35, 0.7, 1].map((t) => place(t, new Vector3())), [0.045, 0.03, 0.018, 0.006]);
      const light = 0.65 + random() * 0.6;
      const count = Math.round(2 + long * 1.7);
      for (let index = 0; index < count; index++) {
        const t = 0.18 + 0.82 * (index + 0.4 + random() * 0.4) / count;
        place(t, at);
        // They fan out to either side of the bough, and run on past its end.
        const turn = round + (index % 2 ? 1 : -1) * (0.1 + random() * 0.6) * (1.25 - t);
        out.set(Math.cos(turn), 0, Math.sin(turn));
        side.set(-Math.sin(turn), 0, Math.cos(turn));
        leafSpray(add, random, { root: at, out, side, long: 1.0 + random() * 0.8, light: light * (0.4 + 0.55 * t + random() * 0.35), height });
      }
    }
  }
  const solid = ({ position, index }) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
    geometry.setIndex(index);
    return geometry;
  };
  return { core: solid(core), arms: solid(arms), bark: shuffle(bark, random), storeys: storeys.map((own) => ({ grains: own.flatMap((tier) => shuffle(tier, random)), tiers: own.map((tier) => tier.length) })) };
}

const instanced = `
  ${gathering}
  attribute vec4 stand; // where the tree stands, and its size
  attribute vec4 trait; // its turn, girth, light and seed
  vec3 planted(vec3 p, float girth) {
    float c = cos(trait.x);
    float s = sin(trait.x);
    p *= vec3(girth, stand.w, girth);
    return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s) + stand.xyz;
  }
`;

const barkVertex = `
  uniform float uTime;
  uniform float uHeight;
  uniform float uGrain;
  attribute vec3 grain; // which way it faces, light, seed
  varying vec3 vLight;
  ${instanced}
  void main() {
    vec3 world = planted(position, trait.y);
    vec4 view = viewMatrix * vec4(world, 1.0);
    float away = -view.z;
    vec3 facing = vec3(cos(grain.x) * cos(trait.x) + sin(grain.x) * sin(trait.x), 0.0, sin(grain.x) * cos(trait.x) - cos(grain.x) * sin(trait.x));
    float front = dot(facing, normalize(vec3(cameraPosition.x - world.x, 0.0, cameraPosition.z - world.z)));
    // Black against the light: only the edges show, and the foot, where the ground's light reaches.
    float edge = pow(clamp(1.0 - front, 0.0, 1.0), 3.0);
    float foot = exp(-max(0.0, position.y) * 1.1);
    // Further in, the air between the trees lends the trunks a little colour.
    float air = smoothstep(10.0, 30.0, away);
    vLight = vec3(0.03, 0.20, 0.23) * grain.y * (0.05 + 0.75 * edge + 0.5 * foot + 0.42 * air) * exp(-max(0.0, away - 6.0) * 0.032);
    // Now and then a single grain catches the light.
    vLight *= 1.0 + 3.0 * step(0.975, grain.z) * (0.6 + 0.4 * sin(uTime + grain.z * 700.0));
    vLight *= gathered(away, position.y / 26.0, grain.z);
    if (front < -0.12) vLight = vec3(0.0);
    gl_PointSize = clamp(0.011 * uGrain * uHeight * projectionMatrix[1][1] * 0.5 / max(0.3, away), 1.2, uHeight * 0.008);
    gl_Position = front < -0.12 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * view;
  }
`;

const leafVertex = `
  uniform float uGlow;
  uniform float uTime;
  uniform float uHeight;
  uniform float uGrain;
  attribute vec3 grain; // light, seed, how high in the tree (0-1)
  varying vec3 vLight;
  ${instanced}
  void main() {
    vec3 world = planted(position, stand.w);
    float seed = fract(grain.y + trait.w);
    // The crowns sway together, and the leaves tremble.
    world.x += sin(uTime * 0.5 + world.x * 0.12 + world.z * 0.09) * 0.06 * grain.z + sin(uTime * 1.3 + world.y * 1.7 + world.z) * 0.02;
    world.y += sin(uTime * 1.0 + world.x * 1.3 + trait.w * 20.0) * 0.025;
    float here = gathered(distance(world, cameraPosition), grain.z, seed);
    world.y -= (1.0 - here) * (1.5 + 3.0 * seed);
    vec4 view = viewMatrix * vec4(world, 1.0);
    float away = -view.z;
    // Brightest where the sprays hang out over the open valley, dimmer toward the tree tops.
    float light = abs(grain.x) * trait.z * mix(1.1, 0.6, smoothstep(0.45, 1.0, grain.z));
    // Deepened, so each layer stands out against the shade of the one behind.
    light = 1.35 * pow(light, 1.7);
    float far = exp(-max(0.0, away - 10.0) * 0.024);
    float pixel = uHeight * projectionMatrix[1][1] * 0.5 / max(0.4, away);
    if (grain.x < 0.0) {
      // Never seen: only black, so that the leaves in front stand clear of those behind.
      vLight = vec3(0.0);
      view.z -= 0.45;
      gl_PointSize = clamp(0.06 * (0.8 + 0.4 * seed) * pow(uGrain, 0.8) * stand.w * pixel, 1.6, uHeight * 0.03);
    } else {
      vec3 color = mix(vec3(0.020, 0.150, 0.215), vec3(0.26, 0.68, 0.80), clamp(light * (0.7 + 0.4 * seed), 0.0, 1.15));
      // Here and there a whole leaf catches the light.
      color += vec3(0.30, 0.42, 0.40) * step(0.965, seed) * light * (0.6 + 0.4 * sin(uTime * (0.8 + seed) + seed * 900.0));
      float size = 0.027 * uGrain * stand.w * pixel;
      // Never smaller than two soft pixels: a dot that would be is dimmed instead.
      float shown = clamp(size, 2.0, uHeight * 0.014);
      vLight = color * far * uGlow * min(1.0, 0.25 + 0.75 * size / shown);
      gl_PointSize = shown;
    }
    vLight *= here;
    gl_Position = here > 0.0 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
  }
`;
const grainFragment = `
  varying vec3 vLight;
  void main() {
    if (length(gl_PointCoord - 0.5) > 0.5) discard;
    gl_FragColor = vec4(vLight, 1.0);
    #include <colorspace_fragment>
  }
`;

// The leaves' dots are soft, and their light adds up, as the ground's does.
const softFragment = `
  varying vec3 vLight;
  void main() {
    gl_FragColor = vec4(vLight * (1.0 - smoothstep(0.08, 0.5, length(gl_PointCoord - 0.5))), 1.0);
    #include <colorspace_fragment>
  }
`;

// How finely a tree is drawn, by how far off it is: the share of its grains, and how much larger
// each is to make up for the ones left out.
const levels = [
  { until: 10, bark: 1, tiers: [1, 1, 1], grain: 1 },
  { until: 19, bark: 0.4, tiers: [1, 1, 0], grain: 1.3 },
  { until: 33, bark: 0.14, tiers: [0.8, 0, 0], grain: 1.8 },
  { until: 70, bark: 0.05, tiers: [0.28, 0, 0], grain: 2.8 },
];

export function createTrees({ uTime, uHeight, uOpen }) {
  const random = seeded(90533);
  const group = new Group();

  // Where the trees stand: scattered, never too close together, and clear of the path.
  const trees = [];
  const cells = new Map();
  const cellAt = (x, ahead) => `${Math.floor(x / 4)},${Math.floor(ahead / 4)}`;
  const crowded = (x, ahead, gap) => {
    for (const i of [-4, 0, 4]) {
      for (const j of [-4, 0, 4]) {
        for (const other of cells.get(cellAt(x + i, ahead + j)) ?? []) {
          if (Math.hypot(other.x - x, other.ahead - ahead) < Math.max(gap, other.gap)) return true;
        }
      }
    }
    return false;
  };
  for (let attempt = 0; attempt < 9000; attempt++) {
    const ahead = -5 + random() * (forestLength + 2);
    const side = (random() * 2 - 1) * (random() < 0.65 ? 14 : 32);
    const x = pathAt(ahead) + side;
    const aside = Math.abs(side);
    if (aside < 4.3 + Math.sin(ahead * 0.31 + Math.sign(side)) * 0.8) continue;
    const gap = aside < 11 ? 2.5 : 4.2;
    if (crowded(x, ahead, gap)) continue;
    const great = random() < 0.2;
    const girth = great ? 1.25 + random() * 0.45 : 0.5 + random() * 0.5;
    const size = great ? 1.05 + random() * 0.2 : 0.72 + random() * 0.32;
    const y = heightAt(x, ahead);
    const turn = random() * Math.PI * 2;
    const light = (0.42 + 0.75 * Math.exp(-Math.max(0, aside - 3) / 9)) * (0.7 + 0.6 * random());
    const tree = {
      x, ahead, gap, kind: trees.length % kinds,
      stand: [x, y, -ahead, size],
      // The trunk keeps its own girth; the crown is not stretched by it.
      trait: [turn, girth, light, random()],
      core: new Matrix4().compose(new Vector3(x, y, -ahead), new Quaternion().setFromAxisAngle(up, turn), new Vector3(girth, size, girth)),
      arms: new Matrix4().compose(new Vector3(x, y, -ahead), new Quaternion().setFromAxisAngle(up, turn), new Vector3(size, size, size)),
      bounds: new Sphere(new Vector3(x, y + 14 * size, -ahead), 15 * size),
    };
    trees.push(tree);
    const cell = cellAt(x, ahead);
    cells.set(cell, [...(cells.get(cell) ?? []), tree]);
  }

  const black = new MeshBasicMaterial({ color: 0x000000, side: DoubleSide });
  const grains = (list) => {
    const position = new Float32Array(list.length * 3);
    const grain = new Float32Array(list.length * 3);
    list.forEach(({ x, y, z, a, b, c }, index) => {
      position.set([x, y, z], index * 3);
      grain.set([a, b, c], index * 3);
    });
    return { position: new Float32BufferAttribute(position, 3), grain: new Float32BufferAttribute(grain, 3), count: list.length };
  };
  const uGlow = { value: 0.34 };
  const parts = Array.from({ length: kinds }, (_, kind) => {
    const own = trees.filter((tree) => tree.kind === kind);
    const grown = growTree(kind);
    const [core, arms] = [grown.core, grown.arms].map((geometry) => {
      const mesh = new InstancedMesh(geometry, black, own.length);
      mesh.frustumCulled = false;
      mesh.renderOrder = -1;
      group.add(mesh);
      return mesh;
    });
    const bark = grains(grown.bark);
    const attributes = () => ["stand", "trait"].map(() => new InstancedBufferAttribute(new Float32Array(own.length * 4), 4));
    // One cloud of grains, drawn once for every tree that needs it.
    const plant = (source, drawn, vertexShader, grain, soft) => {
      const [stand, trait] = attributes();
      const geometry = new InstancedBufferGeometry();
      geometry.setAttribute("position", source.position);
      geometry.setAttribute("grain", source.grain);
      geometry.setAttribute("stand", stand);
      geometry.setAttribute("trait", trait);
      geometry.setDrawRange(0, drawn);
      const points = new Points(geometry, new ShaderMaterial({
        vertexShader, fragmentShader: soft ? softFragment : grainFragment,
        uniforms: { uTime, uHeight, uOpen, uGlow, uGrain: { value: grain } },
        ...(soft && { blending: AdditiveBlending, transparent: true, depthWrite: false }),
      }));
      // What is black goes first, so it can hide what lies behind it.
      points.renderOrder = soft ? 3 : -1;
      points.frustumCulled = false;
      group.add(points);
      return { points, stand, trait, count: 0 };
    };
    // Each storey in two clouds: the unseen black behind its leaves, and the leaves' dots.
    const storeys = grown.storeys.flatMap(({ grains: list, tiers }, storey) => [false, true].map((soft) => {
      const kept = list.map(({ a }) => (a > 0) === soft);
      let from = 0;
      const counts = tiers.map((count) => kept.slice(from, from += count).filter(Boolean).length);
      return { storey, soft, source: grains(list.filter((_, index) => kept[index])), tiers: counts };
    }));
    // The grains are in a shuffled order, so the first of them are always an even share of all.
    const drawn = levels.map((level) => ({
      ...level,
      bark: plant(bark, Math.round(bark.count * level.bark), barkVertex, level.grain),
      storeys: storeys.map(({ storey, soft, source, tiers }) => ({
        storey, cloud: plant(source, Math.round(level.tiers.reduce((sum, share, tier) => sum + share * tiers[tier], 0)), leafVertex, level.grain, soft),
      })),
    }));
    return { own, core, arms, drawn };
  });

  const add = (cloud, tree) => {
    cloud.stand.array.set(tree.stand, cloud.count * 4);
    cloud.trait.array.set(tree.trait, cloud.count * 4);
    cloud.count++;
  };
  const storeyBounds = new Sphere();
  const frustum = new Frustum();
  const view = new Matrix4();
  return {
    group,
    /** Sets out the trees in view, each drawn as finely as its distance asks for. */
    update(camera) {
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const { own, core, arms, drawn } of parts) {
        core.count = arms.count = 0;
        const clouds = drawn.flatMap(({ bark, storeys }) => [bark, ...storeys.map(({ cloud }) => cloud)]);
        for (const cloud of clouds) cloud.count = 0;
        for (const tree of own) {
          const away = Math.hypot(tree.x - camera.position.x, -tree.ahead - camera.position.z);
          const level = drawn.find(({ until }) => away < until);
          if (!level || !frustum.intersectsSphere(tree.bounds)) continue;
          core.setMatrixAt(core.count++, tree.core);
          if (away < 24) arms.setMatrixAt(arms.count++, tree.arms);
          add(level.bark, tree);
          level.storeys.forEach(({ cloud, storey }) => {
            const size = tree.stand[3];
            storeyBounds.center.set(tree.x, tree.stand[1] + (storey + 0.35) * storeyHeight * size, -tree.ahead);
            storeyBounds.radius = 4.6 * size;
            if (frustum.intersectsSphere(storeyBounds)) add(cloud, tree);
          });
        }
        core.instanceMatrix.needsUpdate = arms.instanceMatrix.needsUpdate = true;
        for (const { points, stand, trait, count } of clouds) {
          points.visible = count > 0;
          points.geometry.instanceCount = count;
          if (count) stand.needsUpdate = trait.needsUpdate = true;
        }
      }
    },
  };
}
