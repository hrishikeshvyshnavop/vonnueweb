import {
  BufferGeometry, Color, DataTexture, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, ShaderMaterial, Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { forestRandom } from "./forest-geometry";
import { acrossLimb, barkParticles, barkRadius, branch, buildSurfaceRoots, deepRootLimbs, orderAt, perpendiculars, shuffle, sideOf } from "./tree-growth";
import { jewelChunk } from "./sparkles";
import { buildCrown } from "./foliage";

// The middle client giant: an ancient, almost bare trunk whose great limbs run
// unbroken from the ground to the sky, fused together below and fanning apart above. Unlike the
// other client oaks, its wood is a real carved surface, shaded as fibrous bark with clouds of
// coloured light in it, and the particles lie on top of that.
//
// It is drawn to be seen from the river: x runs across the view, z toward the camera.

const greatLimbs = [
  { radius: [0.36, 0.1], path: [[-0.2, -0.05, 0.08], [-0.2, 0.7, 0.12], [-0.3, 1.35, 0.14], [-0.68, 2.1, 0.15], [-0.97, 2.8, 0.1], [-1.48, 3.5, 0], [-2.15, 4.35, -0.2]] },
  { radius: [0.27, 0.06], path: [[-0.1, -0.05, -0.18], [-0.12, 0.8, -0.18], [-0.2, 1.6, -0.2], [-0.27, 2.5, -0.3], [-0.58, 3.4, -0.4], [-0.85, 4.7, -0.5]] },
  { radius: [0.33, 0.12], path: [[0.05, -0.05, 0], [0.07, 1, 0], [0.13, 1.7, 0.02], [0.2, 2.8, -0.06], [0.14, 3.8, -0.1], [0.22, 5.1, -0.2]] },
  { radius: [0.38, 0.13], path: [[0.22, -0.05, 0.1], [0.24, 0.7, 0.14], [0.37, 1.35, 0.16], [0.74, 2.2, 0.16], [1.02, 3.2, 0.1], [1.12, 4.2, 0], [1.36, 5.3, -0.1]] },
  { radius: [0.33, 0.08], path: [[0.26, -0.05, -0.08], [0.28, 0.8, -0.08], [0.52, 1.5, -0.1], [1.12, 2.5, -0.15], [1.62, 3.15, -0.2], [2.4, 3.65, -0.3], [3.15, 4.15, -0.4]] },
  { radius: [0.3, 0.07], path: [[0, -0.05, -0.2], [0.04, 0.9, -0.24], [0.1, 1.6, -0.42], [0.42, 2.6, -1], [0.5, 3.6, -1.6], [0.42, 4.6, -2.1]] },
];

function heroLimbs(random, shape = (point) => point) {
  const between = (min, max) => min + random() * (max - min);
  const trunk = Object.assign(branch([
    new Vector3(0, -0.05, 0), new Vector3(0.01, 0.55, 0), new Vector3(0.03, 1.1, 0), new Vector3(0.05, 1.62, 0),
  ], [0.44, 0.1], 0, 1), { level: 0, twist: 0.3, phase: 1.3, taper: 3, flare: 0.3 });
  trunk.side = sideOf(trunk);
  // The stump: the wood goes on widening into the bank, which falls away to the river in front, so
  // the trunk never ends above the ground.
  const stump = Object.assign(branch([
    new Vector3(0.02, 0.4, 0), new Vector3(0.01, 0, 0), new Vector3(0, -0.45, 0.02), new Vector3(0, -1.1, 0.05),
  ], [0.36, 0.8], 0, 1), { level: 1, twist: 0.3, phase: 4.1, taper: 1.15 });
  stump.side = sideOf(stump);
  const limbs = [trunk, stump];

  function grow(parent, t, heading, length, radius, level) {
    const start = parent.curve.getPointAt(t);
    const points = [start];
    const at = start.clone();
    const way = heading.clone();
    for (let step = 0; step < 4; step++) {
      way.add(new Vector3(random() - 0.5, (random() - 0.4) * 0.8, random() - 0.5).multiplyScalar(0.75)).normalize();
      at.addScaledVector(way, length / 4);
      points.push(at.clone());
    }
    const limb = Object.assign(branch(points, [radius, radius * 0.3], orderAt(parent, t), 1.2), {
      level, twist: between(-1, 1), phase: between(0, 6), taper: 0.8,
    });
    limb.side = sideOf(limb);
    limbs.push(limb);
    if (level === 4) return;
    for (let child = 0; child < 4; child++) {
      const share = 0.3 + child * 0.23;
      const tangent = limb.curve.getTangentAt(share);
      const [a, b] = perpendiculars(tangent);
      const round = child * 2.39996 + limb.phase;
      const toward = tangent.clone().addScaledVector(a, Math.cos(round) * 0.8).addScaledVector(b, Math.sin(round) * 0.8);
      toward.y += 0.15;
      grow(limb, share, toward.normalize(), length * between(0.45, 0.62), Math.max(0.006, radius * 0.5), level + 1);
    }
  }

  greatLimbs.forEach(({ radius, path }, index) => {
    const limb = Object.assign(branch(path.map(([x, y, z], step) => shape(new Vector3(x, step ? y : -0.5, z), index)), radius, 0, 1), {
      level: 1, twist: index % 2 ? 0.32 : -0.28, phase: index * 1.7, taper: 0.8,
    });
    limb.side = sideOf(limb);
    limbs.push(limb);
    // Fine wood only high up, where it dissolves into the dark.
    for (let child = 0; child < 4; child++) {
      const t = 0.62 + child * 0.12;
      const tangent = limb.curve.getTangentAt(t);
      const [a, b] = perpendiculars(tangent);
      const round = child * 2.39996 + index;
      const toward = tangent.clone().addScaledVector(a, Math.cos(round) * 0.9).addScaledVector(b, Math.sin(round) * 0.9);
      grow(limb, t, toward.normalize(), between(0.9, 1.4), between(0.035, 0.055), 2);
    }
  });
  return { limbs };
}

// The wood as one carved surface. `bark` holds each point's place on the bark texture.
function barkSurface(limbs, detail) {
  const positions = [];
  const normals = [];
  const bark = [];
  const indices = [];
  const at = new Vector3();
  for (const limb of limbs) {
    const [sides, rings] = detail(limb);
    const first = positions.length / 3;
    // A whole number of tiles round the limb, so the fibres close up, narrowing as it narrows.
    const tiles = Math.max(1, Math.round(limb.radius[0] * Math.PI * 2 / 0.95));
    const own = [];
    for (let ring = 0; ring <= rings; ring++) {
      const t = ring / rings;
      const along = t * limb.length;
      const axis = limb.curve.getPointAt(t);
      const [a, b] = acrossLimb(limb, t);
      for (let side = 0; side <= sides; side++) {
        const angle = (side % sides) / sides * Math.PI * 2;
        const radius = barkRadius(limb, t, angle);
        at.copy(axis).addScaledVector(a, Math.cos(angle) * radius).addScaledVector(b, Math.sin(angle) * radius);
        own.push(at.clone());
        positions.push(at.x, at.y, at.z);
        bark.push(side / sides * tiles + along * limb.twist * 0.16, along / 2.4 + limb.phase);
      }
    }
    const row = sides + 1;
    const [u, v] = [new Vector3(), new Vector3()];
    for (let ring = 0; ring <= rings; ring++) {
      for (let side = 0; side <= sides; side++) {
        u.copy(own[ring * row + (side + 1) % sides]).sub(own[ring * row + (side - 1 + sides) % sides]);
        v.copy(own[Math.min(rings, ring + 1) * row + side]).sub(own[Math.max(0, ring - 1) * row + side]);
        u.cross(v).normalize();
        normals.push(u.x, u.y, u.z);
        if (ring === rings || side === sides) continue;
        const here = first + ring * row + side;
        indices.push(here, here + 1, here + row, here + 1, here + row + 1, here + row);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("bark", new Float32BufferAttribute(bark, 2));
  geometry.setIndex(indices);
  return geometry;
}

// Bark as a repeating texture, painted once: long fibres that wander, split and knot, in three
// sizes. Red holds their height, green the finest threads, blue the grain.
let sharedBark;
function barkTexture() {
  if (sharedBark) return sharedBark;
  const size = 512;
  const random = forestRandom(6113);
  const layer = (across, along) => {
    const values = Float32Array.from({ length: across * along }, () => random());
    return (x, y) => {
      const px = (x - Math.floor(x)) * across;
      const py = (y - Math.floor(y)) * along;
      const [ix, iy] = [Math.floor(px), Math.floor(py)];
      let [fx, fy] = [px - ix, py - iy];
      fx = fx * fx * (3 - 2 * fx);
      fy = fy * fy * (3 - 2 * fy);
      const pick = (cx, cy) => values[(cy % along) * across + (cx % across)];
      return (pick(ix, iy) * (1 - fx) + pick(ix + 1, iy) * fx) * (1 - fy) + (pick(ix, iy + 1) * (1 - fx) + pick(ix + 1, iy + 1) * fx) * fy;
    };
  };
  const bend = layer(4, 5);
  const crimp = layer(9, 14);
  const wide = layer(9, 4);
  const middle = layer(23, 9);
  const thin = layer(58, 16);
  const line = (value) => 1 - Math.abs(2 * value - 1);
  const data = new Uint8Array(size * size * 4);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const [x, y] = [column / size, row / size];
      const shift = x + (bend(x, y) - 0.5) * 0.22 + (crimp(x, y) - 0.5) * 0.05;
      const fine = line(thin(shift, y));
      const height = line(wide(shift, y)) ** 1.6 * 0.42 + line(middle(shift, y)) ** 2 * 0.36 + fine ** 2 * 0.22;
      data.set([height * 255, fine ** 7 * 255, random() * 255, 255], (row * size + column) * 4);
    }
  }
  const texture = new DataTexture(data, size, size);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  sharedBark = texture;
  return texture;
}

// Strings of light hanging from the undersides of the limbs, each ending in a brighter bead.
function hangingStrings(limbs, random, density) {
  const particles = [];
  for (const limb of limbs.filter(({ level }) => level === 1)) {
    for (let string = 0; string < 5; string++) {
      const t = 0.4 + random() * 0.45;
      const from = limb.curve.getPointAt(t);
      from.y -= limb.radius[1];
      const length = 0.3 + random() * 0.75;
      const beads = Math.round(length * 90 * Math.max(0.5, density));
      for (let bead = 0; bead <= beads; bead++) {
        const down = bead / beads;
        const last = bead === beads;
        particles.push({
          axis: from.clone(),
          offset: new Vector3((random() - 0.5) * 0.012, -down * length, (random() - 0.5) * 0.012),
          order: 0.1, color: new Color("#d9e4ec").multiplyScalar(last ? 1.6 : 0.35 + random() * 0.5),
          size: last ? 0.05 : 0.009 + random() * 0.012,
        });
      }
    }
  }
  return particles;
}

// Great stars caught in the bark, most of them low on the limbs and the trunk.
function barkStars(limbs, random, count) {
  const wood = limbs.filter(({ level, radius }) => level < 2 && radius[1] < radius[0]);
  return Array.from({ length: count }, () => {
    const limb = wood[Math.floor(random() * wood.length)];
    const t = 0.05 + random() * 0.65;
    const angle = random() * Math.PI * 2;
    const [a, b] = acrossLimb(limb, t);
    const offset = a.multiplyScalar(Math.cos(angle)).addScaledVector(b, Math.sin(angle)).multiplyScalar(barkRadius(limb, t, angle) + 0.03);
    return { axis: limb.curve.getPointAt(t), offset, order: 0.1, color: new Color("#ffffff"), size: 0.07 };
  });
}

// The limbs of one kind of great tree. Kind 0 is the hero; the others fan out differently, so
// trees standing together do not repeat.
function kindLimbs(kind, random) {
  if (!kind) return heroLimbs(random);
  const sway = Array.from({ length: greatLimbs.length }, () => [(random() - 0.5) * 1.1, 0.88 + random() * 0.3, (random() - 0.5) * 0.9]);
  return heroLimbs(random, (point, index) => {
    // Only above the fork: below it the limbs are fused into one trunk.
    const free = Math.max(0, point.y - 1.4) / 3;
    const [x, y, z] = sway[index];
    return point.set((kind % 2 ? -1 : 1) * point.x + x * free, point.y > 1.4 ? 1.4 + (point.y - 1.4) * y : point.y, point.z + z * free);
  });
}

/** A client giant with its own roots on its own ground. Kind 0 is the hero, full of light. */
export function buildGiantTree(density, ground, kind = 0) {
  const hero = kind === 0;
  const random = forestRandom(90317 + kind * 577);
  const { limbs } = kindLimbs(kind, random);
  const bark = ["#a39c86", "#c3b99c", "#8d8a78"];
  const wood = barkParticles(limbs, Math.round((hero ? 52000 : 24000) * density), random, bark);
  wood.push(...hangingStrings(limbs, random, density));
  const crown = buildCrown(limbs, random, hero);
  // The roots run down off the trunk like the sides of a mound instead of dropping over the bank.
  const mound = (x, z) => Math.max(ground(x, z), -0.06 - 0.4 * Math.max(0, Math.hypot(x, z) - 0.62));
  const roots = buildSurfaceRoots(limbs[0], mound, 4421 + kind * 91, density * (hero ? 1.5 : 0.5), { great: hero ? 32 : 20, reach: 1.45, girth: 0.62 });
  if (hero) {
    wood.push(...barkStars(limbs, random, 150));
    roots.wood.push(...barkStars(roots.limbs, random, 90));
  }
  shuffle(roots.wood, random);
  const fine = density < 0.6 || !hero;
  return {
    wood: shuffle(wood, random),
    leaves: shuffle(crown.grains, random),
    crown: crown.geometry,
    roots: roots.wood,
    surface: barkSurface(limbs.filter(({ level }) => level < 3), ({ level }) => (
      level === 0 ? [fine ? 56 : 96, 40] : level === 1 ? (fine ? [40, 60] : [72, 110]) : [8, 16]
    )),
    rootSurface: barkSurface(roots.limbs.filter(({ radius }) => radius[0] > 0.012), ({ radius }) => (
      radius[0] > 0.1 ? [28, 56] : radius[0] > 0.05 ? [16, 40] : [6, 18]
    )),
    texture: barkTexture(),
    trunk: limbs[0],
    trunkTip: (growth, target) => target.set(0, 0, 0),
  };
}

const barkVertex = `
  attribute vec2 bark;
  uniform float uTime;
  varying vec2 vBark;
  varying vec3 vPlace;
  varying vec3 vWorld;
  varying vec3 vNormalWorld;
  varying vec3 vHue;
  varying vec2 vCloud;
  varying float vDepth;
  ${jewelChunk}
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  void main() {
    vBark = bark;
    vPlace = position;
    // Clouds of colour deep in the wood: where they lie, and where their bright hearts are.
    vec3 drift = position + vec3(0.0, uTime * 0.012, 0.0);
    float cloud = noise(drift * 2.6 + 3.0) * 0.6 + noise(drift * 6.4) * 0.4;
    vCloud = vec2(smoothstep(0.38, 0.62, cloud), smoothstep(0.58, 0.8, cloud));
    vec4 local = vec4(position, 1.0);
    vec3 facing = normal;
    vec3 own = vec3(0.0);
    #ifdef USE_INSTANCING
      // A row of trees: each has its own colours.
      local = instanceMatrix * local;
      facing = mat3(instanceMatrix) * facing;
      own = instanceMatrix[3].xyz * 0.37;
    #endif
    vHue = jewel(hueField(position * 1.7 + own) + noise(position * 4.4 + own) * 0.45);
    vec4 world = modelMatrix * local;
    vWorld = world.xyz;
    vNormalWorld = mat3(modelMatrix) * facing;
    vec4 view = viewMatrix * world;
    vDepth = -view.z;
    gl_Position = projectionMatrix * view;
  }
`;

const barkFragment = `
  uniform sampler2D uBark;
  uniform float uShow;
  uniform float uSight;
  uniform float uLit;
  uniform float uPhoto;
  uniform float uGlow; // 1 for the hero, the one tree with coloured light in it; 0 for all others
  uniform float uShore; // standing on the lake's shore, seen from far off
  uniform float uEarth; // on the trunk: the ground is open, and it runs on into its deep roots
  uniform float uRise; // how much of the deep roots' colour climbs the foot of a dim trunk when open
  uniform float uFoot; // 1 where a trunk comes apart into the grains of the ground it stands on
  uniform float uCut; // on the surface roots: those in front of the opening come apart
  uniform float uDeep; // roots below the ground
  uniform vec3 uFogColor;
  varying vec2 vBark;
  varying vec3 vPlace;
  varying vec3 vWorld;
  varying vec3 vNormalWorld;
  varying vec3 vHue;
  varying vec2 vCloud;
  varying float vDepth;

  void main() {
    // Red: height of the fibres. Green: the finest threads. Blue: grain.
    vec3 bark = texture2D(uBark, vBark).rgb;
    // It gathers and comes apart grain by grain, as everything here does.
    float grain = fract(sin(dot(floor(vPlace * 90.0), vec3(12.99, 78.23, 37.72))) * 43758.5);
    float height = bark.r;
    float shown = uShow * mix(1.0, smoothstep(0.08, 0.42, vPlace.y + 0.12 * height), uFoot);
    if (vPlace.y < -0.02 - 0.2 * height && length(vPlace.xz) < 1.0) shown *= 1.0 - uEarth;
    if (vWorld.z > -18.5) shown *= 1.0 - uCut;
    // Roots the camera passes close by crumble into grains instead of being sliced open.
    if (uDeep + uCut > 0.0) {
      float speck = fract(sin(dot(floor(gl_FragCoord.xy / 2.0), vec2(12.99, 78.23))) * 43758.5);
      if (speck >= mix(1.0, smoothstep(0.3, 0.9, vDepth), max(uDeep, uCut))) discard;
    }
    if (shown < 0.999 && grain >= shown) discard;

    // Light falls on the fibres' own slopes.
    vec3 normal = normalize(vNormalWorld + 0.00001);
    vec3 dx = dFdx(vWorld);
    vec3 dy = dFdy(vWorld);
    vec3 r1 = cross(dy, normal);
    vec3 r2 = cross(normal, dx);
    float area = dot(dx, r1);
    vec3 slope = sign(area) * (dFdx(height) * r1 + dFdy(height) * r2) * 0.07;
    vec3 carved = normalize(abs(area) * normal - slope + normal * 1e-6);
    vec3 eye = normalize(cameraPosition - vWorld);
    float key = max(0.0, dot(carved, normalize(vec3(-0.6, 0.55, 0.45))));
    float side = max(0.0, dot(carved, normalize(vec3(0.95, 0.15, 0.1))));
    float rim = pow(clamp(1.0 - dot(normal, eye), 0.0, 1.0), 2.4);
    float crest = smoothstep(0.2, 0.72, height);
    vec3 color;
    if (uPhoto > 0.5) {
      // The same wood by day, for the survey pictures.
      color = mix(vec3(0.03, 0.024, 0.02), vec3(0.40, 0.33, 0.26), crest) * (0.4 + key * 1.5 + side * 0.6);
      color = mix(color, vec3(0.10, 0.16, 0.04) * (0.4 + key), vCloud.y * 0.6);
    } else {
      float light = (0.012 + crest * crest * 0.62) * (0.10 + key * 0.62 + side * 0.46 + rim * 0.5);
      color = light * vec3(1.0, 0.92, 0.80);
      color = mix(color, vHue * (light * 1.35 + 0.016), vCloud.x * 0.78);
      color += vHue * vCloud.y * (0.03 + crest * 0.2);
      // Threads of light run along the highest fibres.
      color += mix(vec3(1.0, 0.95, 0.85), vHue, 0.4) * bark.g * (0.05 + 0.34 * key + 0.4 * rim + 0.2 * side);
      color *= mix(0.45 + 1.1 * bark.b, 0.95, uDeep * 0.8) * (0.4 + 0.8 * uLit);
      // The crown's shadow lies over the wood beneath it, deepest where the limbs go in among the leaves.
      color *= 1.0 - mix(0.82, 0.3, uGlow) * smoothstep(1.3, 2.7, vPlace.y);
      // The limbs sink into the dark as they climb.
      color *= 1.0 - (0.86 - 0.5 * uShore) * smoothstep(2.6, 4.9, vPlace.y);
      float fog = min(0.72, 1.0 - exp(-vDepth * 0.028));
      color = mix(color, uFogColor, fog * 0.65 * (1.0 - uShore));
      // Only the hero shines; every other tree is the same wood in dim, cold moonlight.
      vec3 dim = vec3(0.13, 0.19, 0.36) * dot(color, vec3(0.3, 0.5, 0.2));
      color = mix(dim, color, max(uGlow, uRise * uEarth * (1.0 - smoothstep(-0.1, 1.1, vPlace.y))));
    }
    // The stump sinks into black earth: no lower edge to be seen between the roots.
    float buried = (1.0 - smoothstep(0.8, 1.3, length(vPlace.xz))) * (1.0 - uEarth) * (1.0 - uDeep);
    color *= mix(1.0, smoothstep(-0.85, -0.12, vPlace.y), buried);
    color *= 1.0 - smoothstep(uSight * 0.55, uSight, vDepth);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

/**
 * The dim trees standing along the lake's shore and the forest walk: the same tree in three kinds,
 * light enough to plant many times over. Built once, and shared by the two scenes.
 */
const dimTrees = new Map();
export function buildDimTrees(density) {
  if (!dimTrees.has(density)) dimTrees.set(density, [0, 1, 2].map((kind) => {
    const random = forestRandom(90317 + kind * 577);
    const { limbs } = kindLimbs(kind, random);
    // Level ground under the tree, then down over the bank and into the water.
    const ground = (x, z) => -0.03 - 0.16 * Math.max(0, z - 1.1);
    const roots = buildSurfaceRoots(limbs[0], ground, 4421 + kind * 91, density, { great: 18, reach: 1.15, girth: 0.8, bare: true });
    const grains = barkParticles(limbs, Math.round(4600 * density), random, ["#a39c86", "#c3b99c", "#8d8a78"]);
    grains.push(...hangingStrings(limbs, random, 0.5).filter((_, index) => index % 2 === 0));
    const crown = buildCrown(limbs, random);
    return {
      grains: shuffle(grains, random),
      leaves: shuffle(crown.grains, random),
      crown: crown.geometry,
      /** The carved wood: "near" for a tree the camera walks past, "shore" across the water, "far" deep in the woods. */
      wood: (detail) => mergeGeometries([
        barkSurface(limbs.filter(({ level }) => level < (detail === "far" ? 2 : 3)), ({ level }) => (
          detail === "far" ? (level === 0 ? [14, 5] : [9, 8])
            : level === 0 ? (detail === "near" ? [32, 12] : [20, 8]) : level === 1 ? (detail === "near" ? [22, 28] : [16, 22]) : [4, 6]
        )),
        // In the forest the ground is particles alone; across the water the roots hold the bank.
        ...(detail !== "shore" ? [] : [barkSurface(roots.limbs.filter(({ radius }) => radius[0] > 0.045), ({ radius }) => (
          radius[0] > 0.08 ? [7, 14] : [4, 8]
        ))]),
      ]),
    };
  }));
  return { texture: barkTexture(), trees: dimTrees.get(density) };
}

/** The giants' roots below the ground, as carved wood with its own grains. */
export function buildDeepRoots(density) {
  const limbs = deepRootLimbs();
  const random = forestRandom(3391);
  return {
    surface: barkSurface(limbs.filter(({ radius }) => radius[0] > 0.007), ({ radius }) => (
      radius[0] > 0.4 ? [48, 60] : radius[0] > 0.08 ? [16, 40] : radius[0] > 0.03 ? [8, 18] : [5, 8]
    )),
    grains: shuffle(barkParticles(limbs, Math.round(16000 * density), random, ["#a39c86", "#c3b99c", "#8d8a78"]), random),
    texture: barkTexture(),
  };
}

/** The wood's material; `texture` is shared by the trunk and the roots. */
export function createBarkMaterial(shared, texture) {
  return new ShaderMaterial({
    vertexShader: barkVertex,
    fragmentShader: barkFragment,
    uniforms: {
      uBark: { value: texture }, uShow: { value: 1 }, uLit: { value: 0 }, uPhoto: { value: 0 }, uEarth: { value: 0 }, uShore: { value: 0 }, uGlow: { value: 1 }, uRise: { value: 0 }, uFoot: { value: 0 }, uCut: { value: 0 }, uDeep: { value: 0 }, uTime: shared.uTime, uFogColor: shared.uFogColor, uSight: shared.uSight ?? { value: 1e6 },
    },
  });
}
