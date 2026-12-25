import { BackSide, Color, BufferGeometry, Float32BufferAttribute, Group, Mesh, ShaderMaterial, SphereGeometry, Vector3, Quaternion } from "three";
import { forestRandom } from "./forest-geometry";

// The night over Wayanad, shared by the lake and the forest so they are one place: a navy sky
// with low cloud, the Milky Way and stars turning slowly, and a line of distant hills. Both
// scenes drive the sky from the same clock, so the stars stand in the same places in each.

export const horizon = new Color("#12276e");
export const skyTop = new Color("#0a1a5c");


export const skyVertex = `
  varying vec3 vDirection;
  void main() {
    vDirection = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const skyFragment = `
  uniform float uTime;
  uniform vec3 uSky;
  uniform vec3 uHorizon;
  uniform float uGalaxy;
  varying vec3 vDirection;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

  // A star with a small heart and fine tapering rays, one here and there in a loose grid.
  float burst(vec2 at, float scale, float density, float reach) {
    vec2 cell = floor(at * scale);
    float pick = hash(cell);
    if (pick > density) return 0.0;
    vec2 local = fract(at * scale) - 0.5 - (vec2(hash(cell + 3.1), hash(cell + 7.7)) - 0.5) * 0.4;
    float size = reach * (0.45 + 0.55 * hash(cell + 11.3));
    float radius = length(local);
    vec2 thin = abs(local);
    vec2 slant = abs(vec2(local.x + local.y, local.x - local.y)) * 0.7071;
    float edge = 1.0 - smoothstep(0.0, size, radius);
    float rays = max(exp(-thin.x * 95.0 / (size * 4.0)), exp(-thin.y * 95.0 / (size * 4.0)));
    float slim = max(exp(-slant.x * 120.0 / (size * 4.0)), exp(-slant.y * 120.0 / (size * 4.0))) * (1.0 - smoothstep(0.0, size * 0.55, radius));
    float light = (rays * edge * edge + slim * 0.8 + 1.4 * (1.0 - smoothstep(size * 0.1, size * 0.24, radius)));
    return light * (0.8 + 0.2 * sin(uTime * (0.6 + pick * 9.0) + pick * 90.0));
  }

  void main() {
    vec3 direction = normalize(vDirection);
    float height = max(direction.y, 0.0);
    vec3 color = mix(uHorizon, uSky, smoothstep(0.0, 0.42, height));
    color = mix(color, uSky * 0.2, smoothstep(0.02, -0.06, direction.y));
    // A smooth, quiet blue with a few small stars, turning slowly overhead. A breath of grain
    // keeps the gradient from banding.
    vec2 at = vec2(atan(direction.x, -direction.z) + uTime * 0.0012, asin(clamp(direction.y, -1.0, 1.0)));
    color *= 0.97 + 0.06 * hash(floor(at * 620.0));
    vec2 cell = floor(at * 42.0);
    vec2 spot = 0.25 + 0.5 * vec2(hash(cell + 2.3), hash(cell + 8.9));
    float dust = step(hash(cell + 5.0), 0.09) * (1.0 - smoothstep(0.02, 0.055, length(fract(at * 42.0) - spot)));
    color += vec3(0.62, 0.72, 0.95) * dust * (0.25 + 0.5 * hash(cell)) * uGalaxy;
    float stars = burst(at, 13.0, 0.045, 0.2);
    color += vec3(0.75, 0.84, 1.0) * min(stars, 1.0) * 0.6 * uGalaxy;
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

/** Distant hills behind the forest: a soft, rolling skyline. */
function hills(seed) {
  const random = forestRandom(seed);
  const vertices = [];
  let previous = 18;
  for (let x = -420; x < 420; x += 6) {
    const next = 14 + 10 * Math.sin(x * 0.011 + 0.8) + 6 * Math.sin(x * 0.031) + random() * 1.5;
    vertices.push(x, -1, 0, x + 6, -1, 0, x + 6, next, 0, x, -1, 0, x + 6, next, 0, x, previous, 0);
    previous = next;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  return geometry;
}

const silhouetteVertex = `
  uniform float uTime;
  uniform float uTop;
  attribute float tone;
  varying vec2 vPlace;
  varying float vTone;
  float sway(float t) {
    return 0.55 + 0.3 * sin(t * 0.37) + 0.15 * sin(t * 0.91 + 1.7);
  }
  void main() {
    vec4 p = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
    #endif
    vPlace = p.xy;
    vTone = tone;
    // Treetops sway in the wind, a gust rolling across the shore.
    float top = smoothstep(uTop * 0.4, uTop, p.y);
    p.x += top * sway(uTime - p.x * 0.02) * (0.12 + 0.06 * sin(uTime * 1.3 + p.x * 0.4));
    gl_Position = projectionMatrix * modelViewMatrix * p;
  }
`;

const silhouetteFragment = `
  uniform vec3 uColor;
  uniform vec3 uHorizon;
  uniform float uTop;
  uniform float uHaze;
  uniform float uMist;
  uniform float uSolid;
  varying vec2 vPlace;
  varying float vTone;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  void main() {
    // Leaf clusters: patches of canopy catching moonlight on their upper sides, with darker
    // hollows between them, strongest toward the treetops.
    float clumps = noise(vPlace * vec2(0.8, 1.1)) * 0.7 + noise(vPlace * 2.4) * 0.3;
    float upper = smoothstep(uTop * 0.25, uTop, vPlace.y);
    vec3 color = uColor * (0.94 + 0.12 * clumps);
    color += vec3(0.006, 0.01, 0.022) * upper;
    // Leaves turned up to the sky hold a little moonlight on their faces.
    color += vec3(0.03, 0.05, 0.095) * vTone * (0.4 + 0.6 * upper);
    color = mix(color, uHorizon, uHaze);
    // Mist pools low along the water.
    color = mix(color, uHorizon, (1.0 - smoothstep(0.0, uMist, vPlace.y)) * 0.6);
    #ifdef CRUMBLE
      // The trees come apart grain by grain, never half transparent.
      if (hash(floor(vPlace * 20.0)) >= uSolid) discard;
      gl_FragColor = vec4(color, 1.0);
    #else
      gl_FragColor = vec4(color, uSolid);
    #endif
    #include <colorspace_fragment>
  }
`;

/** The sky's clock, in seconds, the same in every scene on the page. */
export const skyClock = () => performance.now() / 1000;

/** Where the lake camera is looking, so the forest can turn its sky to match at the handover. */
export const lakeGaze = new Vector3(0, 0, -1);
// How far the night has sunk to black (0 over the open lake, 1 inside the forest). Both skies
// follow this one curve, eased with no change of pace at either end, so the switch from the lake's
// sky to the forest's is never visible.
// How far over the lake the forest is first drawn, behind the trees on the shore.
export const forestFrom = 0.5;
export const skyDarkness = (lake) => {
  // Moonlit over the open water, black by the time the crowns on the shore close overhead.
  const t = Math.min(1, Math.max(0, (lake - 0.12) / (forestFrom - 0.12)));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
const black = new Color(0, 0, 0);
/** Sets a night sky's colours for a given darkness: the moon, stars and blue sink into black. */
export function darkenSky(uniforms, darkness) {
  uniforms.uGalaxy.value = 1 - darkness;
  uniforms.uHorizon.value.copy(horizon).lerp(black, darkness);
  uniforms.uSky.value.copy(skyTop).lerp(black, darkness);
}
// The lake camera's full orientation each frame, so the forest can line its sky up exactly.
export const lakeView = new Quaternion();
// Where the lake camera stands, and where it ends its crossing: just past the trees on the shore,
// which is where the trail through the forest begins.
export const lakeEye = new Vector3();
export const lakeEnd = { y: 1.65, z: -60 };
// Both scenes use this field of view at the handover, so the stars land in the same places.
export const handoverFov = (aspect) => (aspect < 1 ? Math.min(75, 57 + (1 - aspect) * 27) : 57);

/**
 * The night sky and hills as one group for a scene whose camera moves: keep it centred on the
 * camera and it reads as infinitely far. `distance` must sit inside the camera's far plane.
 */
export function createNightBackdrop({ distance = 220, eyeHeight = 2.0 } = {}) {
  const time = { value: 0 };
  const galaxy = { value: 1 };
  const skyHorizon = horizon.clone();
  const skyColor = skyTop.clone();
  const group = new Group();
  const sky = new Mesh(new SphereGeometry(distance, 32, 16), new ShaderMaterial({
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
    side: BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms: { uTime: time, uSky: { value: skyColor }, uHorizon: { value: skyHorizon }, uGalaxy: galaxy },
  }));
  sky.renderOrder = -20;
  sky.frustumCulled = false;
  group.add(sky);
  // The same ridge as behind the lake, at the same distance and height from the eye.
  const ridge = new Mesh(hills(91), new ShaderMaterial({
    vertexShader: silhouetteVertex,
    fragmentShader: silhouetteFragment,
    depthWrite: false,
    depthTest: false,
    transparent: true,
    uniforms: {
      uColor: { value: new Color("#0f1d45") },
      uHorizon: { value: horizon },
      uTop: { value: 30 },
      uHaze: { value: 0.55 },
      uMist: { value: 10 },
      uTime: time,
      uSolid: { value: 1 },
    },
  }));
  // Matches the lake at the handover: the ridge about 223 ahead of the camera.
  const scale = distance / 223;
  ridge.scale.setScalar(scale);
  ridge.position.set(0, -eyeHeight * scale, -distance * 0.98);
  ridge.renderOrder = -19;
  ridge.frustumCulled = false;
  group.add(ridge);
  return { group, time, ridge, sky };
}
