import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, IcosahedronGeometry, ShaderMaterial, Vector3 } from "three";
import { forestRandom } from "./forest-geometry";

// The crowns of the great trees: billowing blue foliage, heaped up in puffs like summer cloud,
// pale where the moon falls on top of each puff and deep navy beneath. A crown is made of small
// cards that always face the camera, each a sprig of many tiny leaves, over dark solid hearts
// that close it.

const tones = ["#050b2c", "#1d3f9e", "#77a6f0"].map((value) => new Color(value));
const moon = new Vector3(-0.34, 0.86, 0.38).normalize();

/** Heaps a crown round the upper reaches of a tree's great limbs; on the hero only near their ends. */
export function buildCrown(limbs, random, high = false) {
  const between = (min, max) => min + random() * (max - min);
  const puffs = [];
  for (const limb of limbs.filter(({ level, radius }) => level === 1 && radius[1] < radius[0])) {
    for (const t of high ? [0.84, 1] : [0.62, 0.8, 0.98]) {
      const at = limb.curve.getPointAt(t);
      const size = between(0.62, 0.92);
      puffs.push({ at: at.add(new Vector3(between(-0.25, 0.25), between(0, 0.3), between(-0.25, 0.25))), size });
    }
  }
  const middle = puffs.reduce((sum, { at }) => sum.add(at), new Vector3()).divideScalar(puffs.length);
  // More of them fill the crown out into one mass, smaller toward its top.
  for (let index = 0; index < (high ? 12 : 17); index++) {
    const up = 1 - 1.35 * (index + 0.5) / (high ? 12 : 17);
    const round = index * 2.39996;
    const across = Math.sqrt(1 - up * up);
    puffs.push({
      at: new Vector3(middle.x + Math.cos(round) * across * 1.9, middle.y + 0.35 + up * 1.55, middle.z + Math.sin(round) * across * 1.6),
      size: between(0.7, 1.0) * (1 - 0.2 * Math.max(0, up)),
    });
  }
  const low = Math.min(...puffs.map(({ at, size }) => at.y - size));
  const top = Math.max(...puffs.map(({ at, size }) => at.y + size));

  const [positions, normals, cards, shades, indices, grains] = [[], [], [], [], [], []];
  const at = new Vector3();
  const way = new Vector3();
  const deep = (point) => 0.3 + 0.7 * Math.min(1, Math.max(0, (point.y - low) / (top - low)) * 1.25);
  // The hearts come first, so they are drawn first and hide everything behind them.
  const heart = new IcosahedronGeometry(1, 1).getAttribute("position");
  for (const puff of puffs) {
    for (let corner = 0; corner < heart.count; corner++) {
      way.fromBufferAttribute(heart, corner);
      at.copy(puff.at).addScaledVector(way, puff.size * 0.74);
      indices.push(positions.length / 3);
      positions.push(at.x, at.y, at.z);
      normals.push(way.x, way.y, way.z);
      cards.push(0, 0, 0, 0);
      shades.push(0.3 * deep(at), 0);
    }
  }
  for (const puff of puffs) {
    const tone = between(0.8, 1.12);
    const phase = between(0, 6);
    for (let card = 0; card < 58; card++) {
      const up = 1 - 2 * (card + random()) / 58;
      const round = card * 2.39996 + phase;
      const across = Math.sqrt(Math.max(0, 1 - up * up));
      way.set(Math.cos(round) * across, up, Math.sin(round) * across);
      // Each puff is lobed itself, so no outline is a plain circle.
      const lobe = 1 + 0.15 * Math.sin(way.x * 6 + phase) * Math.sin(way.y * 5 + phase * 2) + 0.1 * Math.sin(way.z * 9 - phase);
      at.copy(puff.at).addScaledVector(way, puff.size * 0.9 * lobe);
      if (puffs.some((other) => other !== puff && other.at.distanceTo(at) < other.size * 0.68)) continue;
      const shade = deep(at) * tone;
      const size = puff.size * between(0.3, 0.44);
      const roll = random() * Math.PI * 2;
      const [c, s] = [Math.cos(roll) * size, Math.sin(roll) * size];
      const first = positions.length / 3;
      const seed = random();
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        positions.push(at.x, at.y, at.z);
        normals.push(way.x, way.y, way.z);
        cards.push(x * c - y * s, x * s + y * c, x * 0.5 + 0.5, y * 0.5 + 0.5);
        shades.push(shade, 0.01 + seed);
      }
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
      // The same leaves as loose grains, for when the crown comes together and apart.
      const light = Math.min(1, Math.max(0, 0.3 + 0.7 * way.dot(moon))) * shade;
      for (let grain = 0; grain < 7; grain++) {
        const color = light < 0.45 ? tones[0].clone().lerp(tones[1], light / 0.45) : tones[1].clone().lerp(tones[2], (light - 0.45) / 0.55);
        const loose = new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(size * 1.7).addScaledVector(way, size * 0.3);
        grains.push({ axis: at.clone(), offset: loose, order: 0.2, color: color.multiplyScalar(between(0.7, 1.4)), size: between(0.012, 0.026) });
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("card", new Float32BufferAttribute(cards, 4));
  geometry.setAttribute("shade", new Float32BufferAttribute(shades, 2));
  geometry.setIndex(indices);
  return { geometry, grains };
}

/** The same crown for a tree far off: a third of its sprigs, each larger, to cover as much. */
export function thinCrown(crown) {
  const geometry = crown.clone();
  const card = geometry.getAttribute("card");
  for (let corner = 0; corner < card.count; corner++) card.setXY(corner, card.getX(corner) * 1.6, card.getY(corner) * 1.6);
  const shade = geometry.getAttribute("shade");
  const index = crown.getIndex().array;
  const kept = [];
  let sprigs = 0;
  for (let first = 0; first < index.length;) {
    const heart = shade.getY(index[first]) === 0;
    const size = heart ? 3 : 6;
    if (heart || sprigs++ % 3 === 0) for (let corner = 0; corner < size; corner++) kept.push(index[first + corner]);
    first += size;
  }
  geometry.setIndex(kept);
  return geometry;
}

// One sprig: many tiny pointed leaves, the later ones lying over the earlier and catching more
// light. Red holds each leaf's own light, alpha its shape.
let sprig;
function sprigTexture() {
  if (sprig) return sprig;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  const random = forestRandom(7741);
  const count = 210;
  for (let leaf = 0; leaf < count; leaf++) {
    const out = Math.sqrt(random()) * 0.4 * size;
    const round = random() * Math.PI * 2;
    const long = size * (0.034 + random() * 0.03);
    const light = Math.round(255 * (0.16 + 0.6 * leaf / count + random() * 0.24));
    context.save();
    context.translate(size / 2 + Math.cos(round) * out, size / 2 + Math.sin(round) * out);
    context.rotate(round + (random() - 0.5) * 2.2);
    context.fillStyle = `rgb(${light} ${light} ${light})`;
    context.beginPath();
    context.moveTo(-long, 0);
    context.quadraticCurveTo(0, -long * 0.75, long * 1.15, 0);
    context.quadraticCurveTo(0, long * 0.75, -long, 0);
    context.fill();
    context.restore();
  }
  sprig = new CanvasTexture(canvas);
  sprig.anisotropy = 2;
  return sprig;
}

const leafVertex = `
  attribute vec4 card; // the corner's offset, and its place on the sprig
  attribute vec2 shade; // how much light reaches this deep into the crown, and the card's seed (0: a heart)
  uniform float uTime;
  varying vec2 vSprig;
  varying vec2 vShade;
  varying float vMoon;
  varying float vDepth;
  void main() {
    mat4 stand = modelMatrix;
    #ifdef USE_INSTANCING
      stand = modelMatrix * instanceMatrix;
    #endif
    vec4 world = stand * vec4(position, 1.0);
    float size = length(stand[0].xyz);
    // A slow breeze: whole boughs lean, and the sprigs on them tremble.
    float lean = sin(uTime * 0.6 + world.x * 0.35 + world.z * 0.2);
    world.x += (lean * 0.022 + sin(uTime * 1.7 + shade.y * 40.0) * 0.009) * size;
    vec4 view = viewMatrix * world;
    view.xy += card.xy * size;
    vSprig = card.zw;
    vShade = shade;
    vMoon = dot(normalize(mat3(stand) * normal), vec3(${moon.toArray().map((value) => value.toFixed(4)).join(", ")}));
    vDepth = -view.z;
    gl_Position = projectionMatrix * view;
  }
`;
const leafFragment = `
  uniform sampler2D uSprig;
  uniform float uShow;
  uniform float uFog;
  uniform float uSight;
  uniform float uBright;
  uniform vec3 uFogColor;
  uniform vec3 uTones[3];
  varying vec2 vSprig;
  varying vec2 vShade;
  varying float vMoon;
  varying float vDepth;
  void main() {
    float leaf = 0.3;
    if (vShade.y > 0.0) {
      vec4 sprig = texture2D(uSprig, vSprig);
      if (sprig.a < 0.42) discard;
      leaf = sprig.r;
    }
    // Gathers and comes apart leaf by leaf; the dark hearts fill in grain by grain, once leaves hide them.
    if (vShade.y == 0.0) {
      float grain = fract(sin(dot(floor(gl_FragCoord.xy / 2.0), vec2(12.99, 78.23))) * 43758.5);
      if (grain >= smoothstep(0.45, 0.95, uShow)) discard;
    } else if (uShow < 0.999 && fract(sin(dot(vec3(floor(vSprig * 22.0), vShade.y * 91.0), vec3(12.99, 78.23, 37.72))) * 43758.5) >= uShow) discard;
    float light = clamp(0.30 + 0.70 * vMoon, 0.0, 1.0) * vShade.x;
    light = clamp(light + (leaf - 0.5) * (0.16 + 0.5 * light), 0.0, 1.0);
    vec3 color = light < 0.45 ? mix(uTones[0], uTones[1], light / 0.45) : mix(uTones[1], uTones[2], (light - 0.45) / 0.55);
    color *= (0.45 + 0.85 * leaf) * uBright;
    color = mix(color, uFogColor, min(0.8, 1.0 - exp(-vDepth * 0.03)) * uFog);
    color *= 1.0 - smoothstep(uSight * 0.55, uSight, vDepth);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

/** The leaves' material. `show` is the uniform that gathers them (0–1), `fog` how far the dark takes them. */
export function createLeafMaterial({ uTime, uFogColor, uSight = { value: 1e6 } }, show, fog = 1) {
  return new ShaderMaterial({
    vertexShader: leafVertex,
    fragmentShader: leafFragment,
    uniforms: { uSprig: { value: sprigTexture() }, uTones: { value: tones }, uBright: { value: 1 }, uShow: show, uFog: { value: fog }, uTime, uFogColor, uSight },
  });
}
