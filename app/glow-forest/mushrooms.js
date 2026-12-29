import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, Vector3 } from "three";
import { gathering } from "./gathering";
import { aheadAt, screens } from "./journey";
import { moments } from "./story";
import { fromRiver, heightAt, pathAt, seeded } from "./valley";

// "Look closer": small mushrooms that glow pale green, after Mycena chlorophos, which grows on dead
// bamboo in Kerala's evergreen forests. They stand along a few fallen stems beside the path, larger
// than in life so that they can be seen. Like everything here they are only particles.

const vertexShader = `
  uniform float uTime;
  uniform float uHeight;
  attribute vec4 grain; // size, seed, light, and 1 for the mushrooms or 0 for the stems they grow on
  varying vec3 vLight;
  ${gathering}
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    float away = max(0.3, -view.z);
    float size = grain.x * uHeight * projectionMatrix[1][1] * 0.5 / away;
    float shown = clamp(size, 1.3, uHeight * 0.05);
    float breath = 0.82 + 0.18 * sin(uTime * 0.8 + grain.y * 6.28);
    vec3 color = mix(vec3(0.20, 0.42, 0.46), vec3(0.22, 0.95, 0.36) * breath, grain.w);
    vLight = color * grain.z * min(1.0, 0.3 + size / shown) * exp(-max(0.0, away - 7.0) * 0.12) * gathered(away, 0.0, grain.y);
    gl_PointSize = shown;
    gl_Position = projectionMatrix * view;
  }
`;
const fragmentShader = `
  varying vec3 vLight;
  void main() {
    gl_FragColor = vec4(vLight * (1.0 - smoothstep(0.05, 0.5, length(gl_PointCoord - 0.5))), 1.0);
    #include <colorspace_fragment>
  }
`;

export function createMushrooms({ uTime, uHeight, uOpen, density = 1 }) {
  const random = seeded(51907);
  const between = (min, max) => min + random() * (max - min);
  const [position, grain] = [[], []];
  const add = (x, y, z, size, seed, light, glows) => {
    position.push(x, y, z);
    grain.push(size, seed, light, glows);
  };

  const mushroom = (x, y, z, wide) => {
    const seed = random();
    const tall = wide * between(0.9, 1.5);
    const [leanX, leanZ] = [between(-0.3, 0.3) * tall, between(-0.3, 0.3) * tall];
    for (let index = 0; index < 9; index++) {
      const t = index / 8;
      add(x + leanX * t * t, y + tall * t, z + leanZ * t * t, 0.006, seed, 0.3 + 0.3 * t, 1);
    }
    // The cap, a shallow dome, brightest at its rim where the gills show.
    const count = Math.round(80 * density);
    for (let index = 0; index < count; index++) {
      const out = Math.sqrt(random());
      const round = random() * Math.PI * 2;
      add(x + leanX + Math.cos(round) * out * wide / 2, y + tall + (1 - out * out) * wide * 0.32, z + leanZ + Math.sin(round) * out * wide / 2, 0.007, seed, 0.22 + 0.5 * out ** 3, 1);
    }
    // Its light on the air around it.
    add(x + leanX, y + tall, z + leanZ, wide * 5, seed, 0.07, 1);
  };

  const { from, to } = moments.find(({ id }) => id === "closer");
  const [start, end] = [aheadAt(from / screens) + 2.5, aheadAt(to / screens) + 5];
  const along = new Vector3();
  let index = 0;
  for (let ahead = start; ahead < end; ahead += between(2.2, 3.2), index++) {
    // To both sides, clear of the words in the middle.
    const side = index % 2 ? -1 : 1;
    const x = pathAt(ahead) + side * between(1.5, 2.8);
    if (fromRiver(x, ahead) < 1.2) continue;
    const turn = between(0, Math.PI);
    along.set(Math.cos(turn), 0, Math.sin(turn));
    const long = between(1.4, 2.2);
    const spot = (t) => {
      const [sx, sz] = [x + along.x * (t - 0.5) * long, -ahead + along.z * (t - 0.5) * long];
      return [sx, heightAt(sx, -sz) + 0.05, sz];
    };
    for (let dot = 0; dot < 420 * density; dot++) {
      const t = random();
      const [sx, sy, sz] = spot(t);
      const round = random() * Math.PI;
      // A bamboo's joints stand out along it.
      const joint = Math.abs((t * 5) % 1 - 0.5) > 0.46 ? 2.2 : 1;
      add(sx - along.z * Math.cos(round) * 0.045, sy + Math.sin(round) * 0.045, sz + along.x * Math.cos(round) * 0.045, 0.007, random(), 0.22 * joint, 0);
    }
    const many = Math.round(between(6, 11));
    for (let one = 0; one < many; one++) {
      const [sx, sy, sz] = spot(between(0.08, 0.92));
      mushroom(sx + between(-0.03, 0.03), sy + 0.03, sz + between(-0.03, 0.03), between(0.035, 0.095));
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("grain", new Float32BufferAttribute(grain, 4));
  const points = new Points(geometry, new ShaderMaterial({
    vertexShader, fragmentShader, uniforms: { uTime, uHeight, uOpen }, blending: AdditiveBlending, transparent: true, depthWrite: false,
  }));
  points.renderOrder = 5;
  return {
    points,
    update(ahead) { points.visible = ahead > start - 26 && ahead < end + 2; },
  };
}
