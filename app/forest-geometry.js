import {
  BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, IcosahedronGeometry,
  PlaneGeometry, SphereGeometry, Vector2, Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const point = (x, y, distance) => new Vector3(x, y, -distance);

// Where the seed comes to rest: flat ground just past the lip of the far riverbank, under
// the branch tip of the far-bank tree at x -2.11.
export const seedGround = { x: -0.3, distance: 19.35 };
export const seedSoilHeight = forestFloor(seedGround.x, seedGround.distance);
// The growth cutaway, on the ground plane as (x, z): the camera hangs over the river and
// looks back along sectionFacing at the seed; everything in front of a cut line along
// sectionAcross, just behind the seed, is cleared so the roots show against the dark.
export const sectionFacing = new Vector2(0, 1);
export const sectionAcross = new Vector2(1, 0);
export const sectionCenter = new Vector2(seedGround.x, -seedGround.distance).addScaledVector(sectionFacing, -0.3);

export function forestRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function trailCenter(distance) {
  return 0.62 * Math.sin(distance * 0.17) - 0.36 * Math.sin(distance * 0.41);
}

export function forestFloor(x, distance) {
  const verge = Math.min(1, Math.max(0, (Math.abs(x - trailCenter(distance)) - 0.7) / 2.2));
  const bank = Math.min(1, Math.max(0, (2.75 - Math.abs(distance - riverCenter(x))) / 0.83));
  return 0.06 * Math.sin(distance * 0.63)
    + verge * (0.19 + 0.16 * Math.sin(x * 1.45 + distance * 0.61) + 0.13 * Math.cos(x * 2.6 - distance))
    - bank * bank * (3 - 2 * bank) * 1.05;
}

function riverCenter(x) {
  return 16.35 + Math.sin(x * 0.46) * 0.44 + x * 0.065;
}

// For each tube, hand-shaped centres and radii define its silhouette. Bark ridges
// run along the tube, including around the bends and into the exposed roots.
function timber(centres, radii, segments = 22, sides = 10) {
  const curve = new CatmullRomCurve3(centres);
  const frames = curve.computeFrenetFrames(segments, false);
  const ring = [];
  const indices = [];
  const center = new Vector3();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, center);
    const sample = t * (radii.length - 1);
    const lower = Math.min(radii.length - 2, Math.floor(sample));
    const radius = radii[lower] + (radii[lower + 1] - radii[lower]) * (sample - lower);
    for (let j = 0; j < sides; j++) {
      const angle = j / sides * Math.PI * 2;
      const ridge = radius * (1 + 0.14 * Math.sin(angle * 5 + t * 3) + 0.07 * Math.cos(angle * 3 - t * 7));
      const a = Math.cos(angle) * ridge;
      const b = Math.sin(angle) * ridge;
      const normal = frames.normals[i];
      const binormal = frames.binormals[i];
      ring.push(
        center.x + normal.x * a + binormal.x * b,
        center.y + normal.y * a + binormal.y * b,
        center.z + normal.z * a + binormal.z * b,
      );
      if (i === segments) continue;
      const first = i * sides + j;
      const next = i * sides + (j + 1) % sides;
      indices.push(first, next, first + sides, next, next + sides, first + sides);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(ring, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const triangles = geometry.toNonIndexed();
  geometry.dispose();
  return triangles;
}

function mergeSurfaces(parts) {
  const geometry = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return geometry;
}

function birdSurfaces() {
  const birds = [];
  for (let flockIndex = 0; flockIndex < 4; flockIndex++) {
    const center = flockIndex * 1.2;
    const sphere = new SphereGeometry(1, 10, 7);
    const body = sphere.toNonIndexed();
    sphere.dispose();
    body.deleteAttribute("uv");
    body.scale(0.076, 0.066, 0.183);
    const feathers = new BufferGeometry();
    const vertices = [];
    for (const side of [-1, 1]) {
      const shoulder = [side * 0.043, 0, -0.072];
      const leading = [side * 0.28, 0.026, -0.096];
      const tip = [side * 0.48, 0.009, 0.043];
      const trailing = [side * 0.22, -0.022, 0.107];
      const root = [side * 0.045, -0.021, 0.093];
      for (const v of [shoulder, leading, trailing, leading, tip, trailing, shoulder, trailing, root]) {
        vertices.push(...v);
      }
    }
    vertices.push(0, 0, 0.095, -0.069, 0, 0.294, 0.069, 0, 0.294);
    feathers.setAttribute("position", new Float32BufferAttribute(vertices, 3));
    feathers.computeVertexNormals();

    const bird = mergeSurfaces([body, feathers]);
    bird.translate(center, 0, 0);
    const tags = new Float32Array(bird.getAttribute("position").count * 3);
    for (let index = 0; index < tags.length; index += 3) tags[index] = flockIndex;
    bird.setAttribute("color", new Float32BufferAttribute(tags, 3));
    birds.push(bird);
  }
  return mergeSurfaces(birds);
}

// A plump seed: a rounded crown at +x tapering to a pointed tip at -x, with a shallow
// seam running along its back where the husk splits.
function seedHusk() {
  const husk = new SphereGeometry(1, 36, 24);
  const vertices = husk.getAttribute("position");
  for (let index = 0; index < vertices.count; index++) {
    const x = vertices.getX(index);
    const y = vertices.getY(index);
    const z = vertices.getZ(index);
    const body = 0.5 + 0.5 * Math.pow((x + 1) / 2, 0.55);
    const seam = 1 - 0.1 * Math.exp(-(z * z) / 0.012) * Math.max(0, y);
    vertices.setXYZ(index, x * (x < 0 ? 1.18 : 1) * 0.115, y * body * seam * 0.074, z * body * seam * 0.066);
  }
  husk.computeVertexNormals();
  return husk;
}

function seedSurfaces() {
  return { seed: seedHusk() };
}

function groveSurface() {
  const random = forestRandom(91204);
  const crowns = [];
  for (let distance = 3; distance < 58; distance += 3.6) {
    for (let column = -21; column <= 21; column += 3.3) {
      if (Math.abs(column) < 6.2 && distance < 34) continue;
      const x = column + (random() - 0.5) * 2.7;
      const z = -distance + (random() - 0.5) * 2.6;
      const height = 4.4 + random() * 3.8 + Math.sin(distance * 0.12 + column * 0.23) * 1.7;
      for (let cluster = 0; cluster < 3; cluster++) {
        const crown = new IcosahedronGeometry(1, 1);
        crown.scale(1.0 + random() * 1.25, 0.55 + random() * 1.04, 0.95 + random() * 1.15);
        crown.translate(x + (random() - 0.5) * 2.2, height + random() * 1.55, z + (random() - 0.5) * 2.1);
        crowns.push(crown);
      }
    }
  }
  return mergeSurfaces(crowns);
}

export function buildForestSurfaces() {
  const random = forestRandom(26781);
  const range = (min, max) => min + random() * (max - min);
  const trunks = [];
  const rocks = [];
  const leafVertices = [];

  function addLeaves(center, width, height, depth, count, minSize = 0.12, maxSize = 0.39) {
    for (let index = 0; index < count; index++) {
      const angle = range(0, Math.PI * 2);
      const vertical = range(-1, 1);
      const radial = Math.sqrt(1 - vertical * vertical) * range(0.52, 1);
      const origin = new Vector3(
        center.x + Math.cos(angle) * radial * width,
        center.y + vertical * height,
        center.z + Math.sin(angle) * radial * depth,
      );
      const direction = new Vector3(Math.cos(angle), range(-0.53, 0.34), Math.sin(angle)).normalize();
      const length = range(minSize, maxSize);
      const wing = new Vector3(-direction.z, 0, direction.x).multiplyScalar(length * range(0.19, 0.36));
      const mid = origin.clone().addScaledVector(direction, length * 0.44);
      const tip = origin.clone().addScaledVector(direction, length);
      const left = mid.clone().add(wing);
      const right = mid.clone().sub(wing);
      const vein = mid.clone().add(new Vector3(0, length * 0.14, 0));
      for (const vertex of [origin, left, vein, origin, vein, right, vein, left, tip, vein, tip, right]) {
        leafVertices.push(vertex.x, vertex.y, vertex.z);
      }
    }
  }

  function root(x, d, offsetX, offsetDepth, radius) {
    const endX = x + offsetX;
    const endD = d + offsetDepth;
    const base = forestFloor(x, d);
    const midX = x + offsetX * 0.52;
    const midD = d + offsetDepth * 0.5;
    trunks.push(timber([
      point(x, base + radius * 0.9, d),
      point(midX, forestFloor(midX, midD) + radius * 0.44, midD),
      point(endX, forestFloor(endX, endD) + 0.018, endD),
    ], [radius, radius * 0.56, 0.017], 12, 8));
  }

  function limb(start, elbow, tip, radius, foliage = true) {
    trunks.push(timber([start, elbow, tip], [radius, radius * 0.51, radius * 0.075], 15, 8));
    if (foliage) {
      addLeaves(tip, 1.13, 0.44, 1.0, 94);
      addLeaves(elbow.clone().lerp(tip, 0.55), 0.84, 0.38, 0.76, 54);
    }
  }

  // The two trees framing the photos, including the right trunk that bends
  // inward over the trail and the left trunk behind the near wet leaves.
  trunks.push(timber([
    point(3.23, 0.17, 5), point(3.18, 1.36, 5.08), point(2.85, 3.15, 5.28),
    point(2.38, 4.75, 5.52), point(2.92, 6.8, 5.76), point(3.48, 9.2, 6.15),
  ], [1.07, 0.79, 0.62, 0.49, 0.26, 0.08], 38, 15));
  root(3.23, 5, -1.72, -0.96, 0.48);
  root(3.23, 5, -0.78, -2.77, 0.54);
  root(3.23, 5, 1.86, -1.52, 0.52);
  root(3.23, 5, -1.24, 1.12, 0.39);
  root(3.23, 5, 2.42, 0.46, 0.39);
  limb(point(2.83, 3.7, 5.33), point(1.35, 4.66, 5.66), point(-0.62, 5.26, 6.58), 0.44);
  limb(point(2.45, 4.95, 5.54), point(3.64, 5.66, 6.56), point(5.18, 6.43, 7.43), 0.38);
  limb(point(2.83, 6.14, 5.72), point(1.2, 6.73, 5.63), point(-2.45, 6.83, 6.35), 0.31);
  limb(point(0.96, 4.87, 5.93), point(0.25, 5.04, 8.27), point(-0.81, 5.44, 10.3), 0.19);

  trunks.push(timber([
    point(-3.0, 0.12, 5.51), point(-3.15, 1.45, 5.63), point(-2.90, 3.54, 5.89),
    point(-3.18, 5.05, 5.71), point(-3.58, 7.9, 6.59),
  ], [0.76, 0.59, 0.45, 0.33, 0.067], 32, 13));
  root(-3, 5.51, 1.44, -0.91, 0.36);
  root(-3, 5.51, 0.62, -2.16, 0.32);
  root(-3, 5.51, -1.96, -1.22, 0.42);
  limb(point(-2.93, 3.7, 5.84), point(-1.86, 4.57, 6.53), point(0.28, 5.17, 7.71), 0.36);
  limb(point(-3.3, 5.4, 5.9), point(-2.06, 5.75, 7.45), point(1.1, 5.92, 9.38), 0.28);

  // Mid-ground silhouettes and layered background gaps follow the trail bend.
  const stands = [
    [-2.15, 9.15, 0.40, 7.3, 0.48], [2.52, 9.74, 0.26, 7.2, -0.37],
    [-4.75, 8.8, 0.42, 8.4, 0.31], [4.78, 8.66, 0.42, 9, -0.71],
    [-1.73, 12.8, 0.29, 7.9, -0.38], [1.92, 12.13, 0.32, 8.6, 0.43],
    [-3.64, 13.26, 0.38, 8.2, 0.55], [3.36, 14.92, 0.42, 8.1, -0.42],
    [-2.11, 17.95, 0.33, 7.2, 0.18], [2.30, 17.40, 0.29, 8.7, -0.66],
    [-3.92, 19.55, 0.27, 9.2, -0.62], [4.04, 19.93, 0.33, 8.6, 0.35],
    [-1.44, 23.24, 0.19, 8.8, 0.36], [2.27, 25.10, 0.31, 9.1, -0.39],
    [-4.8, 25, 0.29, 8.1, 0.19], [4.42, 27.6, 0.34, 9.3, 0.42],
    [-1.6, 30, 0.18, 9.6, -0.37], [1.52, 32.7, 0.21, 7.8, 0.22],
  ];
  stands.forEach(([x, d, radius, height, lean], index) => {
    const side = Math.sign(x);
    const base = forestFloor(x, d);
    trunks.push(timber([
      point(x, base, d), point(x - lean * 0.24, base + 1.3, d + 0.12),
      point(x + lean * 0.7, height * 0.59, d + 0.37), point(x + lean, height, d + 0.95),
    ], [radius * 1.4, radius, radius * 0.56, radius * 0.12], 19, 9));
    root(x, d, -side * 0.76, -0.97, radius * 0.64);
    limb(point(x, height * 0.53, d + 0.18),
      point(x - side * 0.91, height * 0.66, d + 0.46),
      point(x - side * 1.93, height * 0.72, d + 1.37), radius * 0.43);
    limb(point(x + lean * 0.4, height * 0.66, d + 0.3),
      point(x + side * 1.1, height * 0.74, d + 0.59),
      point(x + side * 1.88, height * 0.81, d - 0.22), radius * 0.36);
    addLeaves(point(x + lean, height * 0.88, d + 0.77), 2.1, 0.75, 1.4, 120);
    if (index < 10) addLeaves(point(x, base + 0.51, d - 0.36), 0.78, 0.51, 0.72, 130, 0.16, 0.49);
  });

  // Broad wet leaves frame the nearer view, while rocks and shrubs trace the verge.
  addLeaves(point(-2.45, 1.51, 2.42), 0.81, 0.87, 1.02, 170, 0.28, 0.69);
  addLeaves(point(-1.88, 0.58, 3.39), 0.78, 0.53, 1.01, 200, 0.14, 0.46);
  addLeaves(point(2.40, 0.37, 4.1), 1.08, 0.56, 1.22, 175, 0.17, 0.46);
  const understory = [
    [-3.9, 1.98, 6.9, 1.25], [-4.62, 2.71, 9.45, 1.66],
    [-5.25, 1.38, 11.85, 1.15], [-3.78, 1.91, 14.48, 0.78],
    [4.08, 1.76, 7.78, 1.02], [4.58, 2.48, 10.32, 1.51],
    [5.22, 1.78, 13.18, 1.42], [3.67, 1.26, 15.56, 0.98],
  ];
  understory.forEach(([x, y, d, spread]) => {
    limb(point(x * 1.14, 0.51, d + 0.56), point(x * 1.08, y * 0.74, d + 0.33),
      point(x, y, d), 0.072, false);
    addLeaves(point(x, y, d), spread, spread * 0.61, spread * 0.95, 215, 0.15, 0.46);
  });
  const stones = [
    [-2.02, 2.72, 0.92, 0.43, 0.74], [2.37, 4.15, 1.02, 0.35, 0.77],
    [-1.67, 6.56, 0.59, 0.21, 0.68], [1.79, 9.68, 0.60, 0.31, 0.53],
    [1.54, 12.22, 0.77, 0.34, 0.81], [-2.55, 14.98, 0.57, 0.30, 0.73],
    [2.1, 17.5, 0.82, 0.26, 0.94], [-1.92, 19.6, 0.65, 0.21, 0.55],
  ];
  stones.forEach(([x, d, sx, sy, sz]) => {
    const stone = new IcosahedronGeometry(1, 2);
    const vertices = stone.getAttribute("position");
    for (let index = 0; index < vertices.count; index++) {
      const x0 = vertices.getX(index);
      const y0 = vertices.getY(index);
      const z0 = vertices.getZ(index);
      const lobe = 1 + 0.12 * Math.sin(x0 * 8 + z0 * 5) * Math.cos(y0 * 9);
      vertices.setXYZ(index, x0 * lobe, y0 * lobe, z0 * lobe);
    }
    stone.computeVertexNormals();
    stone.scale(sx, sy, sz).rotateY(range(-1, 1)).translate(x, forestFloor(x, d) + sy * 0.4, -d);
    rocks.push(stone);
  });

  for (let index = 0; index < 42; index++) {
    const d = range(4, 31);
    const side = index % 2 === 0 ? 1 : -1;
    const x = trailCenter(d) + side * range(1.26, 4.1);
    addLeaves(point(x, forestFloor(x, d) + range(0.24, 0.59), d), range(0.35, 0.76), 0.34, 0.64, 52);
  }

  const vegetation = new BufferGeometry();
  vegetation.setAttribute("position", new Float32BufferAttribute(leafVertices, 3));
  vegetation.computeVertexNormals();

  const terrain = new PlaneGeometry(24, 46, 104, 170).rotateX(-Math.PI / 2).translate(0, 0, -22);
  const ground = terrain.getAttribute("position");
  for (let index = 0; index < ground.count; index++) {
    const x = ground.getX(index);
    const d = -ground.getZ(index);
    ground.setY(index, forestFloor(x, d));
  }
  terrain.computeVertexNormals();
  const soil = terrain.toNonIndexed();
  const soilPositions = soil.getAttribute("position");
  const soilWeights = [];
  for (let index = 0; index < soilPositions.count; index++) {
    const d = -soilPositions.getZ(index);
    const offset = soilPositions.getX(index) - trailCenter(d);
    soilWeights.push(0.45 + 2.6 * Math.exp(-offset * offset * 0.38) + 1.1 * Math.exp(-d * 0.13));
  }
  soil.setAttribute("trailWeight", new Float32BufferAttribute(soilWeights, 1));
  terrain.dispose();

  // The river runs below the near bank.
  const water = new PlaneGeometry(24, 3.82, 64, 18).rotateX(-Math.PI / 2);
  const waterVertices = water.getAttribute("position");
  for (let index = 0; index < waterVertices.count; index++) {
    const x = waterVertices.getX(index);
    const d = riverCenter(x) - waterVertices.getZ(index);
    waterVertices.setXYZ(index, x, -0.53, -d);
  }
  const stream = water.toNonIndexed();
  water.dispose();

  return { timber: mergeSurfaces(trunks), vegetation, terrain: soil, stone: mergeSurfaces(rocks), water: stream, bird: birdSurfaces(), ...seedSurfaces(), grove: groveSurface() };
}
