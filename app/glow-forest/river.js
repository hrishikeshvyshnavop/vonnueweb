import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial } from "three";
import { gathering } from "./gathering";
import { riverBend, seeded, waterLevel } from "./valley";

// The river: threads of light drifting with the current, away into the forest. Only the stretch
// round the visitor is ever drawn; threads that fall behind come in again far ahead.

const reach = 62; // metres of river drawn at a time
const behind = 5; // how much of that lies behind the visitor
const beads = 34; // in each thread

const vertexShader = `
  uniform float uTime;
  uniform float uHeight;
  uniform float uAhead;
  attribute vec4 thread; // where it starts, how far across (-1 to 1), its seed, and how close by it keeps (0 to 1)
  varying vec3 vLight;
  ${gathering}
  // The same course as in valley.js.
  float middle(float ahead) {
    float path = 1.7 * sin(ahead * 0.062) + 0.7 * sin(ahead * 0.151 + 0.8);
    float bend = clamp((${riverBend.end.toFixed(1)} - ahead) / ${(riverBend.end - riverBend.start).toFixed(1)}, 0.0, 4.0);
    return path - ${riverBend.aside.toFixed(1)} * bend * bend;
  }
  void main() {
    float across = thread.y;
    float seed = thread.z;
    // Quickest in the middle of the stream.
    float speed = 0.5 + 0.7 * (1.0 - across * across) + 0.25 * seed;
    float from = uAhead - ${behind.toFixed(1)};
    // Most threads keep to the near water, where they are seen; only some run on into the distance.
    float stretch = min(${reach.toFixed(1)}, ${behind.toFixed(1)} + 9.0 / max(0.01, thread.w));
    float ahead = from + mod(thread.x + uTime * speed - from, stretch) + position.x;
    float slant = (middle(ahead + 0.1) - middle(ahead - 0.1)) / 0.2;
    float wide = 2.7 + 0.45 * sin(ahead * 0.23);
    // Threads weave a little, and curl where the water slows by the banks.
    float weave = 0.13 * sin(ahead * 0.55 + across * 3.0 + uTime * 0.2) + 0.05 * sin(ahead * 1.7 - uTime * 0.4 + across * 6.0 + seed * 1.5);
    float x = middle(ahead) + (across * wide + weave) * sqrt(1.0 + slant * slant);
    // Low waves run down the stream.
    float swell = sin(ahead * 1.1 - uTime * 1.2 + x * 1.7 + 1.4 * sin(x * 0.8 + ahead * 0.37)) * 0.4
      + sin(ahead * 1.9 - uTime * 1.6 - x * 2.3 + 1.2 * sin(ahead * 0.7)) * 0.35 + sin(ahead * 4.1 - uTime * 2.4 + x * 3.1) * 0.25;
    vec4 view = viewMatrix * vec4(x, ${waterLevel.toFixed(2)} + 0.035 * swell, -ahead, 1.0);
    float away = max(0.3, -view.z);
    float along = position.y; // 0 at the tail of the thread, 1 at its head
    float head = step(0.99, along);
    float size = (0.008 + 0.005 * along + head * 0.012 * seed) * uHeight * projectionMatrix[1][1] * 0.5 / away;
    float shown = clamp(size, 1.3, uHeight * 0.011);
    vec3 color = mix(vec3(0.20, 0.72, 0.95), vec3(0.34, 0.48, 1.0), smoothstep(5.0, 22.0, away));
    // Light gathers on the crests, and here and there one glints.
    float crest = smoothstep(0.0, 0.9, swell);
    float glint = crest * step(0.93, fract(seed * 37.0 + position.x * 5.3));
    // A thread fades in and out at both ends of the stretch, and toward its own tail.
    float edge = smoothstep(0.0, 3.0, ahead - from) * smoothstep(stretch, stretch * 0.7, ahead - from);
    vLight = (color * (0.5 + 1.6 * crest) + vec3(0.7, 0.9, 1.0) * glint) * (0.25 + 0.75 * along)
      * min(1.0, 0.3 + size / shown) * mix(1.0, 0.3, smoothstep(4.0, 26.0, away)) * edge * gathered(away, 0.0, seed);
    gl_PointSize = shown;
    if (position.z > 0.0) {
      // Under the threads lies a sheen, in broad, faint grains.
      vLight = color * (0.004 + 0.02 * crest) * edge * exp(-away * 0.06) * gathered(away, 0.0, seed);
      gl_PointSize = min(size * 40.0, uHeight * 0.12);
    }
    gl_Position = edge > 0.0 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
  }
`;
const fragmentShader = `
  varying vec3 vLight;
  void main() {
    gl_FragColor = vec4(vLight * (1.0 - smoothstep(0.1, 0.5, length(gl_PointCoord - 0.5))), 1.0);
    #include <colorspace_fragment>
  }
`;

export function createRiver({ uTime, uHeight, uOpen, density = 1 }) {
  const random = seeded(27103);
  const [position, thread] = [[], []];
  const count = Math.round(2600 * density);
  for (let index = 0; index < count; index++) {
    const long = 0.9 + random() * 2.2;
    const own = [random() * reach * 20, (random() * 2 - 1) * (random() < 0.8 ? 1 : 1.06), random(), random()];
    for (let bead = 0; bead < beads; bead++) {
      const along = bead / (beads - 1);
      position.push(along * long, along, 0);
      thread.push(...own);
    }
    if (index % 4 === 0) {
      position.push(0, 0, 1);
      thread.push(own[0], own[1] * 0.85, own[2], random() * 0.5);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("thread", new Float32BufferAttribute(thread, 4));
  const uAhead = { value: 0 };
  const points = new Points(geometry, new ShaderMaterial({
    vertexShader, fragmentShader, uniforms: { uTime, uHeight, uOpen, uAhead },
    blending: AdditiveBlending, transparent: true, depthWrite: false,
  }));
  points.frustumCulled = false;
  points.renderOrder = 5;
  return {
    points,
    update(ahead) {
      uAhead.value = ahead;
      points.visible = ahead + reach > riverBend.start;
    },
  };
}
