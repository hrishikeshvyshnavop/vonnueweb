import { BoxGeometry, CylinderGeometry, RingGeometry, SphereGeometry, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import landMask from "./earth-land-mask.json";
import india from "./india-outline.json";
import keralaOutline from "./kerala-outline.json";
import wayanadOutline from "./wayanad-outline.json";

export const earthCenterX = 500;
export const earthRadius = 34;
export const stationPosition = new Vector3(530, 10.5, 48);
export const wayanad = { latitude: 11.6103, longitude: 76.0828 };

export function orbitalPoint(latitude, longitude, radius = earthRadius) {
  const lat = latitude * Math.PI / 180;
  const lon = (longitude - 65) * Math.PI / 180;
  const horizontal = Math.cos(lat) * radius;
  return new Vector3(earthCenterX + Math.sin(lon) * horizontal, Math.sin(lat) * radius, Math.cos(lon) * horizontal);
}

const indiaRings = Array.from(india.path.matchAll(/M[^Z]+Z/g), ([path]) =>
  Array.from(path.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g), ([, x, y]) => [66 + Number(x) / 4, 37 - Number(y) / 4]),
);
export const regionRings = { india: indiaRings, kerala: keralaOutline.rings, wayanad: wayanadOutline.rings };

export function createOrbitalRegionSampler(region, random) {
  const rings = regionRings[region];
  const vertices = rings.flat();
  const longitudes = vertices.map(([longitude]) => longitude);
  const latitudes = vertices.map(([, latitude]) => latitude);
  const west = Math.min(...longitudes);
  const south = Math.min(...latitudes);
  const width = Math.max(...longitudes) - west;
  const height = Math.max(...latitudes) - south;

  function contains(longitude, latitude) {
    let inside = false;
    for (const ring of rings) {
      let [previousX, previousY] = ring[ring.length - 1];
      for (const [x, y] of ring) {
        if ((y > latitude) !== (previousY > latitude)) {
          const crossing = x + (latitude - y) * (previousX - x) / (previousY - y);
          if (longitude < crossing) inside = !inside;
        }
        previousX = x;
        previousY = y;
      }
    }
    return inside;
  }

  return () => {
    let longitude;
    let latitude;
    do {
      longitude = west + width * random();
      latitude = south + height * random();
    } while (!contains(longitude, latitude));
    return orbitalPoint(latitude, longitude, earthRadius + 0.04);
  };
}

let coastBits;

/** The land map: its size, and whether a place on it is land (1) or sea (0). Rows run south to north. */
export function earthLand() {
  coastBits ??= atob(landMask.bits);
  const { width, height } = landMask;
  return {
    width,
    height,
    at: (column, row) => {
      const index = Math.min(height - 1, Math.max(0, row)) * width + (column + width) % width;
      return (coastBits.charCodeAt(index >> 3) >> (index & 7)) & 1;
    },
  };
}

export function orbitalSurface(position) {
  const { width, height, at: get } = earthLand();
  const latitude = Math.asin(Math.max(-1, Math.min(1, position.y / earthRadius)));
  const longitude = Math.atan2(position.x - earthCenterX, position.z) + 65 * Math.PI / 180;
  const x = Math.floor((longitude / (2 * Math.PI) + 0.5) * width + width) % width;
  const y = Math.min(height - 1, Math.floor((latitude / Math.PI + 0.5) * height));
  const surface = get(x, y);
  if (surface === 0 && (get(x + 2, y) || get(x - 2, y) || get(x, y + 2) || get(x, y - 2))) return "coast";
  return surface ? "land" : "ocean";
}

export function buildOrbitSurfaces() {
  const globe = new SphereGeometry(earthRadius, 96, 60).translate(earthCenterX, 0, 0);
  const satelliteBody = [];
  const satellitePanels = [];
  const spacecraft = [
    { position: stationPosition, scale: 1, roll: 0.22, station: true },
    { position: new Vector3(485, 6, 50), scale: 0.52, roll: -0.52, station: false },
  ];
  for (const { position: { x, y, z }, scale, roll, station } of spacecraft) {
    const shape = (parts, source, offsetX, offsetY, offsetZ) => {
      const mesh = source.toNonIndexed();
      source.dispose();
      mesh.translate(offsetX, offsetY, offsetZ).rotateZ(roll).scale(scale, scale, scale).translate(x, y, z);
      parts.push(mesh);
    };
    shape(satelliteBody, new BoxGeometry(1.25, 0.85, 1.1), 0, 0, 0);
    shape(satelliteBody, new CylinderGeometry(0.65, 0.29, 0.29, 16).rotateX(Math.PI / 2), 0, 0.08, 0.7);
    shape(satelliteBody, new BoxGeometry(4.9, 0.055, 0.065), 0, 0.02, 0);
    shape(satelliteBody, new BoxGeometry(0.045, 0.74, 0.045).rotateZ(0.31), 0.25, 0.59, 0.13);
    if (station) {
      shape(satelliteBody, new CylinderGeometry(0.25, 0.25, 1.45, 14).rotateZ(Math.PI / 2), 0.1, 0.14, 0.48);
      shape(satelliteBody, new CylinderGeometry(0.17, 0.17, 1.3, 12).rotateX(Math.PI / 2), -0.33, -0.09, -0.18);
      shape(satelliteBody, new BoxGeometry(4.9, 0.05, 0.055), 0, 0.02, -0.62);
    }
    for (const side of [-1, 1]) {
      for (let index = 0; index < 3; index++) {
        shape(satellitePanels, new BoxGeometry(0.58, 0.69, 0.045), side * (1.04 + index * 0.62), 0.02, 0);
        if (station) {
          shape(satellitePanels, new BoxGeometry(0.58, 0.55, 0.038), side * (1.04 + index * 0.62), 0.02, -0.62);
        }
      }
    }
  }
  const combine = (parts) => {
    const result = mergeGeometries(parts);
    parts.forEach((mesh) => mesh.dispose());
    return result;
  };
  const mars = new SphereGeometry(5, 32, 22).translate(450, -20, -32);
  const jupiter = new SphereGeometry(12, 48, 32).translate(449, 27, -49);
  const saturn = new SphereGeometry(8, 40, 26).translate(558, 15, -23);
  const saturnRing = new RingGeometry(10, 16, 96, 5).rotateX(0.78).rotateZ(-0.35).translate(558, 15, -23);
  return { globe, satelliteBody: combine(satelliteBody), satellitePanels: combine(satellitePanels), mars, jupiter, saturn, saturnRing };
}
