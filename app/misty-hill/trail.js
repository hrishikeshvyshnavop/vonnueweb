import {
  AddEquation, BufferGeometry, CustomBlending, Float32BufferAttribute, OneFactor, Points, ShaderMaterial, Vector2, ZeroFactor,
} from "three";
import { signalUniforms } from "../glow-forest/signals";
import { fromRiver, heightAt, pathAt, seeded } from "../glow-forest/valley";
import { distance, hillAt, hillEnd, smooth, treeAhead } from "./hill";

// The root that shows the way: it comes out from under the lone tree, crosses the hollow and winds on
// between the trunks to the river. It lights up as the page scrolls, a little ahead of the visitor. Where
// the visitor clicks, a signal runs along it both ways. The hill and the forest each draw their own stretch of it; places are in the
// hill's metres (see approach.js).

const from = { x: -7.4, ahead: treeAhead + 0.3 };
const end = distance + 49;
const groundAt = (x, ahead) => (ahead < hillEnd ? hillAt(x, ahead) : heightAt(x, ahead - distance));

/** The middle of the root, from the tree to the river: points a hand apart, each with how far along it lies. */
const course = (() => {
  const points = [];
  let along = 0;
  // First over to the path in a wide bend, then along it, never quite straight.
  const bend = 24;
  const aside = (ahead) => {
    const over = smooth(from.ahead - 3, bend, ahead);
    const path = pathAt(ahead - distance) * smooth(bend - 8, distance + 4, ahead);
    // On the first screen of the forest it keeps to the left of the words.
    const clear = 1.75 * smooth(distance - 3, distance + 1, ahead) * (1 - smooth(distance + 5, distance + 10, ahead));
    return from.x * (1 - over) * 1.12 - clear + (path + 0.75 * Math.sin(ahead * 0.47 + 0.6) + 0.28 * Math.sin(ahead * 1.13)) * over;
  };
  for (let ahead = from.ahead; ahead < end; ahead += 0.05) {
    const x = aside(ahead);
    const last = points.at(-1);
    if (last) along += Math.hypot(x - last.x, ahead - last.ahead);
    points.push({ x, ahead, along });
  }
  return points;
})();

/** How far along the root the place lies that is so many metres ahead. */
function alongAt(ahead) {
  const at = Math.min(course.length - 1, Math.max(0, (ahead - from.ahead) / 0.05));
  const [low, high] = [course[Math.floor(at)], course[Math.ceil(at)]];
  return low.along + (high.along - low.along) * (at % 1);
}

// How far ahead the root is alight, by how far the hill has been passed. It starts with the line about roots.
const lit = [[0.39, from.ahead - 1.5], [0.5, 19], [0.62, 30], [0.82, 40], [1, distance + 20]];
/** How much of the root is alight, in metres along it, on the way down (`go`, 0 to 1) and then on the walk (`ahead`, in the forest's metres). */
export function litTo(go, ahead = 0) {
  if (go <= lit[0][0]) return -2;
  if (go >= 1) return alongAt(distance + 20 + ahead) + Math.max(0, ahead - 28);
  const next = lit.findIndex(([at]) => go < at);
  const [[start, near], [stop, far]] = [lit[next - 1], lit[next]];
  const reached = near + (far - near) * (go - start) / (stop - start);
  return alongAt(reached) - 2 * (1 - smooth(lit[0][0], 0.43, go));
}

// Where along the root the last few signals reached it, and when.
const reached = Array.from({ length: 5 }, () => new Vector2(0, -1000));
let next = 0;

/** Passes a signal from a place on the ground (in the forest's metres) on to the root, if it is near. */
export function signalTrail(x, ahead) {
  let [near, along] = [Infinity, 0];
  for (const point of course) {
    const off = Math.hypot(point.x - x, point.ahead - distance - ahead);
    if (off < near) [near, along] = [off, point.along];
  }
  if (near > 11) return;
  reached[next].set(along, signalUniforms.uNow.value + near / 5);
  next = (next + 1) % reached.length;
}

function paint(density, first, last) {
  const random = seeded(9041);
  const [position, root] = [[], []];
  const add = (x, y, ahead, along, size, light) => {
    const seed = random();
    if (ahead < first || ahead >= last) return;
    position.push(x, y, -ahead);
    root.push(along, size, seed, light);
  };
  // One side root: it leaves the main one, wanders off over the ground, forks, and thins to nothing.
  const branch = (x, ahead, heading, along, long, light, forks) => {
    const step = 0.017 / density;
    const [wave, phase] = [1.4 + random() * 1.8, random() * 7];
    let turned = heading;
    for (let gone = 0; gone < long; gone += step) {
      const left = 1 - gone / long;
      turned += (Math.sin(gone * wave * 2 + phase) * 0.9 + (random() - 0.5) * 3) * step;
      x += Math.sin(turned) * step;
      ahead += Math.cos(turned) * step;
      if (ahead > end || fromRiver(x, ahead - distance) < 0.4) return;
      add(x, groundAt(x, ahead) + 0.03, ahead, along + gone, 0.009 + 0.009 * left, light * (0.25 + 0.75 * left));
      if (forks && random() < step * 1.5) branch(x, ahead, turned + (random() < 0.5 ? -1 : 1) * (0.5 + 0.5 * random()), along + gone, long * left * (0.35 + 0.4 * random()), light * left * 0.8, forks - 1);
    }
  };
  // The main root is a cord of strands, winding round one another.
  const strands = 9;
  for (let strand = 0; strand < strands; strand++) {
    const [turn, wide, light] = [strand / strands * Math.PI * 2, 0.03 + 0.10 * random(), strand < 3 ? 1 : 0.35 + 0.4 * random()];
    const step = 0.014 / density;
    for (let along = 0, at = 0; at < course.length - 2; along += step) {
      while (at < course.length - 2 && course[at + 1].along < along) at++;
      const [low, high] = [course[at], course[at + 1]];
      const part = (along - low.along) / Math.max(1e-6, high.along - low.along);
      const ahead = low.ahead + (high.ahead - low.ahead) * part;
      // Thickest at the tree.
      const thick = wide * (1 + 1.6 * Math.exp(-along * 0.22));
      const round = turn + along * (1.1 + strand * 0.13) + Math.sin(along * 0.7 + strand);
      const x = low.x + (high.x - low.x) * part + Math.cos(round) * thick;
      add(x, groundAt(x, ahead) + 0.04 + thick * 0.55 * (1 + Math.sin(round)), ahead, along, strand < 3 ? 0.017 : 0.011, light);
    }
  }
  for (let along = 0.4; along < course.at(-1).along - 2; along += 0.24 + random() * 0.4) {
    const at = course.findIndex((point) => point.along >= along);
    const [here, next] = [course[at], course[at + 1]];
    const heading = Math.atan2(next.x - here.x, next.ahead - here.ahead);
    branch(here.x, here.ahead, heading + (random() < 0.5 ? -1 : 1) * (0.35 + 0.8 * random()), along, 1.2 + 4.6 * random() ** 1.5, 0.75 + 0.55 * random(), 2);
  }
  return { position, root };
}

const vertexShader = `
  uniform float uTime;
  uniform float uHeight;
  uniform float uLit;
  uniform float uStrength;
  uniform float uNow;
  uniform vec2 uReached[5];
  attribute vec4 root; // how far along it lies, size, seed, brightness
  varying vec3 vLight;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    float away = max(0.3, -view.z);
    float behind = uLit - root.x;
    float alight = smoothstep(0.0, 1.6, behind);
    // The light at its tip, and the signals.
    float tip = exp(-behind * behind * 0.35) * step(0.0, behind);
    float pulse = 0.0;
    for (int index = 0; index < 5; index++) {
      float off = abs(root.x - uReached[index].x);
      float past = (uNow - uReached[index].y) * 7.0 - off;
      pulse += step(0.0, past) * exp(-past * 0.7) * exp(-off * 0.045);
    }
    pulse = min(1.0, pulse);
    float size = root.y * (1.0 + 0.7 * max(tip, pulse)) * uHeight * projectionMatrix[1][1] * 0.5 / away;
    float shown = clamp(size, 1.5, uHeight * 0.014);
    vec3 color = mix(vec3(0.05, 0.42, 0.58), vec3(0.16, 0.34, 0.95), smoothstep(0.35, 0.9, root.z) * 0.7);
    color = color * (0.45 + 0.12 * sin(uTime * 0.9 + root.x * 0.8 + root.z * 6.0)) + vec3(0.42, 0.86, 1.0) * (1.4 * pulse + 1.3 * tip);
    vLight = color * root.w * alight * uStrength * min(1.0, 0.3 + size / shown) * smoothstep(0.5, 1.6, away) * exp(-max(0.0, away - 9.0) * 0.035);
    gl_PointSize = shown;
    gl_Position = behind > 0.0 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
  }
`;
const fragmentShader = `
  varying vec3 vLight;
  void main() {
    gl_FragColor = vec4(vLight * (1.0 - smoothstep(0.08, 0.5, length(gl_PointCoord - 0.5))), 1.0);
    #include <colorspace_fragment>
  }
`;

/** The root's stretch on the hill, or the one in the forest. */
export function createTrail({ uTime, uHeight, density, forest = false }) {
  const { position, root } = forest ? paint(density, hillEnd, end) : paint(density, 0, hillEnd);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("root", new Float32BufferAttribute(root, 4));
  const [uLit, uStrength] = [{ value: -2 }, { value: 1 }];
  const points = new Points(geometry, new ShaderMaterial({
    uniforms: { uTime, uHeight, uLit, uStrength, uNow: signalUniforms.uNow, uReached: { value: reached } }, vertexShader, fragmentShader,
    transparent: true, depthWrite: false,
    // It only adds light, and leaves the picture as clear as it was.
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
  }));
  points.position.z = forest ? distance : 0;
  points.frustumCulled = false;
  points.renderOrder = 5;
  return {
    points,
    /** Lights it as far as the visitor has come: down the hill (`go`), then along the valley (`ahead`). */
    update(go, ahead = 0) {
      uLit.value = litTo(go, ahead);
      // Among the trees it steps back a little, so the other sights have their turn.
      uStrength.value = 1 - 0.6 * smooth(4, 16, ahead);
      points.visible = uLit.value > 0 && ahead < end - distance + 4;
    },
  };
}
