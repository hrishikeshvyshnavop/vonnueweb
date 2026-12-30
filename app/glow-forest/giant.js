import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, Points, ShaderMaterial, Vector3, Vector4,
} from "three";
import { createGiantRoots } from "./giant-roots";
import { giantAt, toView } from "./journey";
import { leafSpray } from "./trees";
import { heightAt, seeded } from "./valley";

// The giant: one very old tree a little off the path, which the walk turns aside to see. It is drawn as the
// others are, in grains on black, but far more finely: ridged bark, a foot that spreads in tall buttresses,
// roots that run out over the ground, and great boughs that carry the same leaves.

const tall = 40; // metres
const lobes = [0.3, 1.25, 2.2, 3.35, 4.3, 5.35].map((turn, index) => ({ turn, long: [2.7, 1.9, 3.0, 2.1, 2.6, 1.8][index] }));
const apart = (a, b) => Math.abs(((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI);

/** How thick it is, by height and by side: the buttresses stand out like fins, and melt into the trunk higher up. */
function girth(y, turn) {
  const high = Math.max(0, y);
  let out = 1.95 * (1 - 0.70 * high / tall) + 0.10 * Math.sin(turn * 5 + y * 0.25) + 0.05 * Math.sin(turn * 11 - y * 0.4);
  for (const lobe of lobes) out += lobe.long * Math.exp(-((apart(turn, lobe.turn) / (0.17 + 0.05 * high)) ** 2)) * Math.exp(-high * 0.58);
  // Near its top it runs out to a point.
  const t = Math.min(1, Math.max(0, (high - 27) / 10.5));
  return out * (1 - 0.95 * t * t * (3 - 2 * t));
}
const middle = (y) => [0.5 * Math.sin(y * 0.10) + 0.12 * Math.sin(y * 0.33), 0.4 * Math.sin(y * 0.08 + 1) - 0.34];

function hash(x, y) {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
}
function noise(x, y) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const soft = (t) => t * t * (3 - 2 * t);
  const [u, v] = [soft(x - i), soft(y - j)];
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}

// Before the visitor it lights up, grain by grain. Its shape stays as it is. It keeps to the colours of the other
// trees; with `colorful` on, drifts of every colour run through it.
const colorful = false;
// The colours are worked out once, as it is built, since there are far too many grains to do it in every picture.
const [table, order] = (() => {
  const random = seeded(8121);
  const order = Uint8Array.from({ length: 256 }, (_, index) => index);
  for (let at = 255; at > 0; at--) {
    const other = Math.floor(random() * (at + 1));
    [order[at], order[other]] = [order[other], order[at]];
  }
  return [Float32Array.from({ length: 256 }, random), order];
})();
const corner = (i, j, k) => table[order[(order[(order[i & 255] + j) & 255] + k) & 255]];
const soften = (t) => t * t * (3 - 2 * t);
function drift(x, y, z) {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [u, v, w] = [soften(x - i), soften(y - j), soften(z - k)];
  const row = (b, c) => corner(i, j + b, k + c) * (1 - u) + corner(i + 1, j + b, k + c) * u;
  return (row(0, 0) * (1 - v) + row(1, 0) * v) * (1 - w) + (row(0, 1) * (1 - v) + row(1, 1) * v) * w;
}
/** One over the other, each where its own drift is thick: colour, and from where to where it comes in. */
const drifts = [
  [0.36, 0.24, 1.0, 0.50, 0.68], [0.10, 0.74, 0.92, 0.54, 0.70], [1.0, 0.42, 0.14, 0.60, 0.74], [0.28, 0.86, 0.46, 0.62, 0.76], [0.86, 0.26, 0.72, 0.62, 0.76],
];
/** The way of the sap through each grain of the bark, in many fine threads (see barkVertex). */
function* threaded(position) {
  const flow = new Float32Array(position.length);
  for (let at = 0; at < position.length; at += 3) {
    if (at % 60000 === 0) yield;
    const [x, y, z] = [position[at], position[at + 1], position[at + 2]];
    const out = Math.max(0.05, Math.hypot(x, z));
    const along = y + out * (2 * soften(Math.min(1, Math.max(0, (y - 3) / 5))) - 1);
    const thread = Math.sin(x / out * 17 + 2 * Math.sin(along * 0.35)) * Math.sin(z / out * 19 + 2 * Math.sin(along * 0.28 + 1));
    flow[at] = along;
    flow[at + 1] = soften(Math.min(1, Math.max(0, (thread - 0.25) * 2)));
    flow[at + 2] = x / out * 7 + z / out * 5;
  }
  return flow;
}
/** The colour of each grain, over a plain one of its own. */
function* tinted(position, plain) {
  const tint = new Uint8Array(position.length);
  for (let at = 0; at < position.length; at += 3) {
    if (at % 30000 === 0) yield;
    const [x, y, z] = [position[at] * 0.55, position[at + 1] * 0.38, position[at + 2] * 0.55];
    let [red, green, blue] = plain;
    for (let index = 0; colorful && index < drifts.length; index++) {
      const [r, g, b, from, to] = drifts[index];
      const thick = drift(x + index * 17.3, y + index * 17.3, z + index * 17.3);
      if (thick <= from) continue;
      const much = soften(Math.min(1, (thick - from) / (to - from)));
      red += (r - red) * much;
      green += (g - green) * much;
      blue += (b - blue) * much;
    }
    tint[at] = red * 255;
    tint[at + 1] = green * 255;
    tint[at + 2] = blue * 255;
  }
  return tint;
}

// As the view sinks to its roots the tree draws in, from the top down, until all of the trunk lies on the point from
// which they hang (`neck` in giant-roots.js); its boughs fold in on the way, and the roots on the ground sink to the others.
// Each shader says first what `trunk` is: 1 for the trunk itself, 0 for all that grows from it.
const drawing = `
  uniform float uHidden;
  float drawnAt(float high) { return smoothstep(0.0, 1.0, uHidden * 1.35 - 0.35 * exp(-max(0.0, high) * 0.15)); }
  vec3 drawnIn(vec3 at, float within) {
    if (uHidden <= 0.0) return at;
    float high = at.y + 1.05;
    float gone = drawnAt(high);
    float to = 3.6 * (1.0 - exp(-high / 3.6));
    float reach = length(at.xz);
    float wide = 2.5 * (0.05 + 0.95 * pow(1.0 - to / 3.6, 2.4)) * within;
    float low = 1.0 - smoothstep(1.0, 2.5, at.y);
    vec3 stem = vec3(at.xz / max(0.001, reach) * wide, to - 1.05).xzy;
    vec3 rest = vec3(at.xz * mix(0.25, 0.7, low), mix(to - 1.05, at.y - 0.5 * max(0.0, reach - 2.0), low)).xzy;
    vec3 drawn = mix(at, mix(rest, stem, trunk), gone);
    // The buttresses fold in to the roots before the rest of the trunk does, and its walls run out into them.
    float fold = trunk * smoothstep(0.0, 0.3, uHidden) * (1.0 - gone) * exp(-max(0.0, at.y) * 0.5);
    float even = (2.9 - 0.95 * smoothstep(-1.1, 1.2, at.y)) * within / max(0.001, reach);
    drawn.xz *= mix(1.0, mix(even, min(1.0, even), smoothstep(0.0, 1.5, at.y)), fold);
    return drawn;
  }
  // At its foot the trunk melts into the roots inside it, from this height down.
  float givenWay() { return mix(-3.4, -1.3, smoothstep(0.0, 0.35, uHidden)); }
  // The trunk stays until it lies there; the rest goes sooner.
  float leftOf(vec3 at) {
    float high = max(0.0, at.y + 1.05);
    float stem = (1.0 - smoothstep(0.78, 1.0, uHidden)) * mix(1.0, exp(-high * 0.16), drawnAt(high));
    // Those on the ground draw back to the trunk, tips first.
    float ends = mix(12.0, 1.0, smoothstep(0.0, 0.32, uHidden));
    float rest = (1.0 - smoothstep(0.0, 0.5, uHidden)) * mix(1.0, 1.0 - smoothstep(ends - 2.0, ends, length(at.xz)), 1.0 - smoothstep(1.0, 2.5, at.y));
    return mix(rest, stem, trunk);
  }
`;
// Where the boughs come out of the trunk: 0 inside it, 1 outside. Seen through its glass, none of them reaches in.
const outside = `
  uniform float uOpened; // how far the trunk has turned to glass, from the foot up
  float glassAt(float y) { return smoothstep(0.0, 4.0, uOpened * 26.0 - y); }
  float outsideOf(vec3 at) {
    vec2 middle = vec2(0.5 * sin(at.y * 0.10) + 0.12 * sin(at.y * 0.33), 0.4 * sin(at.y * 0.08 + 1.0) - 0.34);
    float wide = 1.95 * (1.0 - 0.70 * max(0.0, at.y) / 40.0);
    return 1.0 - glassAt(at.y) * (1.0 - smoothstep(wide - 0.1, wide + 0.5, length(at.xz - middle)));
  }
`;
const kindling = `
  ${drawing}
  uniform float uForm;
  // Lit up, it is still no brighter than the forest on the screens before and after it.
  const float calm = 0.34;
  uniform vec4 uFocus; // the part that has its turn, and how far it reaches
  uniform float uInto;
  // While one part has its turn, the rest steps back a little; all of it keeps the one colour.
  float turned(vec3 at) {
    vec3 off = (at - uFocus.xyz) / uFocus.w;
    float near = 1.0 / (1.0 + dot(off, off) * dot(off, off));
    return 1.0 + uInto * (0.45 * near * near - 0.38);
  }
  // All of it lights up at once, so that it is never part bright and part dark.
  float kindled(float seed) { return smoothstep(0.0, 1.0, uForm); }
  // The leaves lie closer together towards the top, and each gives a little less there.
  float level(float high) { return mix(1.12, 0.80, smoothstep(4.0, 36.0, high)); }
  attribute vec3 tint;
`;

const barkVertex = `
  attribute float trunk;
  ${kindling}
  uniform float uTime;
  uniform float uHeight;
  uniform float uNear;
  uniform float uRisen;
  uniform float uUnder; // how far the view has sunk through the ground
  ${outside}
  attribute vec3 flow; // how far along the way of the sap it lies, how much of a thread of it, and when its drops come
  // Light that rises in it as sap does: in along the roots, up the trunk, and out along the boughs.
  float rising() {
    float drop = 0.5 + 0.5 * sin(flow.x * 1.5 - uTime * 2.4 + flow.z);
    return flow.y * (0.35 + 1.3 * drop * drop * drop) * clamp((uRisen - flow.x) * 0.4, 0.0, 1.0) * uInto;
  }
  attribute vec3 facing;
  attribute vec3 grain; // light, seed, size
  varying vec3 vLight;
  void main() {
    vec3 drawn = drawnIn(position, 1.0);
    vec4 world = modelMatrix * vec4(drawn, 1.0);
    vec4 view = viewMatrix * world;
    float away = -view.z;
    vec3 toEye = normalize(cameraPosition - world.xyz);
    float front = dot(facing, toEye);
    float edge = pow(clamp(1.0 - front, 0.0, 1.0), 2.5);
    // A cool light falls on it from the open valley; the rest is only outline.
    float lit = max(0.0, dot(facing, normalize(vec3(-0.75, 0.35, 0.55))));
    float foot = exp(-max(0.0, position.y) * 0.45);
    float strength = mix(0.08 + 0.55 * edge, 0.16 + 1.0 * edge + 1.15 * lit * lit + 0.35 * foot, uNear);
    vec3 color = mix(vec3(0.05, 0.34, 0.44), vec3(0.16, 0.62, 0.78), grain.y * lit);
    vLight = color * grain.x * strength * mix(1.0, 2.0, uNear) * exp(-max(0.0, away - 8.0) * 0.030) * smoothstep(0.4, 1.4, away);
    vLight *= 1.0 + 2.5 * step(0.985, grain.y) * uNear * (0.6 + 0.4 * sin(uTime * 1.3 + grain.y * 4000.0));
    float size = grain.z * uHeight * projectionMatrix[1][1] * 0.5 / max(0.3, away);
    float shown = clamp(size, 1.3, uHeight * 0.010);
    vLight *= min(1.0, 0.3 + size / shown) ;
    vec3 bright = calm * tint * grain.x * (0.9 + 1.6 * max(0.0, dot(facing, normalize(vec3(-0.75, 0.55, 0.35)))) + 1.1 * edge) * min(1.0, 0.45 + size / shown);
    vLight = mix(vLight, bright * (1.0 + 2.5 * step(0.975, grain.y) * (0.5 + 0.5 * sin(uTime * 1.4 + grain.y * 4001.0))), kindled(grain.y));
    // Drawn in, its grains crowd together, and each gives less.
    vLight *= 1.0 - 0.6 * trunk * smoothstep(0.0, 0.5, uHidden);
    float turn = turned(position);
    vLight = vLight * turn + vec3(0.34, 0.92, 1.0) * ((0.3 + grain.x) * rising() * (0.33 + turn));
    // Its outline stays, as thin as glass, so that the core inside can be seen (giant-roots.js).
    vLight *= 1.0 - trunk * glassAt(position.y) * (0.95 - 0.55 * smoothstep(0.25, 0.8, edge));
    // What lies below the ground is lit only when it is seen from there.
    vLight *= leftOf(position) * mix(uUnder * smoothstep(-1.4, -0.8, position.y), 1.0, smoothstep(-0.7, -0.2, position.y));
    vLight *= mix(1.0, smoothstep(0.0, 1.5, drawn.y - givenWay() + 0.5 * fract(grain.y * 37.0)), trunk);
    vLight *= mix(outsideOf(position), 1.0, trunk);
    shown *= 1.0 + 0.35 * uInto;
    gl_PointSize = shown;
    gl_Position = front < -0.08 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * view;
  }
`;

const leafVertex = `
  const float trunk = 0.0;
  ${kindling}
  uniform float uTime;
  uniform float uHeight;
  uniform float uNear;
  attribute vec2 grain; // light (below 0: the unseen black behind a leaf), seed
  varying vec3 vLight;
  void main() {
    vec4 world = modelMatrix * vec4(drawnIn(position, 1.0), 1.0);
    float seed = grain.y;
    world.x += sin(uTime * 0.5 + world.x * 0.12 + world.z * 0.09) * 0.05 + sin(uTime * 1.3 + world.y * 1.7 + world.z) * 0.02;
    world.y += sin(uTime + world.x * 1.3) * 0.025;
    vec4 view = viewMatrix * world;
    float away = -view.z;
    float pixel = uHeight * projectionMatrix[1][1] * 0.5 / max(0.4, away);
    if (grain.x < 0.0) {
      vLight = vec3(0.0);
      view.z -= 0.45;
      gl_PointSize = clamp(0.06 * (0.8 + 0.4 * seed) * pixel, 1.6, uHeight * 0.03);
    } else {
      float light = 1.35 * pow(grain.x, 1.7);
      vec3 color = mix(vec3(0.020, 0.150, 0.215), vec3(0.11, 0.66, 0.84), clamp(light * (0.7 + 0.4 * seed), 0.0, 1.15));
      color += vec3(0.17, 0.44, 0.47) * step(0.965, seed) * light * (0.6 + 0.4 * sin(uTime * (0.8 + seed) + seed * 900.0));
      float size = 0.027 * pixel;
      float shown = clamp(size, 2.0, uHeight * 0.014);
      vLight = color * mix(0.34, 0.60, uNear) * exp(-max(0.0, away - 10.0) * 0.024) * min(1.0, 0.25 + 0.75 * size / shown) * smoothstep(0.4, 1.6, away);
      vLight = mix(vLight, calm * level(position.y) * tint * light * 0.62 * min(1.0, 0.4 + size / shown), kindled(seed)) * turned(position) * leftOf(position);
      gl_PointSize = shown;
    }
    gl_Position = projectionMatrix * view;
  }
`;
const solidFragment = "void main() { if (length(gl_PointCoord - 0.5) > 0.5) discard; gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); }";
const softFragment = `
  varying vec3 vLight;
  void main() {
    gl_FragColor = vec4(vLight * (1.0 - smoothstep(0.08, 0.5, length(gl_PointCoord - 0.5))), 1.0);
    #include <colorspace_fragment>
  }
`;

/** Under the ground the trunk narrows to where its roots begin. */
const under = (y) => 1 - 0.42 * Math.min(1, Math.max(0, -y - 0.2)) ** 1.5;

function* paint(density, ground) {
  const random = seeded(61403);
  const between = (from, to) => from + random() * (to - from);
  const bark = { position: [], facing: [], grain: [], trunk: [] };
  const [leaves, shade] = [{ position: [], grain: [] }, { position: [], grain: [] }];
  const black = { position: [], index: [] };
  const [limbs, roots] = [[], []];
  const add = (x, y, z, nx, ny, nz, light, size, trunk = 0) => {
    bark.trunk.push(trunk);
    bark.position.push(x, y, z);
    bark.facing.push(nx, ny, nz);
    bark.grain.push(light, random(), size);
  };

  // The trunk: a black shape, and its bark, whose grains lie only on the ridges.
  const sides = 120;
  const rings = Array.from({ length: 46 }, (_, ring) => -1.2 + (tall + 1.2) * (ring / 45) ** 2);
  rings.forEach((y, ring) => {
    const [mx, mz] = middle(y);
    for (let side = 0; side < sides; side++) {
      const turn = side / sides * Math.PI * 2;
      const wide = girth(y, turn) * 0.975 * under(y);
      black.position.push(mx + Math.cos(turn) * wide, y, mz + Math.sin(turn) * wide);
      if (!ring) continue;
      const [now, next] = [ring * sides + side, ring * sides + (side + 1) % sides];
      black.index.push(now - sides, now, next - sides, next - sides, now, next);
    }
  });
  const trunkPlaces = black.position.length / 3;
  const facing = new Vector3();
  const runs = 21000 * density;
  const below = 3200 * density;
  for (let run = 0; run < runs + below; run++) {
    if (run % 300 === 0) yield;
    const from = run < runs ? -0.4 + (tall - 8) * random() ** 2.1 : between(-1.35, -0.5);
    const start = random() * Math.PI * 2;
    const [long, light] = [between(0.18, 0.75), between(0.4, 1)];
    const count = Math.round(long / 0.045);
    for (let at = 0; at < count; at++) {
      const y = from + long * (at + random() * 0.4) / count;
      const turn = start + 0.05 * Math.sin(y * 2.1 + start * 9);
      const wide = girth(y, turn) * under(y);
      // Long ridges that split and join, crossed by cracks.
      const across = turn * 10 + 0.9 * noise(turn * 3, y * 0.8);
      const ridge = noise(across * 1.6, y * 0.55) * 0.65 + noise(across * 4.1, y * 1.6) * 0.35;
      if (ridge < 0.43) continue;
      const slope = (girth(y, turn + 0.02) - girth(y, turn - 0.02)) / 0.04 / wide;
      const lean = (girth(y + 0.05, turn) - girth(y - 0.05, turn)) / 0.1;
      facing.set(Math.cos(turn) + slope * Math.sin(turn), -lean, Math.sin(turn) - slope * Math.cos(turn)).normalize();
      const [mx, mz] = middle(y);
      add(mx + Math.cos(turn) * wide, y, mz + Math.sin(turn) * wide, facing.x, facing.y, facing.z, light * (0.35 + 1.5 * (ridge - 0.43)) * 1.2, 0.011 + 0.008 * random() ** 4, 1);
    }
  }

  /** A round limb along a line of places: black inside, with bark on it. */
  const tube = (line, radii, dense, light) => {
    const round = 7;
    const base = black.position.length / 3;
    const [way, across, other] = [new Vector3(), new Vector3(0.3, 0.2, 1), new Vector3()];
    line.forEach((place, at) => {
      way.subVectors(line[Math.min(line.length - 1, at + 1)], line[Math.max(0, at - 1)]).normalize();
      across.addScaledVector(way, -across.dot(way)).normalize();
      other.crossVectors(way, across);
      const long = at ? place.distanceTo(line[at - 1]) : 0;
      for (let side = 0; side < round; side++) {
        const turn = side / round * Math.PI * 2;
        facing.copy(across).multiplyScalar(Math.cos(turn)).addScaledVector(other, Math.sin(turn));
        black.position.push(place.x + facing.x * radii[at] * 0.93, place.y + facing.y * radii[at] * 0.93, place.z + facing.z * radii[at] * 0.93);
        if (!at) continue;
        const [now, next] = [base + at * round + side, base + at * round + (side + 1) % round];
        black.index.push(now - round, now, next - round, next - round, now, next);
      }
      const grains = long * (radii[at] * 5 + 0.25) * dense;
      for (let one = 0; one < grains; one++) {
        const [t, turn] = [random(), Math.round(random() * 14) / 14 * Math.PI * 2 + 0.12 * random()];
        facing.copy(across).multiplyScalar(Math.cos(turn)).addScaledVector(other, Math.sin(turn));
        const wide = radii[at - 1] + (radii[at] - radii[at - 1]) * t;
        const from = line[at - 1];
        add(from.x + (place.x - from.x) * t + facing.x * wide, from.y + (place.y - from.y) * t + facing.y * wide, from.z + (place.z - from.z) * t + facing.z * wide,
          facing.x, facing.y, facing.z, light * between(0.4, 1), 0.011);
      }
    });
  };

  // Roots run on from the buttresses, over the ground.
  for (const lobe of lobes) {
    for (let root = 0; root < 3; root++) {
      let turn = lobe.turn + (root - 1) * 0.16;
      const long = between(3.5, 8);
      const start = 1.7 + lobe.long * 0.7;
      let [x, z] = [Math.cos(turn) * start, Math.sin(turn) * start - 0.05];
      const [line, radii] = [[], []];
      for (let at = 0; at <= 18; at++) {
        const t = at / 18;
        line.push(new Vector3(x, ground(x, z) + 0.05 - 0.12 * t * t, z));
        radii.push(0.32 * (1 - 0.85 * t) * (root === 1 ? 1.2 : 0.8));
        turn += between(-0.22, 0.22) + (root - 1) * 0.03;
        x += Math.cos(turn) * long / 18;
        z += Math.sin(turn) * long / 18;
      }
      roots.push(line);
      tube(line, radii, 200 * density, 0.8);
    }
  }

  // The boughs, each with branches of its own, and leaves along those.
  const origin = new Vector3();
  let hung = origin;
  const leaf = ({ x, y, z, a, b }, tier) => {
    if (tier === 2 && density < 1) return;
    const to = a < 0 ? shade : leaves;
    to.position.push(hung.x + x, hung.y + y, hung.z + z);
    to.grain.push(a, b);
  };
  const spray = (place, turn, light, big = 1) => {
    hung = place;
    const way = turn + between(-0.8, 0.8);
    leafSpray(leaf, random, {
      root: origin, out: new Vector3(Math.cos(way), 0, Math.sin(way)), side: new Vector3(-Math.sin(way), 0, Math.cos(way)), long: between(1.1, 1.9) * big, light, height: 0,
    });
  };
  const boughs = 19;
  for (let bough = 0; bough < boughs; bough++) {
    yield;
    const high = 6.8 + 25 * (bough / boughs) ** 1.1;
    let turn = bough * 2.4 + between(-0.3, 0.3);
    // None grows straight at the visitor, where it would hide the trunk.
    if (bough < 14 && apart(turn, toView) < 0.75) turn += 1.2;
    // The upper ones go out to either side in turn, each shorter than the one below, so that they lie in layers.
    if (bough >= 14) turn = toView + (bough % 2 ? -1 : 1) * (1.45 + 0.25 * Math.sin(bough * 2.3));
    const long = (10.8 - 5.0 * bough / boughs) * between(0.85, 1.15) * (bough < 14 ? 1 : 1 - 0.07 * (bough - 13));
    const [mx, mz] = middle(high);
    const inside = girth(high, turn) * 0.7;
    const [line, radii] = [[], []];
    const bend = between(0, 6);
    for (let at = 0; at <= 14; at++) {
      const t = at / 14;
      const way = turn + 0.22 * Math.sin(bend + t * 4);
      const reach = inside + long * t;
      line.push(new Vector3(mx + Math.cos(way) * reach, high + long * (0.42 * t - 0.20 * t * t) + 0.18 * Math.sin(bend + t * 7), mz + Math.sin(way) * reach));
      radii.push((0.60 - 0.017 * bough) * (1 - 0.82 * t) * (1 + 0.8 * Math.exp(-t * 14)));
    }
    limbs.push(line);
    tube(line, radii, 130 * density, 0.75);
    for (let at = 4; at <= 14; at++) {
      for (const hand of at === 14 ? [0] : [-1, 1]) {
        if (hand && random() < 0.25) continue;
        const [way, reach] = [turn + hand * between(0.6, 1.1), between(1.3, 3.2) * (1 - 0.3 * at / 14)];
        const branch = Array.from({ length: 6 }, (_, step) => {
          const t = step / 5;
          return new Vector3(line[at].x + Math.cos(way) * reach * t, line[at].y + reach * (0.32 * t - 0.3 * t * t), line[at].z + Math.sin(way) * reach * t);
        });
        tube(branch, branch.map((_, step) => Math.min(0.10, radii[at] * 0.6) * (1 - 0.8 * step / 5)), 90 * density, 0.6);
        for (const step of [1, 3, 4, 5]) if (random() < 0.8 * (0.5 + 0.5 * density)) spray(branch[step], way, between(0.55, 1.15) * (0.55 + 0.5 * at / 14));
      }
    }
    // Lianas hang from the lower ones.
    if (bough < 6) {
      const from = line[3 + Math.floor(random() * 8)];
      const [drop, sway] = [Math.min(from.y - 1.5, between(3, 7)), between(0, 6)];
      for (let down = 0; down < drop; down += 0.03 / density) {
        const turned = down * 9 + sway;
        const [nx, nz] = [Math.cos(turned), Math.sin(turned)];
        add(from.x + 0.10 * Math.sin(down * 0.9 + sway) + nx * 0.025, from.y - down, from.z + nz * 0.025, 0, 0.2, 0, 0.5 * (1 - 0.6 * down / drop), 0.012);
      }
    }
  }

  // The top: short boughs all round, ever shorter up to the tip, so that the trunk does not end bare.
  const tip = 37.5;
  const lead = Array.from({ length: 12 }, (_, at) => {
    const y = 30 + (tip - 30) * at / 11;
    const [mx, mz] = middle(y);
    return new Vector3(mx, y, mz);
  });
  tube(lead, lead.map(({ y }) => girth(y, 0)), 120 * density, 0.8);
  const uppers = 9;
  for (let bough = 0; bough < uppers; bough++) {
    yield;
    const part = bough / (uppers - 1);
    const high = 31.7 + 5.0 * part ** 0.9;
    // To either side in turn as the ones below, and now and then one to the back.
    const turn = toView + (bough % 2 ? 1 : -1) * (1.5 + 0.35 * Math.sin(bough * 1.9));
    const long = (4.3 * (1 - part) + 0.75) * between(0.92, 1.08);
    const [mx, mz] = middle(high);
    const line = Array.from({ length: 11 }, (_, at) => {
      const t = at / 10;
      const way = turn + 0.18 * Math.sin(bough + t * 4);
      return new Vector3(mx + Math.cos(way) * long * t, high + long * (0.40 * t - 0.22 * t * t), mz + Math.sin(way) * long * t);
    });
    tube(line, line.map((_, at) => (0.05 + 0.14 * (1 - part)) * (1 - 0.8 * at / 10)), 120 * density, 0.75);
    const big = 0.45 + 0.35 * (1 - part);
    for (let at = 3; at <= 10; at++) {
      if (random() > 0.5 + 0.5 * density) continue;
      spray(line[at], turn, between(0.6, 1.1), big);
      if (at < 10) for (const hand of [-1, 1]) {
        const reach = between(0.3, 0.9) * (0.35 + 0.65 * (1 - part));
        const way = turn + hand * between(0.7, 1.1);
        spray(new Vector3(line[at].x + Math.cos(way) * reach, line[at].y + 0.05, line[at].z + Math.sin(way) * reach), way, between(0.55, 1.05), big);
      }
    }
  }
  // The tip itself: a few small sprays round it.
  for (let one = 0; one < 5; one++) spray(new Vector3(lead[11].x, tip - 0.25 * (one % 2), lead[11].z), one * 1.26, between(0.8, 1.1), 0.42);
  return { bark, leaves, shade, black, trunkPlaces, limbs, roots };
}

/** The four parts of it that are marked, each by where it is seen, across and up; and for the boughs, where the climb comes to them. */
function marked(limbs, roots) {
  const across = ({ x, z }) => x * Math.sin(toView) - z * Math.cos(toView);
  const closest = (lines, side, up) => lines.flat().reduce((best, one) => (Math.hypot(across(one) - side, one.y - up) < Math.hypot(across(best) - side, best.y - up) ? one : best));
  const trunk = (up) => {
    const [x, z] = middle(up);
    const out = girth(up, toView);
    return new Vector3(x + Math.cos(toView) * out, up, z + Math.sin(toView) * out);
  };
  return [
    { at: closest(roots.map((line) => line.filter(({ x, z }) => x * Math.cos(toView) + z * Math.sin(toView) > 0.5)), -5, 0) },
    { at: trunk(4.4) },
    { at: closest(limbs, 9, 12.2), climb: closest(limbs, 6.5, 12.5) },
    { at: closest(limbs, -4.5, 26.5), climb: closest(limbs, -6, 19) },
  ];
}

export function* createGiant({ uTime, uHeight, density }) {
  const { x, ahead } = giantAt;
  const foot = heightAt(x, ahead);
  const { bark, leaves, shade, black, trunkPlaces, limbs, roots } = yield* paint(density, (aside, back) => heightAt(x + aside, ahead - back) - foot);
  const [uNear, uForm, uInto, uRisen, uOpened, uHidden, uUnder, uFocus] = [{ value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }, { value: new Vector4(0, 0, 0, 8) }];
  const group = new Group();
  group.position.set(x, foot, -ahead);
  const body = new BufferGeometry();
  body.setAttribute("position", new Float32BufferAttribute(black.position, 3));
  body.setAttribute("trunk", new Float32BufferAttribute(Float32Array.from({ length: black.position.length / 3 }, (_, index) => (index < trunkPlaces ? 1 : 0)), 1));
  body.setIndex(black.index);
  const core = new Mesh(body, new ShaderMaterial({
    uniforms: { uHidden, uOpened }, side: DoubleSide,
    // It draws in with the bark, and at last to nothing; that of the boughs crumbles first. The roots on the ground have none: the ground shows between their grains.
    vertexShader: `
      attribute float trunk;
      varying vec3 vPlace;
      varying float vLeft;
      varying float vOutside;
      ${drawing}
      ${outside}
      void main() {
        vec3 at = drawnIn(position, 0.93 * (1.0 - smoothstep(0.6, 1.0, uHidden)));
        vPlace = position;
        // The dark inside of the trunk goes while its core is to be seen.
        vOutside = mix(outsideOf(position), 1.0 - glassAt(position.y), trunk);
        vLeft = trunk > 0.5 ? at.y - givenWay() : position.y < 3.0 ? -1.0 : 1.5 - 1.6 * smoothstep(0.0, 0.25, uHidden);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vPlace;
      varying float vLeft;
      varying float vOutside;
      void main() {
        // Its bare tip, above the last of the bark, is not to be seen.
        if (vPlace.y > 31.8) discard;
        // It crumbles away grain by grain.
        float grain = fract(sin(dot(floor(vPlace * 14.0), vec3(12.99, 78.23, 37.72))) * 43758.5);
        if (vLeft < 1.5 * grain || vOutside < 0.98 * grain + 0.01) discard;
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      }
    `,
  }));
  core.renderOrder = -1;
  group.add(core);
  const fine = [];
  // As the bark and the leaves of the others (trees.js).
  const plain = [0.09, 0.52, 0.62];
  /** Draws the grains in a shuffled order, so that the first of them are an even share of all. */
  const thinned = (points) => {
    const count = points.geometry.getAttribute("position").count;
    const order = new Uint32Array(count).map((_, index) => index);
    const pick = seeded(5077);
    for (let at = count - 1; at > 0; at--) {
      const other = Math.floor(pick() * (at + 1));
      [order[at], order[other]] = [order[other], order[at]];
    }
    points.geometry.setIndex(new BufferAttribute(order, 1));
    fine.push({ points, count });
  };
  const cloud = (attributes, vertexShader, soft) => {
    const geometry = new BufferGeometry();
    for (const [name, [list, each]] of Object.entries(attributes)) geometry.setAttribute(name, list instanceof Uint8Array ? new BufferAttribute(list, each, true) : new Float32BufferAttribute(list, each));
    const points = new Points(geometry, new ShaderMaterial({
      uniforms: { uTime, uHeight, uNear, uForm, uInto, uRisen, uOpened, uHidden, uUnder, uFocus }, vertexShader, fragmentShader: soft ? softFragment : solidFragment,
      ...(soft && { blending: AdditiveBlending, transparent: true, depthWrite: false }),
    }));
    points.renderOrder = soft ? 3 : -1;
    group.add(points);
    return points;
  };
  thinned(cloud({ position: [bark.position, 3], facing: [bark.facing, 3], grain: [bark.grain, 3], trunk: [bark.trunk, 1], tint: [yield* tinted(bark.position, plain), 3], flow: [yield* threaded(bark.position), 3] }, barkVertex, true));
  const behind = cloud({ position: [shade.position, 3], grain: [shade.grain, 2] }, leafVertex, false);
  thinned(cloud({ position: [leaves.position, 3], grain: [leaves.grain, 2], tint: [yield* tinted(leaves.position, [0.10, 0.60, 0.76]), 3] }, leafVertex, true));
  const spots = marked(limbs, roots);
  const deep = yield* createGiantRoots({ uTime, uHeight, density, middle, limbs });
  group.add(deep.group);
  spots[0].under = deep.mark;
  // Where the light lies while each part has its turn, and how far it reaches.
  const parts = [[new Vector3(0, 0, 0), 7.5], [new Vector3(0, 7, 0), 5.5], [spots[2].climb, 6], [spots[3].climb, 6.5]].map(([{ x, y, z }, reach]) => new Vector4(x, y, z, reach));
  return {
    group,
    /** The places that are marked in the picture (see nodes.js). */
    spots,
    /** `near`, 0 to 1, is how far the walk has turned aside to it, `form` how far it has lit up, and `climb` where the climb is (see climbAt). */
    update(walked, near, form = 0, climb = null) {
      group.visible = walked > ahead - 40 && walked < ahead + 14;
      uForm.value = form;
      deep.update(climb);
      // Nothing of the tree is there while its roots are looked at.
      uHidden.value = climb?.hidden ?? 0;
      uUnder.value = climb?.under ?? 0;
      const seen = uHidden.value < 1;
      core.visible = behind.visible = seen;
      for (const { points } of fine) points.visible = seen;
      uOpened.value = Math.min(1, (climb?.acts[1].grown ?? 0) * 1.7);
      // From afar a part of the grains will do.
      const share = Math.max(near, Math.min(1, 7 / Math.max(1, Math.abs(ahead - walked))) ** 0.8 * 0.6);
      for (const { points, count } of fine) points.geometry.setDrawRange(0, Math.ceil(count * share));
      uNear.value = near;
      uInto.value = climb?.into ?? 0;
      if (!uInto.value) return;
      uRisen.value = climb.risen;
      const all = climb.turns.reduce((sum, turn) => sum + turn, 0);
      if (!all) return;
      // Seen from further back, more of it stays in the light.
      const spread = 1 + 1.3 * climb.back;
      uFocus.value.set(0, 0, 0, 0);
      climb.turns.forEach((turn, index) => uFocus.value.addScaledVector(parts[index], turn / all));
      uFocus.value.w *= spread;
    },
  };
}
