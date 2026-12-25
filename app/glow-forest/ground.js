import { gathering } from "./gathering";
import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Group, Mesh, PlaneGeometry, Points, ShaderMaterial } from "three";
import { forestLength, heightAt, pathAt, seeded, slopeAt } from "./valley";

// The ground: nothing but particles on black. They lie in fine chains, like combed hair, following
// the curve of the land, each chain ending in a bright bead; longer ones sweep round the mounds.

const stretch = 6; // metres of forest in each piece, so only what is in view is drawn

const grade = `
  // Cool white-blue close by and along the path, lilac over the slopes, sinking into black far off.
  vec3 groundLight(float aside, float away, float seed) {
    vec3 cyan = vec3(0.16, 0.62, 0.80);
    vec3 lilac = vec3(0.26, 0.42, 0.92);
    vec3 light = mix(cyan, lilac, clamp(smoothstep(6.0, 17.0, away) * 0.85 + (seed - 0.5) * 0.4, 0.0, 1.0));
    return light * exp(-max(0.0, away - 16.0) * 0.032) * mix(1.0, 0.3, smoothstep(7.0, 22.0, aside));
  }
  // A slow pulse of light runs along the ground, away into the forest.
  float pulse(float ahead, float seed) {
    float at = fract((ahead + seed * 5.0) / 46.0 - uTime * 0.075);
    return smoothstep(0.86, 1.0, at);
  }
`;

const beadVertex = `
  uniform float uTime;
  uniform float uHeight;
  attribute vec4 bead; // size, seed, distance from the path, strength
  varying vec3 vLight;
  ${grade}
  ${gathering}
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    float away = -view.z;
    float size = bead.x * uHeight * projectionMatrix[1][1] * 0.5 / max(0.3, away);
    float shown = max(1.25, size);
    float twinkle = 0.72 + 0.28 * sin(uTime * (0.6 + bead.y * 1.8) + bead.y * 60.0);
    vLight = (groundLight(bead.z, away, bead.y) * 1.5 + vec3(0.10, 0.16, 0.18) * step(0.9, bead.w)) * twinkle * bead.w
      * mix(1.35, 0.24, smoothstep(3.0, 24.0, away)) * min(1.0, 0.3 + size / shown) * (1.0 + 1.4 * pulse(-position.z, bead.y));
    gl_PointSize = min(shown, uHeight * 0.012);
    if (bead.w < 0.0) {
      vLight = groundLight(bead.z, away, bead.y) * 0.0035;
      gl_PointSize = min(size, uHeight * 0.1);
    }
    float here = gathered(away, 0.0, bead.y);
    vLight *= here * (1.0 + 1.6 * sin(3.14159 * here));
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

export function createGround({ uTime, uHeight, uOpen, density = 1 }) {
  const random = seeded(40127);
  const group = new Group();
  const shared = { blending: AdditiveBlending, depthWrite: false, transparent: true };
  const beadMaterial = new ShaderMaterial({ vertexShader: beadVertex, fragmentShader: beadFragment, uniforms: { uTime, uHeight, uOpen }, ...shared });

  // Under them is a black, unseen shape of the land, which only hides what lies behind it.
  const land = new PlaneGeometry(80, forestLength + 16, 100, 230);
  land.rotateX(-Math.PI / 2);
  land.translate(0, 0, -forestLength / 2);
  const places = land.getAttribute("position");
  for (let index = 0; index < places.count; index++) places.setY(index, heightAt(places.getX(index), -places.getZ(index)) - 0.05);
  const earth = new Mesh(land, new ShaderMaterial({
    vertexShader: "void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); }",
  }));
  earth.renderOrder = -2;
  group.add(earth);

  const slope = { x: 0, ahead: 0 };
  const pieces = [];
  for (let start = -6; start < forestLength; start += stretch) {
    const dots = { position: [], bead: [] };
    const draw = (x, ahead, steps, step, strength, swirl) => {
      const seed = random();
      const lift = 0.004 + random() * 0.02;
      let turn = 0;
      for (let at = 0; at <= steps; at++) {
        const y = heightAt(x, ahead);
        const aside = Math.abs(x - pathAt(ahead));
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
      dots.position.push(x, heightAt(x, ahead) + 0.05, -ahead);
      dots.bead.push(0.4 + random() * 0.5, random(), Math.abs(x - pathAt(ahead)), -1);
    }
    const strands = Math.round(5400 * density);
    for (let index = 0; index < strands; index++) {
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
    const beadGeometry = new BufferGeometry();
    beadGeometry.setAttribute("position", new Float32BufferAttribute(dots.position, 3));
    beadGeometry.setAttribute("bead", new Float32BufferAttribute(dots.bead, 4));
    const beads = new Points(beadGeometry, beadMaterial);
    beads.renderOrder = 4;
    group.add(beads);
    pieces.push({ middle: start + stretch / 2, beads, points: dots.position.length / 3 });
  }

  return {
    group,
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
