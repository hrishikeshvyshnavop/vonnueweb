import {
  BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedBufferAttribute,
  InstancedMesh, Matrix4, Mesh, Points, Quaternion, RepeatWrapping, ShaderMaterial, Vector3,
} from "three";
import { forestRandom } from "./forest-geometry";
import { buildDimTrees, createBarkMaterial } from "./hero-tree";
import { createLeafMaterial } from "./foliage";

// The far shore: great dim trees, the same carved wood as the one at the heart of the forest but
// without its light, along a bank of dark green shrubs, with dim blue woods rising behind them.
// The camera walks between these trees straight into the forest that stands behind them.

// Where the great trees stand, as [x, z, height]. A way in is left at the middle.
const greatTrees = [
  [14.5, -53.5, 21], [-7.5, -55, 17.5], [-22, -53.5, 20], [30.5, -55, 18.5], [-38, -56, 19], [46, -54, 21],
  [5.2, -57.6, 13], [-55, -55, 21], [62, -57, 19], [-14.5, -58, 13], [22.5, -58.2, 13.8], [-30, -58, 13.8], [38.5, -58.3, 13.8],
];

// Dabs of paint: a tile of short strokes that hang downward, light over dark.
function dabTexture(seed, width, length, count) {
  const random = forestRandom(seed);
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  context.fillStyle = "#000";
  context.fillRect(0, 0, size, size);
  for (let dab = 0; dab < count; dab++) {
    const x = random() * size;
    const y = random() * size;
    const shade = Math.round(255 * Math.min(1, (dab / count) * 0.72 + random() * 0.34));
    context.fillStyle = `rgb(${shade},${shade},${shade})`;
    const tilt = (random() - 0.5) * 0.9;
    const w = width * (0.6 + random() * 0.8);
    const l = length * (0.6 + random() * 0.8);
    // Repeated over the edges, so the tile joins up.
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        if (x + dx < -20 || x + dx > size + 20 || y + dy < -20 || y + dy > size + 20) continue;
        context.beginPath();
        context.ellipse(x + dx, y + dy, w, l, tilt, 0, Math.PI * 2);
        context.fill();
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

// Foliage: one rounded clump, used many times over for crowns, distant woods and shrubs.
const clumpVertex = `
  uniform float uTime;
  attribute vec4 paint;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec3 vLocal;
  varying vec4 vPaint;
  void main() {
    vec3 n = normalize(position);
    // Lumpy rather than round, each in its own way.
    float lump = 0.09 * sin(n.x * 5.0 + paint.w * 40.0) + 0.09 * sin(n.y * 6.0 + paint.w * 71.0) + 0.08 * sin(n.z * 7.0 + paint.w * 23.0);
    vLocal = n;
    vec4 world = modelMatrix * instanceMatrix * vec4(n * (1.0 + lump), 1.0);
    world.x += sin(uTime * 0.7 + world.x * 0.15 + world.y * 0.1) * 0.012 * max(0.0, world.y);
    vWorld = world.xyz;
    vNormal = normalize(mat3(instanceMatrix) * (n / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz))));
    vPaint = paint;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
const clumpFragment = `
  uniform sampler2D uDabs;
  uniform float uDark; // the woods behind the shore sinking into the dark
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec3 vLocal;
  varying vec4 vPaint; // light, green, blossom, seed
  void main() {
    vec3 n = normalize(vNormal);
    // Strokes run down from the top of each clump, as hanging leaves do.
    vec2 uv = vec2(atan(vLocal.x, vLocal.z) * 0.4775, vLocal.y * 0.62 + vPaint.w * 7.0);
    float dab = texture2D(uDabs, uv * (vPaint.y > 0.5 ? 0.8 : 1.0)).r;
    float edge = dot(n, normalize(cameraPosition - vWorld));
    // Ragged, leafy outlines.
    if (edge < 0.34 && dab < 0.46 - edge * 1.1) discard;
    float top = clamp(dot(n, normalize(vec3(-0.22, 0.86, 0.46))) * 0.62 + 0.34, 0.0, 1.0);
    float light = top * top * vPaint.x;
    float stroke = 0.16 + 1.15 * dab * dab;
    vec3 blue = mix(vec3(0.0015, 0.004, 0.016), vec3(0.014, 0.058, 0.30), smoothstep(0.02, 0.42, light));
    blue = mix(blue, vec3(0.085, 0.215, 0.62), smoothstep(0.36, 0.95, light));
    vec3 green = mix(vec3(0.0015, 0.005, 0.005), vec3(0.022, 0.066, 0.032), smoothstep(0.02, 0.45, light));
    green = mix(green, vec3(0.10, 0.19, 0.085), smoothstep(0.4, 1.0, light));
    vec3 color = mix(blue, green, vPaint.y) * stroke;
    // The hem of a crown turns pale, where the blossom begins.
    float hem = vPaint.z * smoothstep(0.1, -0.9, vLocal.y) * smoothstep(0.5, 0.75, dab);
    color = mix(color, vec3(0.13, 0.21, 0.66), hem * 0.7);
    color *= 1.0 - uDark * smoothstep(-60.5, -64.0, vWorld.z);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

// Points: blossom and stars, shown from the start.
const pointVertex = `
  uniform float uTime;
  uniform float uHeight;
  uniform float uPixelRatio;
  attribute vec3 tint;
  attribute vec3 grain; // size, star, seed
  varying vec3 vTint;
  varying float vStar;
  void main() {
    float seed = grain.z;
    vec3 p = position;
    p.x += sin(uTime * 0.7 + p.x * 0.15 + p.y * 0.1) * 0.012 * p.y;
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    vStar = grain.y;
    float twinkle = vStar > 0.5 ? 0.75 + 0.25 * sin(uTime * (0.8 + seed * 2.0) + seed * 90.0) : 1.0;
    vTint = tint * twinkle;
    float size = grain.x * uHeight * projectionMatrix[1][1] * 0.5 / max(0.5, -view.z);
    gl_PointSize = clamp(size, 0.9 * uPixelRatio, (vStar > 0.5 ? 40.0 : 7.0) * uPixelRatio);
  }
`;
const pointFragment = `
  varying vec3 vTint;
  varying float vStar;
  void main() {
    vec2 local = gl_PointCoord - 0.5;
    float radius = length(local);
    float cover;
    vec3 color = vTint;
    if (vStar > 0.5) {
      // Eight tapering rays round a hot heart.
      vec2 thin = abs(local);
      vec2 slant = abs(vec2(local.x + local.y, local.x - local.y)) * 0.7071;
      float edge = 1.0 - smoothstep(0.0, 0.5, radius);
      cover = max(exp(-thin.x * 30.0), exp(-thin.y * 30.0)) * edge + max(exp(-slant.x * 38.0), exp(-slant.y * 38.0)) * (1.0 - smoothstep(0.0, 0.27, radius));
      float heart = 1.0 - smoothstep(0.05, 0.13, radius);
      cover = clamp(cover + heart, 0.0, 1.0);
      color = mix(color, vec3(1.0, 0.8, 0.52), heart * 0.8);
    } else {
      cover = 1.0 - smoothstep(0.3, 0.5, radius);
    }
    if (cover < 0.04) discard;
    gl_FragColor = vec4(color, cover);
    #include <colorspace_fragment>
  }
`;

/**
 * Builds the painted shore. `shared` holds the scene's uniforms: time, pixelRatio, height and dark
 * (how far the woods behind the shore have sunk into the night).
 */
export function createPaintedShore({ mobile, shared, ground, shoreLine }) {
  const random = forestRandom(31847);
  const between = (min, max) => min + random() * (max - min);
  const group = new Group();
  const leafDabs = dabTexture(11, 3.4, 8.5, 5200);
  const clumps = [];
  const dust = { position: [], tint: [], grain: [] };
  const tint = new Color();
  const addPoint = (x, y, z, color, size, star = 0) => {
    dust.position.push(x, y, z);
    dust.tint.push(color.r, color.g, color.b);
    dust.grain.push(size, star, random());
  };
  const clump = (x, y, z, rx, ry, light, green = 0, blossom = 0) => clumps.push({ x, y, z, rx, ry, light, green, blossom });

  const at0 = new Vector3();

  // The great trees: a few kinds, each drawn many times over at its own size and turn.
  const great = buildDimTrees(mobile ? 0.4 : 1);
  const bark = createBarkMaterial({ uTime: shared.time, uFogColor: { value: new Color("#0a1430") } }, great.texture);
  bark.uniforms.uShore.value = 1;
  bark.uniforms.uLit.value = 1;
  bark.uniforms.uGlow.value = 0;
  const foliage = createLeafMaterial(bark.uniforms, bark.uniforms.uShow, 0);
  const stand = new Matrix4();
  const upright = new Vector3(0, 1, 0);
  const moonlight = new Color(0.42, 0.6, 1.05);
  great.trees.forEach(({ wood, crown, grains }, kind) => {
    const places = greatTrees.filter((_, index) => index % great.trees.length === kind);
    const mesh = new InstancedMesh(wood("shore"), bark, places.length);
    const crowns = new InstancedMesh(crown, foliage, places.length);
    places.forEach(([x, z, height], index) => {
      const size = height / 5.6;
      stand.compose(new Vector3(x, ground(x, z) - 0.1, z), new Quaternion().setFromAxisAngle(upright, between(-0.45, 0.45)), new Vector3(size, size, size));
      mesh.setMatrixAt(index, stand);
      crowns.setMatrixAt(index, stand);
      // A cool haze of its own grains lies over the wood.
      for (const grain of grains) {
        at0.copy(grain.axis).add(grain.offset).applyMatrix4(stand);
        tint.copy(grain.color).multiply(moonlight);
        addPoint(at0.x, at0.y, at0.z, tint, grain.size * size * 1.15);
      }
    });
    for (const part of [mesh, crowns]) {
      part.frustumCulled = false;
      part.renderOrder = 2;
      group.add(part);
    }
  });

  // The woods behind, rising like hills of rounded crowns into the dark, with a dip in the middle
  // where the sky and its stars show.
  const skyline = (x) => 27 + 16 * Math.min(1, Math.abs(x - 6) / 46) ** 1.3 + 2.5 * Math.sin(x * 0.13 + 1);
  for (const [z, step, share, light] of [[-119, 9.2, 0.86, 0.28], [-132, 10.5, 1.08, 0.27]]) {
    const span = -z * 0.98;
    for (let x = -span; x < span; x += step * between(0.7, 1.15)) {
      const top = skyline(x) * share + between(-1.5, 1.5);
      const wide = step * between(0.72, 1);
      const shade = light * between(0.45, 1.1);
      // Each tree: a crown of a few clumps, over a darker mass that closes the wood below it.
      for (let index = 0; index < 7; index++) {
        const round = index * 2.39996;
        const lift = index / 6;
        clump(x + Math.cos(round) * wide * 0.55 * (1 - lift * 0.6), top - wide * (0.95 - lift * 0.62), z + Math.sin(round) * wide * 0.4 + 1.2, wide * between(0.46, 0.6), wide * between(0.4, 0.52), shade * (0.75 + 0.45 * lift));
      }
      clump(x, top * 0.42, z - 1.5, wide * 1.15, Math.max(2, top * 0.55), 0.13);
    }
  }
  // Stars deep among the trees.
  for (let star = 0; star < 90; star++) {
    tint.set("#ff7426");
    addPoint(between(-60, 60), between(2.5, 17), between(-60, -51), tint, between(0.35, 1), 1);
  }

  // Shrubs along the bank: low and dark by the trunks, piled higher at the sides.
  for (let x = -95; x < 95; x += between(0.9, 1.7)) {
    const aside = Math.min(1, Math.abs(x) / 34);
    // The way in is left open at the middle.
    if (Math.abs(x) < 2.2) continue;
    const gap = Math.abs(x) < 3.4 ? 0.45 : 1;
    const layers = 1 + Math.round(aside * 2);
    for (let layer = 0; layer < layers; layer++) {
      const z = shoreLine(x) - 4.2 - layer * 1.7 - random() * 1.4;
      // Low at the foot of the great trees, so their roots show.
      const bare = greatTrees.some(([tx, tz, height]) => tz > -58 && Math.abs(tx - x) < height * 0.24) ? 0.4 : 1;
      if (bare < 1 && layer) continue;
      const size = between(0.8, 1.6) * (0.75 + aside * 0.6) * gap * bare;
      clump(x + between(-0.5, 0.5), ground(x, z) + size * 0.45 + layer * 1.1 * aside, z, size * 1.15, size, between(0.45, 0.95), 1);
    }
  }

  // The clumps, near ones round and far ones coarser.
  const matrix = new Matrix4();
  const still = new Quaternion();
  const clumpMaterial = new ShaderMaterial({
    vertexShader: clumpVertex, fragmentShader: clumpFragment,
    uniforms: { uTime: shared.time, uDark: shared.dark, uDabs: { value: leafDabs } },
  });
  const woods = [];
  for (const [detail, members] of [[2, clumps.filter(({ z }) => z > -62)], [1, clumps.filter(({ z }) => z <= -62)]]) {
    const shape = new IcosahedronGeometry(1, detail);
    const mesh = new InstancedMesh(shape, clumpMaterial, members.length);
    const paint = new Float32Array(members.length * 4);
    members.forEach(({ x, y, z, rx, ry, light, green, blossom }, index) => {
      mesh.setMatrixAt(index, matrix.compose(at0.set(x, y, z), still, new Vector3(rx, ry, rx * 0.9)));
      paint.set([light, green, blossom, random()], index * 4);
    });
    shape.setAttribute("paint", new InstancedBufferAttribute(paint, 4));
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    if (members[0].z <= -62) woods.push(mesh);
    group.add(mesh);
  }
  // Reeds and grasses at the water's edge.
  const blades = [];
  const bladeColors = [];
  const reedCount = mobile ? 3500 : 9000;
  for (let blade = 0; blade < reedCount; blade++) {
    const x = between(-70, 70);
    const thicket = 0.5 + 0.5 * Math.sin(x * 0.23 + 2) + (Math.abs(x) > 20 ? 0.35 : 0);
    const z = shoreLine(x) + between(-2.6, 0.5 + thicket * 0.9);
    const tall = between(0.3, 0.75) + thicket * random() * 0.75;
    const lean = between(-0.18, 0.18);
    const y = Math.max(-0.12, ground(x, z));
    blades.push(x - 0.025, y, z, x + 0.025, y, z, x + lean, y + tall, z);
    tint.set(random() < 0.06 ? "#c46a2a" : random() < 0.4 ? "#6f8a4a" : "#3a5a34").multiplyScalar(between(0.3, 0.9));
    for (let corner = 0; corner < 3; corner++) bladeColors.push(tint.r * (corner === 2 ? 1.3 : 0.4), tint.g * (corner === 2 ? 1.3 : 0.4), tint.b * (corner === 2 ? 1.3 : 0.4));
  }
  const reeds = new BufferGeometry();
  reeds.setAttribute("position", new Float32BufferAttribute(blades, 3));
  reeds.setAttribute("color", new Float32BufferAttribute(bladeColors, 3));
  const reedMesh = new Mesh(reeds, new ShaderMaterial({
    side: DoubleSide,
    uniforms: { uTime: shared.time },
    vertexShader: `
      uniform float uTime;
      attribute vec3 color;
      varying vec3 vColor;
      void main() {
        vColor = color;
        vec3 p = position;
        p.x += sin(uTime * 1.1 + p.x) * 0.05 * max(0.0, p.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vColor;
      void main() { gl_FragColor = vec4(vColor, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  reedMesh.renderOrder = 4;
  group.add(reedMesh);

  const dustMaterial = new ShaderMaterial({
    vertexShader: pointVertex, fragmentShader: pointFragment, transparent: true, depthWrite: false,
    uniforms: { uTime: shared.time, uHeight: shared.height, uPixelRatio: shared.pixelRatio },
  });
  const cloud = new BufferGeometry();
  cloud.setAttribute("position", new Float32BufferAttribute(dust.position, 3));
  cloud.setAttribute("tint", new Float32BufferAttribute(dust.tint, 3));
  cloud.setAttribute("grain", new Float32BufferAttribute(dust.grain, 3));
  const dustPoints = new Points(cloud, dustMaterial);
  dustPoints.frustumCulled = false;
  dustPoints.renderOrder = 10;
  group.add(dustPoints);

  return {
    group,
    update() {
      // Once black, the woods behind make way for the forest itself.
      woods.forEach((mesh) => { mesh.visible = shared.dark.value < 1; });
    },
    dispose() {
      leafDabs.dispose();
      great.texture.dispose();
    },
  };
}
