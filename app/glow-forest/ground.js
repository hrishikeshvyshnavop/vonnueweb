import { gathering } from "./gathering";
import { AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, PlaneGeometry, Points, ShaderMaterial } from "three";
import { giantAt, toView } from "./journey";
import { signalShader, signalUniforms } from "./signals";
import { forestLength, fromRiver, heightAt, pathAt, seeded } from "./valley";

// The ground: nothing but particles on black. They lie in fine chains, like combed hair, following
// the curve of the land, each chain ending in a bright bead; longer ones sweep round the mounds.

const stretch = 6; // metres of forest in each piece, so only what is in view is drawn

const grade = `
  uniform float uTeal; // 1 where it keeps to the colour of the leaves
  // Cool white-blue close by and along the path, lilac over the slopes, sinking into black far off.
  vec3 groundLight(float aside, float away, float seed) {
    vec3 cyan = vec3(0.16, 0.62, 0.80);
    vec3 lilac = vec3(0.26, 0.42, 0.92);
    vec3 light = mix(cyan, lilac, (1.0 - uTeal) * clamp(smoothstep(6.0, 17.0, away) * 0.85 + (seed - 0.5) * 0.4, 0.0, 1.0));
    return light * exp(-max(0.0, away - 16.0) * 0.032) * mix(1.0, 0.3, smoothstep(7.0, 22.0, aside));
  }
`;

const beadVertex = `
  uniform float uTime;
  uniform float uHeight;
  attribute vec4 bead; // size, seed, distance from the path, strength
  uniform float uLit;
  varying vec3 vLight;
  ${grade}
  ${gathering}
  ${signalShader}
  void main() {
    float here = gathered(distance(position, cameraPosition), 0.0, bead.y);
    vec4 view = viewMatrix * vec4(here < 1.0 ? flown(position, here, scatter(position)) : position, 1.0);
    float away = -view.z;
    float size = bead.x * uHeight * projectionMatrix[1][1] * 0.5 / max(0.3, away);
    float shown = max(1.25, size);
    float twinkle = 0.72 + 0.28 * sin(uTime * (0.6 + bead.y * 1.8) + bead.y * 60.0);
    vLight = (groundLight(bead.z, away, bead.y) * 1.5 + vec3(0.10, 0.16, 0.18) * step(0.9, bead.w)) * twinkle * bead.w
      * mix(1.35, mix(0.24, 0.62, uTeal), smoothstep(3.0, 24.0, away)) * min(1.0, 0.3 + size / shown) * (1.0 + 2.2 * signalAt(position, 5.0, 11.0));
    gl_PointSize = min(shown, uHeight * 0.012);
    if (bead.w < 0.0) {
      vLight = groundLight(bead.z, away, bead.y) * 0.0035;
      gl_PointSize = min(size, uHeight * 0.1);
    }
    vLight *= (bead.w < 0.0 ? here : kindled(here)) * uLit;
    gl_Position = projectionMatrix * view;
  }
`;
const beadFragment = `
  varying vec3 vLight;
  void main() {
    float radius = length(gl_PointCoord - 0.5);
    float glow = 1.0 - smoothstep(0.1, 0.5, radius);
    gl_FragColor = vec4(vLight * glow, 1.0);
    #include <colorspace_fragment>
  }
`;

/** The slopes of the land, taken from a close grid of heights: they are asked for millions of times. */
function* slopeMap() {
  const mesh = 0.2;
  const [left, back] = [-34, -12];
  const [wide, long] = [Math.round(98 / mesh), Math.round((forestLength + 24) / mesh)];
  const heights = new Float32Array(wide * long);
  for (let row = 0; row < long; row++) {
    if (row % 20 === 0) yield;
    for (let at = 0; at < wide; at++) heights[row * wide + at] = heightAt(left + at * mesh, back + row * mesh);
  }
  return (x, ahead, out) => {
    const across = Math.min(wide - 3, Math.max(1, (x - left) / mesh));
    const along = Math.min(long - 3, Math.max(1, (ahead - back) / mesh));
    const at = Math.floor(along) * wide + Math.floor(across);
    const [u, v] = [across % 1, along % 1];
    const mix = (step) => (1 - v) * ((1 - u) * (heights[at + step] - heights[at - step]) + u * (heights[at + 1 + step] - heights[at + 1 - step]))
      + v * ((1 - u) * (heights[at + wide + step] - heights[at + wide - step]) + u * (heights[at + wide + 1 + step] - heights[at + wide + 1 - step]));
    out.x = mix(1) / (2 * mesh);
    out.ahead = mix(wide) / (2 * mesh);
  };
}

export function* createGround({ uTime, uHeight, uOpen, density = 1 }) {
  const random = seeded(40127);
  const group = new Group();
  const shared = { blending: AdditiveBlending, depthWrite: false, transparent: true };
  const uLit = { value: 1 };
  const uBeside = { value: 0 };
  const beadMaterial = new ShaderMaterial({ vertexShader: beadVertex, fragmentShader: beadFragment, uniforms: { uTime, uHeight, uOpen, uLit, uTeal: { value: 0 }, ...signalUniforms }, ...shared });
  const besideMaterial = new ShaderMaterial({ vertexShader: beadVertex, fragmentShader: beadFragment, uniforms: { ...beadMaterial.uniforms, uLit: uBeside, uTeal: { value: 1 } }, ...shared });

  // Under them is a black shape of the land, which hides what lies behind it. In the mist behind the giant it takes on a little light.
  const land = new PlaneGeometry(130, forestLength + 16, 162, 230);
  land.rotateX(-Math.PI / 2);
  // Further to the right, where one looks past the giant.
  land.translate(25, 0, -forestLength / 2);
  const places = land.getAttribute("position");
  for (let index = 0; index < places.count; index++) places.setY(index, heightAt(places.getX(index), -places.getZ(index)) - 0.05);
  // It opens round the visitor on the way through the riverbed.
  const uGap = { value: 0 };
  const uMist = { value: 0 };
  const earth = new Mesh(land, new ShaderMaterial({
    side: DoubleSide,
    uniforms: { uGap, uMist },
    vertexShader: `
      varying vec3 vPlace;
      void main() {
        vPlace = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uGap;
      uniform float uMist;
      varying vec3 vPlace;
      float hash(vec2 at) { return fract(sin(dot(at, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 at) {
        vec2 cell = floor(at);
        vec2 t = fract(at);
        t = t * t * (3.0 - 2.0 * t);
        return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), t.x), mix(hash(cell + vec2(0.0, 1.0)), hash(cell + 1.0), t.x), t.y);
      }
      void main() {
        // Its rim crumbles grain by grain.
        float grain = fract(sin(dot(floor(vPlace.xz * 9.0), vec2(12.99, 78.23))) * 43758.5);
        if (distance(vPlace.xz, cameraPosition.xz) < uGap * (0.75 + 0.5 * grain)) discard;
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
        if (uMist > 0.0) {
          // Light falls from the mist on all that is turned up to it, in soft patches of moss, and more of it further off.
          vec3 facing = normalize(cross(dFdx(vPlace), dFdy(vPlace)));
          float up = abs(facing.y);
          float away = distance(vPlace, cameraPosition);
          float moss = 0.45 * noise(vPlace.xz * 0.9) + 0.35 * noise(vPlace.xz * 3.1) + 0.2 * noise(vPlace.xz * 9.0);
          float light = up * up * (0.25 + 1.3 * moss * moss) * (0.35 + 0.65 * smoothstep(12.0, 50.0, away));
          gl_FragColor.rgb = vec3(0.004, 0.028, 0.037) * light * uMist;
          #include <colorspace_fragment>
          gl_FragColor.rgb = max(vec3(0.0), gl_FragColor.rgb + (hash(gl_FragCoord.xy) - 0.5) / 180.0);
        }
      }
    `,
  }));
  earth.renderOrder = -2;
  group.add(earth);

  yield;
  const slopeAt = yield* slopeMap();
  const slope = { x: 0, ahead: 0 };
  const pieces = [];
  const beside = [];
  const cloud = ({ position, bead }, material) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
    geometry.setAttribute("bead", new Float32BufferAttribute(bead, 4));
    const points = new Points(geometry, material);
    points.renderOrder = 4;
    group.add(points);
    if (material === besideMaterial) beside.push(points);
    return points;
  };
  for (let start = -6; start < forestLength; start += stretch) {
    let dots = { position: [], bead: [] };
    const draw = (x, ahead, steps, step, strength, swirl, off) => {
      // Nothing grows in the river.
      if (fromRiver(x, ahead) < 0.05) return;
      const seed = random();
      const lift = 0.004 + random() * 0.02;
      let turn = 0;
      for (let at = 0; at <= steps; at++) {
        if (at && fromRiver(x, ahead) < 0) return;
        const y = heightAt(x, ahead);
        const aside = off ?? Math.abs(x - pathAt(ahead));
        // The free end lifts a little off the ground, as a blade of grass does.
        dots.position.push(x, y + lift + (at / steps) ** 2 * lift * 2.5, -ahead);
        const tip = at === steps;
        dots.bead.push(tip ? 0.010 + random() ** 4 * 0.026 : 0.0055 + 0.003 * at / steps, seed, aside, tip ? 1 : strength * (0.3 + 0.7 * at / steps));
        // Along the contour of the land, led astray by a slow swirl.
        slopeAt(x, ahead, slope);
        const steep = Math.hypot(slope.x, slope.ahead);
        const level = Math.atan2(slope.x, -slope.ahead);
        const wander = 1.3 * Math.sin(x * 0.9 + ahead * 0.55) + 1.1 * Math.sin(ahead * 1.05 - x * 0.7 + 2.0);
        const own = Math.min(1, steep * 2.6);
        let heading = level * own + wander * (1 - own) * 0.8 + wander * swirl * 0.42;
        turn += (random() - 0.5) * swirl * 0.35;
        heading += turn;
        x += Math.sin(heading) * step;
        ahead += Math.cos(heading) * step;
      }
    };
    // A faint wash of light lies under the chains, in broad soft grains.
    for (let index = 0; index < 300 * density; index++) {
      const ahead = start + random() * stretch;
      const x = pathAt(ahead) + (random() * 2 - 1) * (random() < 0.6 ? 8 : 24);
      if (fromRiver(x, ahead) < 0.3) continue;
      dots.position.push(x, heightAt(x, ahead) + 0.05, -ahead);
      dots.bead.push(0.4 + random() * 0.5, random(), Math.abs(x - pathAt(ahead)), -1);
    }
    const strands = Math.round(5400 * density);
    for (let index = 0; index < strands; index++) {
      if (index % 100 === 0) yield;
      // Thickest along the path, where the camera is close.
      const side = (random() * 2 - 1) * (random() < 0.7 ? 5.5 : 22);
      const ahead = start + random() * stretch;
      draw(pathAt(ahead) + side, ahead, 9, 0.022 + random() * 0.026, 0.5 + random() ** 2 * 0.5, 1);
      // Every so often a long chain sweeps round the mounds.
      if (index % 12 === 0) {
        const far = start + random() * stretch;
        draw(pathAt(far) + (random() * 2 - 1) * 21, far, 34, 0.1, 0.45 + random() * 0.5, 0.12);
      }
    }
    const beads = cloud(dots, beadMaterial);
    // Round the giant, off the path, the ground is combed as finely, for while it is looked at.
    if (Math.abs(start + stretch / 2 - giantAt.ahead) < 33) {
      dots = { position: [], bead: [] };
      for (let index = 0; index < 1150 * density; index++) {
        if (index % 100 === 0) yield;
        const [x, ahead] = [giantAt.x + (index % 2 ? random() + random() - 1 : random() * 2 - 1) * 42, start + random() * stretch];
        const off = Math.hypot(x - giantAt.x, ahead - giantAt.ahead) * 0.36;
        // The same combed lines as along the path, but longer, since they are seen from further off.
        draw(x, ahead, 14, 0.1 + random() * 0.06, 0.36 + random() ** 2 * 0.7, 0.12, off);
      }
      cloud(dots, besideMaterial).visible = false;
    }
    pieces.push({ middle: start + stretch / 2, beads, points: dots.position.length / 3 });
  }

  // And the land behind it, as far as its trees stand.
  let far = { position: [], bead: [] };
  const seat = { x: 0, ahead: 0 };
  for (let index = 0; index < 4300 * density; index++) {
    if (index % 500 === 0) yield;
    const [deep, side] = [6 + 44 * random(), (random() * 2 - 1) * 48];
    seat.x = giantAt.x - Math.cos(toView) * deep + Math.sin(toView) * side;
    seat.ahead = giantAt.ahead + Math.sin(toView) * deep + Math.cos(toView) * side;
    if (seat.ahead > forestLength || fromRiver(seat.x, seat.ahead) < 0.1) continue;
    const seed = random();
    const strength = 0.3 + 0.7 * random() ** 2;
    let { x, ahead } = seat;
    for (let at = 0; at < 14; at++) {
      far.position.push(x, heightAt(x, ahead) + 0.03, -ahead);
      far.bead.push(at === 13 ? 0.03 : 0.014, seed, 6, strength * (0.35 + 0.05 * at));
      // Combed round the mounds, as those close by.
      slopeAt(x, ahead, slope);
      const own = Math.min(1, Math.hypot(slope.x, slope.ahead) * 2.6);
      const heading = Math.atan2(slope.x, -slope.ahead) * own + 1.2 * Math.sin(x * 0.4 + ahead * 0.3) * (1 - own);
      x += Math.sin(heading) * 0.16;
      ahead += Math.cos(heading) * 0.16;
    }
  }
  cloud(far, besideMaterial).visible = false;
  far = null;

  return {
    group,
    /** How wide the land lies open round the visitor, in metres. */
    open(gap) { uGap.value = gap; },
    /** How much light is left on it, 0 to 1, how `near` the walk has come to the giant, and how `clear` it stands there; once half of the light has gone one sees through it. */
    light(lit, near, clear) {
      uLit.value = lit;
      uBeside.value = 1.7 * lit * near;
      const rest = Math.max(0, (lit - 0.55) / 0.45);
      uMist.value = 0.3 * clear * rest; // nearly black, as everywhere
      for (const points of beside) points.visible = near > 0;
      earth.visible = rest > 0;
    },
    /** Thins the ground out with distance. `detail` is lower on slower computers. */
    update(ahead, detail) {
      for (const { middle, beads, points } of pieces) {
        const away = middle - ahead;
        const share = Math.min(1, Math.max(0.12, 11 / Math.max(1, away))) * detail;
        beads.visible = away > -stretch && away < 66;
        beads.geometry.setDrawRange(0, Math.floor(points * share));
      }
    },
  };
}
