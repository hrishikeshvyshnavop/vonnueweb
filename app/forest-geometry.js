import {
  BufferGeometry, Float32BufferAttribute, IcosahedronGeometry,
  PlaneGeometry, SphereGeometry, Vector2, Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// The client forest. Every tree is a client; the three giants on the far riverbank are
// enterprise accounts, each told as a case study, and the saplings by the water are startups.
// The middle giant stands where the camera climbs and where the cutaway opens.
export const clientGround = { x: -0.3, distance: 19.35 };
export const clientSoilHeight = forestFloor(clientGround.x, clientGround.distance);
// The middle giant is the hero tree (see hero-tree.js), modelled to face the river, so it is not turned.
export const heroGiant = 1;
export const clientGiants = [
  { x: -5.2, distance: 19.8, scale: 1.18, turn: 0.9 },
  { x: clientGround.x, distance: clientGround.distance, scale: 1.32, turn: 0 },
  { x: 5.0, distance: 20.1, scale: 1.15, turn: 2.2 },
].map((giant) => ({ ...giant, base: new Vector3(giant.x, forestFloor(giant.x, giant.distance), -giant.distance) }));
// The great dim trees the trail runs between, as [x, distance, scale, turn]: near rows walling the walk
// up to the river, kept out of the way of the shots of the giants, and tall ones on the far bank.
export const walkTrees = [
  [3.35, 4.9, 1.3, -0.574], [-3.2, 5.6, 1.2, -0.043], [-2.75, 8.9, 1.0, -0.423], [2.95, 9.4, 1.05, 0.086], [-6.2, 3.4, 1.5, -0.625], [6.4, 2.6, 1.55, -0.203],
  [-6.0, 7.6, 1.6, -0.624], [6.3, 7.4, 1.65, 0.695], [-9.6, 5.6, 1.9, -0.609], [9.8, 5.2, 1.9, -0.625], [-9.4, 10.0, 1.75, -0.572], [9.6, 9.8, 1.7, 0.156],
  [-2.9, 24.4, 1.7, -0.369], [2.7, 25.2, 1.6, -0.108], [-7.8, 24.2, 2.0, 0.087], [8.0, 24.6, 2.0, -0.406], [-11.4, 20.6, 1.9, -0.581], [11.6, 21.2, 1.9, -0.394],
  // Young ones on the bank among the giants: the startups.
  [-2.35, 20.9, 0.42, 0.458], [2.35, 20.7, 0.4, 0.021], [-3.1, 18.9, 0.3, 0.481], [2.9, 19.0, 0.33, -0.54],
  [-14.2, 12.0, 2.0, -0.624], [14.4, 11.6, 2.0, 0.734], [-15.5, 21.5, 2.2, -0.183], [16, 22, 2.2, -0.457], [-9, 31.5, 2.3, -0.449], [9.4, 32, 2.3, -0.603], [-17, 30, 2.5, 0.528], [17.4, 30.5, 2.5, -0.595],
  [-5.2, 29, 2.1, 0.159], [5.4, 29.6, 2.2, -0.162], [0.2, 31.5, 2.2, 0.525], [-12.5, 27, 2.3, -0.358], [12.8, 27.5, 2.3, 0.454],
];
// The root cutaway, on the ground plane as (x, z): the camera hangs over the river and looks
// back along sectionFacing at the giants; everything in front of a cut line along
// sectionAcross, just behind them, is cleared so the root network shows against the dark.
export const sectionFacing = new Vector2(0, 1);
export const sectionAcross = new Vector2(1, 0);
export const sectionCenter = new Vector2(clientGround.x, -clientGround.distance).addScaledVector(sectionFacing, -0.75);

export function forestRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// The woods all round it, in the same form: to either side of the walk and closed behind it, so that
// between any two trees there are always more. Seen from the lake they fill the whole far shore.
const deepRandom = forestRandom(60919);
export const deepTrees = [
  // Each row: its distance, how far from the middle it starts and ends, the space between its trees,
  // and their size. The last is of very tall ones, which close the gaps between the crowns in front.
  [4, 21, 58, 7.5, 1.75], [11, 22, 66, 7.5, 1.75], [25.5, 22, 76, 7, 1.75], [34, 22, 82, 7, 1.75], [43, 0, 88, 6.4, 1.75], [53, 0, 98, 6, 1.75],
  [66, -6.5, 98, 13, 5.8],
].flatMap(([distance, from, to, space, size]) => {
  const row = [];
  for (const side of [-1, 1]) {
    for (let x = from + space / 2; x < to; x += space) {
      row.push([
        side * (x + (deepRandom() - 0.5) * space * 0.5), distance + (deepRandom() - 0.5) * 3.5,
        size + deepRandom() * 0.75, (deepRandom() - 0.5) * 1.6,
      ]);
    }
  }
  return row;
});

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

export function buildForestSurfaces() {
  const random = forestRandom(26781);
  const range = (min, max) => min + random() * (max - min);
  const rocks = [];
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

  const terrain = new PlaneGeometry(36, 46, 150, 170).rotateX(-Math.PI / 2).translate(0, 0, -22);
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
    // Thickest along the walk, where the camera is close, thinning only into the dark at the sides.
    soilWeights.push(0.35 + 2.4 * Math.exp(-offset * offset * 0.05) * (0.35 + Math.exp(-d * 0.07)));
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

  return { terrain: soil, stone: mergeSurfaces(rocks), water: stream, bird: birdSurfaces() };
}
