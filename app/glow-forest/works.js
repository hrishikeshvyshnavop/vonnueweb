import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Group, Points, ShaderMaterial, Vector3 } from "three";
import { stations } from "./stations";
import { leafSpray } from "./trees";
import { seeded, waterLevel } from "./valley";

// The forest at work: seven places by the river where it does something, each beside one of the services (see `services` in
// story.ts, and stations.js for where they are). Each grows in grains of light as the view comes near. They are drawn round their own
// place: x to the right, y up from the ground, z toward the visitor, in metres, before `size` is applied.

const vertexShader = `
  uniform float uTime;
  uniform float uHeight;
  uniform float uGrown; // 0 to 1, how far the scene has grown
  attribute vec4 grain; // light, seed, size, and when in the growing it comes
  attribute vec2 stir; // how far it falls, over and over (0: it stays), and where along a flow it lies (below 0: nowhere)
  varying vec3 vLight;
  void main() {
    float seed = grain.y;
    float here = smoothstep(grain.w, grain.w + 0.05, uGrown * 1.06);
    vec3 at = position;
    float falling = 0.0;
    if (stir.x > 0.0) {
      falling = fract(seed * 7.0 + uTime * 0.42);
      at.y -= falling * stir.x;
    }
    vec3 chance = fract(sin(vec3(seed * 127.1, seed * 311.7, seed * 74.7)) * 43758.5453) - 0.5;
    at += (1.0 - here) * chance * 0.9;
    // It lives: everything breathes a little.
    at.x += 0.025 * sin(uTime * 0.7 + position.y * 0.8 + position.z);
    vec4 view = modelViewMatrix * vec4(at, 1.0);
    float away = max(0.5, -view.z);
    float tip = exp(-max(0.0, uGrown * 1.06 - grain.w) * 16.0) * (1.0 - smoothstep(0.94, 1.0, uGrown));
    float light = grain.x * (0.86 + 0.14 * sin(uTime * 1.1 + seed * 60.0));
    // The faint is lifted more than the bright, so leaves show as well as limbs.
    light *= 2.3 / (1.0 + 0.9 * light);
    // Light runs along what flows.
    if (stir.y >= 0.0) {
      float wave = 0.5 + 0.5 * sin(stir.y * 2.6 - uTime * 2.6);
      light *= 0.45 + 1.5 * wave * wave * wave;
    }
    if (stir.x > 0.0) light *= sin(3.14159 * falling);
    // The brightest, larger ones come and go, as fireflies do.
    if (grain.z > 0.05) light *= 0.15 + 0.85 * pow(0.5 + 0.5 * sin(uTime * (0.7 + seed) + seed * 90.0), 3.0);
    vec3 color = mix(vec3(0.05, 0.34, 0.44), vec3(0.24, 0.84, 0.95), clamp(light, 0.0, 1.0));
    color = mix(color, vec3(0.80, 0.98, 1.0), clamp(0.55 * tip + 0.4 * max(0.0, light - 0.9), 0.0, 0.9));
    float size = grain.z * uHeight * projectionMatrix[1][1] * 0.5 / away;
    float shown = clamp(size, 1.4, uHeight * 0.016);
    vLight = color * (light + 0.5 * tip * grain.x) * min(1.0, 0.35 + size / shown) * here;
    gl_PointSize = shown;
    gl_Position = here > 0.0 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
  }
`;
const fragmentShader = `
  varying vec3 vLight;
  void main() {
    gl_FragColor = vec4(vLight * (1.0 - smoothstep(0.08, 0.5, length(gl_PointCoord - 0.5))), 1.0);
    #include <colorspace_fragment>
  }
`;

/** What each scene is made with: `add` takes one grain, the others draw with it. */
function tools(random, { size: scale, at, land, top, foot }) {
  const cloud = { position: [], grain: [], stir: [] };
  const between = (from, to) => from + random() * (to - from);
  // Things stand on the foot of their place, unless they are laid on the `land`, or on the `water` where there is any.
  let laid = null;
  const lay = (on) => { laid = on === "land" ? land : on === "water" ? top : null; };
  const add = (x, y, z, light, size, born, fall = 0, flow = -1, seed = random()) => {
    const [px, pz] = at(x * scale, z * scale);
    cloud.position.push(px, (laid ? laid(px, pz) : foot) + y * scale, pz);
    // What stands smaller is seen from closer by, so its grains are finer.
    cloud.grain.push(light, seed, size * Math.min(1, scale * 1.15), born);
    cloud.stir.push(fall, flow);
  };
  /** A round limb along `way` (0 to 1 to a place), `wide` thick, drawn in fine ridges, brightest at its left side. */
  const limb = (way, wide, [from, to], light, ridges, dense = 60) => {
    const [here, next, along, over] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    // Seen from the front, or, where it lies on the ground, from above.
    const facing = laid ? new Vector3(0, 1, 0) : new Vector3(0, 0, 1);
    let long = 0;
    for (let t = 0; t < 1; t += 0.05) long += way(t, here).distanceTo(way(Math.min(1, t + 0.05), next));
    const steps = Math.ceil(long * dense);
    for (let ridge = 0; ridge < ridges; ridge++) {
      const turn = ridge / ridges * Math.PI * 2 + random();
      const own = between(0.5, 1);
      for (let step = 0; step < steps; step++) {
        const t = (step + random()) / steps;
        way(t, here);
        along.subVectors(way(Math.min(1, t + 0.01), next), way(Math.max(0, t - 0.01), over)).normalize();
        over.crossVectors(along, facing).normalize();
        const side = Math.cos(turn + Math.sin(t * 9 + ridge) * 0.25);
        const near = Math.sin(turn);
        // What faces away is not drawn.
        if (near < -0.35) continue;
        const out = wide(t);
        const edge = side * side;
        here.addScaledVector(over, side * out).addScaledVector(facing, near * out);
        add(here.x, here.y, here.z,
          light * own * (0.25 + 0.75 * edge) * (side < 0 ? 1.15 : 0.7), 0.014, from + (to - from) * t + random() * 0.02);
      }
    }
  };
  /** A spray of leaves, as the trees of the forest carry them. */
  const spray = (at, turn, long, light, born) => {
    leafSpray(({ x, y, z, a }) => { if (a > 0) add(at.x + x, at.y + y, at.z + z, Math.min(1.1, a * light), 0.022, born + random() * 0.08); }, random, {
      root: new Vector3(), out: new Vector3(Math.cos(turn), 0, Math.sin(turn)), side: new Vector3(-Math.sin(turn), 0, Math.cos(turn)), long, light: 1, height: 0,
    });
  };
  /** Whether there is water at a place. */
  const wet = (x, z) => land(...at(x * scale, z * scale)) < waterLevel;
  return { cloud, between, add, lay, wet, limb, spray, random };
}

const scenes = [
  // A root feels its way down the bank to the water.
  ({ add, lay, wet, limb, between, random }) => {
    lay("land");
    const main = (t, to) => to.set(0.55 * Math.sin(t * 6.5 + 0.6) * (1 - 0.6 * t) + 0.12 * Math.sin(t * 17), 0.10 * (1 - t) + 0.03, -3.4 + 4.3 * t);
    limb(main, (t) => 0.17 * (1 - 0.85 * t) + 0.012, [0.02, 0.76], 1, 16, 90);
    const from = new Vector3();
    // Others try elsewhere, and find only earth.
    for (let one = 0; one < 20; one++) {
      const t0 = 0.04 + 0.86 * one / 20;
      const side = one % 2 ? 1 : -1;
      const [long, bend, on] = [between(0.8, 2.2) * (1 - 0.45 * t0), random() * 6, between(0.2, 0.75)];
      main(t0, from);
      const { x, z } = from;
      const born = 0.02 + 0.74 * t0;
      const way = (t, to) => to.set(x + side * long * t, 0.035, z + long * on * t + 0.13 * Math.sin(t * 8 + bend) * t);
      limb(way, (t) => 0.05 * (1 - 0.88 * t) + 0.005, [born, Math.min(0.92, born + 0.2)], 0.6, 7, 70);
      for (let hair = 0; hair < 14; hair++) {
        const t = random();
        const at = way(t, new Vector3());
        const [turn, reach] = [between(-1.2, 1.2) + (side < 0 ? Math.PI : 0), between(0.1, 0.4)];
        for (let step = 0; step < 14; step++) add(at.x + Math.cos(turn) * reach * step / 14, 0.02, at.z + Math.sin(turn) * reach * step / 14, 0.45 * (1 - step / 16), 0.007, Math.min(0.95, born + 0.2 * t + 0.05));
      }
    }
    // It has found it: rings go out over the water.
    lay("water");
    const end = main(1, new Vector3());
    for (let ring = 1; ring <= 8; ring++) {
      const count = 160 + ring * 110;
      for (let dot = 0; dot < count; dot++) {
        const turn = dot / count * Math.PI * 2;
        const [x, z] = [end.x + Math.cos(turn) * ring * 0.27, end.z + 0.1 + Math.sin(turn) * ring * 0.27];
        if (wet(x, z)) add(x, 0.03, z, 1.1 * (1 - ring / 10), 0.012, 0.74 + ring * 0.025, 0, ring * 0.9);
      }
    }
  },
  // Branches grow from one trunk.
  ({ limb, spray, between }) => {
    const trunk = (t, to) => to.set(0.12 * Math.sin(t * 4), -0.15 + 6.8 * t, 0);
    for (let leaf = 0; leaf < 6; leaf++) spray(trunk(0.9 + 0.02 * leaf, new Vector3()), leaf * 2.4, 0.55, 0.95, 0.6);
    limb(trunk, (t) => 0.34 * (1 - t) ** 0.8 + 0.006 + 0.4 * Math.exp(-t * 16), [0.02, 0.5], 1, 30, 95);
    for (let bough = 0; bough < 13; bough++) {
      const t0 = 0.32 + 0.64 * bough / 13;
      const turn = bough * 2.4 + 0.4;
      const long = 2.9 * (1.08 - t0) + 0.75;
      const start = trunk(t0, new Vector3());
      const born = 0.12 + 0.5 * t0;
      const way = (t, to) => to.set(start.x + Math.cos(turn) * long * t, start.y + long * (0.55 * t - 0.36 * t * t), Math.sin(turn) * long * t);
      limb(way, (t) => 0.11 * (1 - 0.85 * t) + 0.008, [born, born + 0.2], 0.9, 9, 80);
      for (let leaf = 0; leaf < 5; leaf++) {
        const t = 0.32 + 0.68 * leaf / 4;
        spray(way(t, new Vector3()), turn + between(-0.7, 0.7), between(0.7, 1.15), 0.95, Math.min(0.9, born + 0.12 + 0.24 * t));
      }
    }
  },
  // Raindrops gather into rills, the rills into one stream, and that joins the river.
  ({ add, lay, between, random }) => {
    lay("land");
    for (let drop = 0; drop < 700; drop++) {
      const [x, z, high] = [between(-4.5, 4.5), between(-5, 1.5), between(3, 5)];
      const seed = random();
      // A streak: dots that share their fall.
      for (let dot = 0; dot < 10; dot++) add(x, high + dot * 0.035, z, 1 - dot / 11, 0.019, seed * 0.12, high, -1, seed);
      // Where one lands.
      if (seed > 0.4) for (let dot = 0; dot < 18; dot++) add(x + Math.cos(dot * 0.35) * 0.1, 0.03, z + Math.sin(dot * 0.35) * 0.1, 0.5, 0.008, 0.05 + random() * 0.3, 0, seed * 9);
    }
    const middle = (t) => 0.95 * Math.sin(t * 5.2 + 0.4) * (1 - 0.45 * t);
    lay("water");
    for (let rill = 0; rill < 19; rill++) {
      const [side, met] = [(rill - 9) / 9 * 3.6, 0.45 + 0.5 * Math.abs(rill - 9) / 9 * between(0.75, 1)];
      const start = between(0, 0.3);
      for (let thread = 0; thread < 5; thread++) {
        const off = between(-0.04, 0.04);
        for (let t = start; t < 1; t += 0.0016) {
          const into = Math.min(1, (t - start) / (met - start));
          const soft = into * into * (3 - 2 * into);
          // In the river it spreads and is carried off.
          const spread = 0.10 + 0.9 * Math.max(0, t - 0.68);
          const x = (side + 0.3 * Math.sin(t * 13 + rill * 2)) * (1 - soft) + (middle(t) + spread * Math.sin(rill * 2.4 + thread * 1.7 + t * 3)) * soft + off;
          add(x, 0.03, -4.1 + 5.6 * t, (0.4 + 0.35 * soft) * Math.min(1, (t - start) * 9, (1 - t) * 5), 0.010, 0.1 + 0.8 * t + random() * 0.02, 0, t * 9 + rill * 0.7);
        }
      }
    }
  },
  // Many seedlings, and one reaches the light.
  ({ add, lay, limb, spray, between, random }) => {
    const tallest = 9;
    lay("land");
    for (let one = 0; one < 26; one++) {
      const chosen = one === tallest;
      const [x, z] = chosen ? [0, 0] : [between(-3.6, 3.6), between(-3.4, 2.6)];
      if (!chosen && Math.hypot(x, z) < 0.6) continue;
      const high = chosen ? 5.4 : between(0.5, 1.6);
      const lean = chosen ? 0 : between(-0.3, 0.3);
      const stem = (t, to) => to.set(x + lean * t * t + (chosen ? 0.14 * Math.sin(t * 5) : 0), high * t, z);
      const [from, to] = chosen ? [0.12, 0.85] : [between(0.02, 0.15), between(0.3, 0.42)];
      limb(stem, (t) => (chosen ? 0.08 : 0.025) * (1 - 0.8 * t) + 0.006, [from, to], chosen ? 1.05 : 0.5, chosen ? 11 : 5, 90);
      const pairs = chosen ? 9 : 3;
      for (let pair = 0; pair < pairs; pair++) {
        const t = chosen ? 0.26 + 0.74 * pair / (pairs - 1) : 0.4 + 0.3 * pair;
        for (const side of [0, Math.PI]) {
          spray(stem(t, new Vector3()), side + pair * 1.3, chosen ? between(0.7, 1.1) * (1.2 - 0.45 * t) : between(0.24, 0.4), chosen ? 1.05 : 0.55, Math.min(0.92, from + (to - from) * t + 0.03));
        }
      }
    }
    // The light it grows to.
    for (let mote = 0; mote < 5200; mote++) {
      const t = random() ** 0.8;
      const wide = 0.4 + 1.2 * t;
      const off = (random() + random() - 1) * wide;
      add(off + 1.1 * (1 - t), 7.6 * (1 - t), (random() + random() - 1) * wide, 0.42 * (1 - 0.7 * t) * (1 - Math.abs(off) / wide), 0.014, random() * 0.25, 0.7);
    }
  },
  // A trail worn clear by many feet.
  ({ add, lay, between, random }) => {
    lay("land");
    const [near, far] = [3.4, -14];
    const middle = (z) => 0.85 * Math.sin(z * 0.42 + 0.9) - 0.2;
    const wide = 0.5;
    const fade = (z) => Math.min(1, (z - far) / 7);
    // Low growth on either side, none on the trail itself.
    for (let blade = 0; blade < 5200; blade++) {
      const z = near + (far - near) * random() ** 1.3;
      const away = wide + 1.9 * random() ** 1.6;
      const x = middle(z) + (random() < 0.5 ? -1 : 1) * away;
      const [lean, high, own, start] = [between(-0.02, 0.02), between(0.06, 0.2), between(0.3, 0.9) * fade(z) * (1 - (away - wide) / 2.1), random() * 0.2];
      for (let step = 0; step < 7; step++) add(x + lean * step, 0.02 + high * step / 6, z, own * (0.4 + 0.1 * step), 0.009, start);
    }
    for (let z = near; z > far; z -= 0.005) {
      const born = 0.04 + 0.5 * (near - z) / (near - far);
      for (const side of [-1, 1]) add(middle(z) + side * (wide + between(-0.04, 0.07)), 0.02 + between(0, 0.05), z, between(0.4, 0.95) * fade(z), 0.011, born);
    }
    // Step after step, some the way of all the others.
    for (let walker = 0; walker < 5; walker++) {
      const [off, start] = [between(-0.2, 0.2), random()];
      let left = 1;
      for (let z = near - 0.2 - start; z > far + 0.5; z -= 0.66) {
        left = -left;
        const [x, turn] = [middle(z) + off + left * 0.11, (middle(z - 0.1) - middle(z + 0.1)) / 0.2];
        const born = 0.1 + 0.12 * walker + 0.38 * (near - z) / (near - far);
        for (let dot = 0; dot < 90; dot++) {
          // A sole and a heel.
          const heel = dot > 62;
          const [round, out] = [random() * Math.PI * 2, Math.sqrt(random())];
          const [across, along] = [Math.cos(round) * out * (heel ? 0.04 : 0.055), Math.sin(round) * out * (heel ? 0.045 : 0.10) + (heel ? 0.18 : 0)];
          add(x + across + turn * along, 0.03, z + along, 0.75 * fade(z), 0.008, born, 0, (near - z) * 0.55);
        }
      }
    }
  },
  // A seed opens and becomes a tree.
  ({ add, lay, limb, spray, between, random }) => {
    const seat = 0.42;
    // Its two halves, apart.
    for (let dot = 0; dot < 9000; dot++) {
      const [turn, up] = [random() * Math.PI * 2, between(-1, 1)];
      const side = Math.cos(turn) < 0 ? -1 : 1;
      const out = Math.sqrt(1 - up * up);
      const x = Math.cos(turn) * out * 0.42 * (up > 0 ? 1 - 0.45 * up : 1);
      const lean = side * 0.32;
      const [px, py] = [x + side * 0.14, up * 0.58];
      const edge = 1 - Math.abs(Math.sin(turn)) * out;
      if (Math.sin(turn) < -0.2) continue;
      add(px * Math.cos(lean) + py * Math.sin(lean), seat + py * Math.cos(lean) - px * Math.sin(lean), Math.sin(turn) * out * 0.42, 0.25 + 0.75 * edge * edge, 0.010, 0.02 + random() * 0.12);
    }
    lay("land");
    for (let root = 0; root < 11; root++) {
      const [turn, long, bend] = [root / 11 * Math.PI * 2, between(0.9, 2.2), random() * 6];
      const way = (t, to) => to.set(Math.cos(turn) * long * t + 0.09 * Math.sin(t * 8 + bend), 0.08 * (1 - t) + 0.05, Math.sin(turn) * long * t);
      limb(way, (t) => 0.06 * (1 - 0.88 * t) + 0.006, [0.12, 0.42], 0.75, 7, 110);
    }
    lay(null);
    const stem = (t, to) => to.set(0.16 * Math.sin(t * 3.4), seat + 4.1 * t, 0);
    limb(stem, (t) => 0.14 * (1 - t) + 0.006, [0.2, 0.6], 1, 16, 150);
    for (let branch = 0; branch < 17; branch++) {
      const t0 = 0.38 + 0.62 * branch / 17;
      const turn = branch * 2.4;
      const long = 2.1 * Math.sin(Math.PI * (0.22 + 0.68 * (t0 - 0.38) / 0.62)) + 0.25;
      const start = stem(t0, new Vector3());
      const born = 0.24 + 0.42 * t0;
      const way = (t, to) => to.set(start.x + Math.cos(turn) * long * t, start.y + long * (0.62 * t - 0.2 * t * t), Math.sin(turn) * long * t);
      limb(way, (t) => 0.045 * (1 - 0.85 * t) + 0.005, [born, born + 0.14], 0.7, 6, 110);
      for (let leaf = 0; leaf < 4; leaf++) spray(way(0.35 + 0.21 * leaf, new Vector3()), turn + between(-0.8, 0.8), between(0.6, 0.95), 1, Math.min(0.92, born + 0.12 + 0.05 * leaf));
    }
  },
  // A grown tree, watched over day and night: light goes round it without end, past a point for each hour of the day.
  ({ add, lay, limb, spray, between, random }) => {
    lay("land");
    for (let root = 0; root < 9; root++) {
      const [turn, long, bend] = [root / 9 * Math.PI * 2 + 0.3, between(0.7, 1.5), random() * 6];
      limb((t, to) => to.set(Math.cos(turn) * long * t + 0.08 * Math.sin(t * 7 + bend), 0.12 * (1 - t) + 0.03, Math.sin(turn) * long * t), (t) => 0.09 * (1 - 0.9 * t) + 0.006, [0.02, 0.14], 0.7, 7, 90);
    }
    lay(null);
    const trunk = (t, to) => to.set(0.1 * Math.sin(t * 4), -0.1 + 3.2 * t, 0);
    limb(trunk, (t) => 0.2 * (1 - t) ** 0.7 + 0.02 + 0.22 * Math.exp(-t * 12), [0.02, 0.24], 1, 22, 110);
    // A round, full crown.
    for (let bough = 0; bough < 18; bough++) {
      const t0 = 0.42 + 0.56 * bough / 17;
      const turn = bough * 2.4;
      const high = (t0 - 0.42) / 0.56;
      const long = 1.55 * Math.sqrt(1 - (high * 0.85) ** 2);
      const start = trunk(t0, new Vector3());
      const born = 0.12 + 0.24 * t0;
      const way = (t, to) => to.set(start.x + Math.cos(turn) * long * t, start.y + (0.5 + 0.55 * high) * t - 0.25 * t * t, Math.sin(turn) * long * t);
      limb(way, (t) => 0.06 * (1 - 0.85 * t) + 0.006, [born, born + 0.12], 0.8, 7, 90);
      for (let leaf = 0; leaf < 7; leaf++) spray(way(0.3 + 0.11 * leaf, new Vector3()), turn + between(-0.9, 0.9), between(0.55, 0.85), 1.1, Math.min(0.6, born + 0.1 + 0.035 * leaf));
    }
    // The rounds. Each closes on itself, so that the light on it never stops.
    const middle = 2.05;
    const round = (turn, { wide, tilt, roll }, off = 0) => {
      const [x, z] = [Math.cos(turn) * (wide + off), Math.sin(turn) * (wide + off)];
      const y = -z * Math.sin(tilt);
      return [x * Math.cos(roll) - y * Math.sin(roll), middle + x * Math.sin(roll) + y * Math.cos(roll), z * Math.cos(tilt)];
    };
    const rounds = [{ wide: 2.35, tilt: 0.34, roll: -0.16, waves: 2, light: 1 }, { wide: 2.15, tilt: 0.95, roll: 0.62, waves: 3, light: 0.6 }, { wide: 2.15, tilt: 0.95, roll: -0.85, waves: 3, light: 0.6 }];
    rounds.forEach((own, index) => {
      const threads = index ? 4 : 9;
      const count = 1500;
      for (let thread = 0; thread < threads; thread++) {
        const off = (thread - (threads - 1) / 2) * 0.022;
        for (let dot = 0; dot < count; dot++) {
          const share = dot / count;
          add(...round(share * Math.PI * 2, own, off), own.light * between(0.7, 1), 0.012, 0.5 + 0.1 * index + 0.28 * share, 0, share * own.waves * Math.PI * 2 / 2.6);
        }
      }
    });
    for (let hour = 0; hour < 24; hour++) {
      const [x, y, z] = round(hour / 24 * Math.PI * 2, rounds[0]);
      const born = 0.52 + 0.28 * hour / 24;
      add(x, y, z, 2, 0.05, born);
      for (let dot = 0; dot < 70; dot++) {
        const [turn, out] = [random() * Math.PI * 2, 0.045 + 0.05 * (hour % 6 ? 0 : 1)];
        add(x + Math.cos(turn) * out, y + Math.sin(turn) * out, z, 0.9, 0.008, born);
      }
    }
    // Small lights come on all round.
    lay("land");
    for (let fly = 0; fly < 160; fly++) {
      const z = 1 - 16 * random();
      add(between(-1, 1) * (3 + 0.4 * -z), 0.3 + 6 * random() ** 1.7, z, 1.5, between(0.07, 0.14), 0.1 + random() * 0.75);
    }
  },
];

export function* createWorks({ uTime, uHeight }) {
  const group = new Group();
  const clouds = [];
  for (const [index, draw] of scenes.entries()) {
    yield;
    const set = tools(seeded(7001 + index * 97), stations[index]);
    draw(set);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(set.cloud.position, 3));
    geometry.setAttribute("grain", new Float32BufferAttribute(set.cloud.grain, 4));
    geometry.setAttribute("stir", new Float32BufferAttribute(set.cloud.stir, 2));
    const uGrown = { value: 0 };
    const points = new Points(geometry, new ShaderMaterial({
      uniforms: { uTime, uHeight, uGrown }, vertexShader, fragmentShader, blending: AdditiveBlending, transparent: true, depthWrite: false,
    }));
    points.renderOrder = 9;
    points.frustumCulled = false;
    points.visible = false;
    group.add(points);
    clouds.push({ points, uGrown, ahead: stations[index].ahead });
  }
  return {
    group,
    /** How far along the visitor is, and how far each of them has grown. */
    update(ahead, grown) {
      clouds.forEach((cloud, index) => {
        cloud.uGrown.value = grown[index];
        cloud.points.visible = grown[index] > 0 && ahead - cloud.ahead < 14;
      });
    },
  };
}
