import { AdditiveBlending, Group, Mesh, PlaneGeometry, ShaderMaterial } from "three";
import { giantAt, toView } from "./journey";
import { heightAt } from "./valley";

// The night air behind the giant: a low, drifting mist between it and the trees further back, so that each
// row of them stands a little paler than the one before, as in a real forest.

const vertexShader = `
  varying vec2 vPlace;
  void main() {
    vPlace = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const fragmentShader = `
  uniform float uTime;
  uniform float uThick;
  uniform float uSeed;
  varying vec2 vPlace;
  float hash(vec2 at) { return fract(sin(dot(at, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 at) {
    vec2 cell = floor(at);
    vec2 t = fract(at);
    t = t * t * (3.0 - 2.0 * t);
    return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), t.x), mix(hash(cell + vec2(0.0, 1.0)), hash(cell + 1.0), t.x), t.y);
  }
  void main() {
    vec2 at = vPlace * vec2(0.055, 0.12) + vec2(uTime * 0.012 + uSeed, uSeed);
    float drift = noise(at) * 0.55 + noise(at * 2.3 + 7.0) * 0.3 + noise(at * 5.1 + 3.0) * 0.15;
    float high = max(0.0, vPlace.y);
    // Thick along the ground, and a faint paleness high up behind the crown.
    float thick = exp(-high * 0.16) * (0.35 + 1.1 * drift) + 0.22 * exp(-high * 0.035) * (0.6 + 0.6 * drift);
    thick *= 1.0 - smoothstep(30.0, 68.0, abs(vPlace.x));
    // It has no edges: not below, for when the view sinks through the ground, nor above, against the night sky.
    thick *= smoothstep(-1.0, 5.0, vPlace.y) * (1.0 - smoothstep(6.0, 42.0, vPlace.y));
    // So little light would show in steps: a grain of chance hides them.
    float grain = (hash(gl_FragCoord.xy) - 0.5) / 180.0;
    gl_FragColor = vec4(max(vec3(0.0), vec3(0.005, 0.037, 0.050) * thick * uThick), 1.0);
    #include <colorspace_fragment>
    gl_FragColor.rgb += grain * step(0.01, uThick * thick);
  }
`;

export function createMist({ uTime }) {
  const group = new Group();
  const uThick = { value: 0 };
  const foot = heightAt(giantAt.x, giantAt.ahead);
  for (const [index, behind] of [9, 20, 34].entries()) {
    const sheet = new Mesh(new PlaneGeometry(140, 46), new ShaderMaterial({
      uniforms: { uTime, uThick, uSeed: { value: index * 11.3 } }, vertexShader, fragmentShader, blending: AdditiveBlending, transparent: true, depthWrite: false,
    }));
    sheet.geometry.translate(0, 21, 0);
    sheet.position.set(giantAt.x - Math.cos(toView) * behind, foot - 1.5, -giantAt.ahead - Math.sin(toView) * behind);
    sheet.rotation.y = Math.PI / 2 - toView;
    sheet.renderOrder = 2;
    group.add(sheet);
  }
  group.visible = false;
  return {
    group,
    /** How thick it lies, 0 to 1. */
    update(thick) {
      uThick.value = thick;
      group.visible = thick > 0;
    },
  };
}
