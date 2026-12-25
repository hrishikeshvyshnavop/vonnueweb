import { CanvasTexture, DataTexture, LinearFilter, Mesh, RedFormat, RepeatWrapping, ShaderMaterial, SphereGeometry, Vector2, Vector4 } from "three";
import { earthCenterX, earthLand, earthRadius, regionRings } from "./orbit-geometry";
import { jewelChunk } from "./sparkles";

// The Earth, made of the same stuff as the forest: its lands are one billowing blue canopy lying in
// the moonlight, its seas are black water with a faint moonlit swell, and its coasts glimmer. India,
// Kerala and Wayanad stand out of it in the coloured light of the glowing tree.

const vertexShader = `
  uniform vec2 uEarthRotation;
  varying vec3 vPlace;
  varying vec3 vWorld;
  void main() {
    // The place on the globe as mapped; the globe itself turns.
    vPlace = position;
    vec3 turned = position;
    turned.xz = mat2(uEarthRotation.x, -uEarthRotation.y, uEarthRotation.y, uEarthRotation.x) * turned.xz;
    vec4 world = modelMatrix * vec4(turned, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = `
  uniform vec2 uEarthRotation;
  uniform float uTime;
  uniform float uOrbitProgress;
  uniform float uOrbitalExit;
  uniform float uPuff; // how large the crowns are, in halvings, so they stay leafy at every distance
  uniform sampler2D uLand;
  uniform sampler2D uIndia;
  uniform sampler2D uKerala;
  uniform sampler2D uWayanad;
  uniform vec4 uIndiaBox; // west, south, and 1 / width, 1 / height, in degrees
  uniform vec4 uKeralaBox;
  uniform vec4 uWayanadBox;
  varying vec3 vPlace;
  varying vec3 vWorld;
  ${jewelChunk}
  float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  // The crown nearest to a place: which way its surface leans there, and how deep between crowns it lies.
  vec4 crown(vec3 p) {
    vec3 cell = floor(p - 0.5);
    float best = 9.0;
    vec3 lean = vec3(0.0);
    for (int index = 0; index < 8; index++) {
      vec3 at = cell + vec3(index & 1, (index >> 1) & 1, (index >> 2) & 1);
      vec3 heart = at + 0.5 + (vec3(hash(at), hash(at + 17.3), hash(at + 41.9)) - 0.5) * 0.7;
      vec3 away = p - heart;
      float reach = dot(away, away);
      if (reach < best) { best = reach; lean = away; }
    }
    return vec4(lean, best);
  }
  vec3 canopy(vec3 place, vec3 up, vec3 sun, float level) {
    vec3 p = place * exp2(level);
    // Lobed and ragged, as leaves are, never round.
    vec3 ragged = vec3(noise(p * 2.7), noise(p * 2.7 + 31.0), noise(p * 2.7 + 67.0)) - 0.5;
    vec4 near = crown(p + ragged * 0.75);
    float leaf = noise(p * 11.0) * 0.55 + noise(p * 27.0) * 0.45;
    vec3 lean = normalize(near.xyz * 1.4 + up * 0.55 + ragged * 0.5);
    // Whole boughs rise into the light or lie in the shade of others.
    float bough = 0.35 + 0.9 * smoothstep(0.25, 0.75, noise(p * 0.42 + 5.0));
    float light = clamp(0.1 + 0.8 * dot(lean, sun), 0.0, 1.0) * (1.0 - smoothstep(0.05, 0.55, near.w) * 0.8) * bough;
    return vec3(light, smoothstep(0.28, 0.72, leaf), near.w);
  }
  float region(sampler2D map, vec4 box, vec2 at) {
    vec2 uv = (at - box.xy) * box.zw;
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 0.0;
    return texture2D(map, uv).r;
  }
  // A glimmering line where a region ends.
  float brim(float inside, float wide) {
    float edge = abs(inside - 0.5) / max(fwidth(inside), 0.02);
    return inside > 0.01 && inside < 0.99 ? 1.0 - smoothstep(0.0, wide, edge) : 0.0;
  }
  void main() {
    // It comes apart grain by grain when the canopy takes over.
    float grain = hash(vec3(floor(gl_FragCoord.xy / 2.0), 3.0));
    if (grain < uOrbitalExit * 1.02) discard;
    vec3 up = normalize(vPlace);
    vec2 at = vec2(atan(up.x, up.z) * 57.29578 + 65.0, asin(clamp(up.y, -1.0, 1.0)) * 57.29578);
    vec2 across = at;
    if (across.x > 180.0) across.x -= 360.0;
    float land = texture2D(uLand, vec2(fract(at.x / 360.0 + 0.5), at.y / 180.0 + 0.5)).r;
    float india = region(uIndia, uIndiaBox, across);
    float kerala = region(uKerala, uKeralaBox, across);
    float wayanad = region(uWayanad, uWayanadBox, across);
    float ground = max(smoothstep(0.42, 0.58, land), max(smoothstep(0.4, 0.6, india), smoothstep(0.4, 0.6, kerala)));

    vec3 out3 = normalize(vWorld - vec3(${earthCenterX.toFixed(1)}, 0.0, 0.0));
    vec3 eye = normalize(cameraPosition - vWorld);
    float facing = clamp(dot(out3, eye), 0.0, 1.0);
    // The moonlight stays put while the globe turns under it.
    vec3 sun = normalize(vec3(-0.57, 0.68, 0.65));
    vec3 own = sun;
    own.xz = mat2(uEarthRotation.x, uEarthRotation.y, -uEarthRotation.y, uEarthRotation.x) * own.xz;
    float day = 0.2 + 0.8 * smoothstep(-0.35, 0.75, dot(out3, sun));

    // The canopy, at two sizes that take over from one another as the camera comes and goes.
    float level = floor(uPuff);
    vec3 leaves = mix(canopy(vPlace, up, own, level), canopy(vPlace, up, own, level + 1.0), smoothstep(0.3, 0.7, uPuff - level));
    float light = clamp(leaves.x * (0.45 + 0.95 * leaves.y) + (leaves.y - 0.5) * 0.12, 0.0, 1.0);
    vec3 blue = mix(vec3(0.001, 0.003, 0.016), vec3(0.010, 0.045, 0.26), smoothstep(0.05, 0.45, light));
    blue = mix(blue, vec3(0.10, 0.25, 0.78), smoothstep(0.42, 0.95, light));

    // The regions wear the glowing tree's colours, the smaller the place the brighter.
    float showIndia = smoothstep(0.048, 0.088, uOrbitProgress) * (1.0 - 0.75 * smoothstep(0.106, 0.145, uOrbitProgress));
    float showKerala = smoothstep(0.060, 0.096, uOrbitProgress) * (1.0 - 0.6 * smoothstep(0.127, 0.155, uOrbitProgress));
    float showWayanad = smoothstep(0.095, 0.129, uOrbitProgress);
    float detail = exp2(-uPuff);
    vec3 hue = jewel(hueField(vPlace * 0.16 / detail * 0.5 + 3.0) + noise(vPlace * 0.5 / detail) * 0.3);
    float cloud = smoothstep(0.3, 0.7, noise(vPlace * 0.35 / detail + 9.0));
    float glow = max(max(smoothstep(0.4, 0.6, india) * showIndia * 0.38, smoothstep(0.4, 0.6, kerala) * showKerala * 0.75), smoothstep(0.4, 0.6, wayanad) * showWayanad);
    vec3 lit = mix(blue * 1.5, hue * (0.03 + light * 0.85), 0.35 + 0.6 * cloud) + hue * leaves.y * leaves.x * 0.12;
    vec3 color = mix(blue, lit, glow) * mix(day, 1.0, glow * 0.7);

    // Black water, with moonlight drifting over its swell.
    vec3 drift = vPlace / detail * vec3(0.5, 3.4, 0.5);
    float swell = noise(drift + vec3(uTime * 0.05, 0.0, 0.0)) * 0.6 + noise(drift * 2.3 - vec3(0.0, 0.0, uTime * 0.07)) * 0.4;
    float glint = smoothstep(0.6, 0.86, swell) * smoothstep(0.35, 0.7, noise(vPlace * 0.3 / detail));
    vec3 sea = vec3(0.0006, 0.002, 0.010) + vec3(0.012, 0.038, 0.14) * glint * day * 0.55;
    color = mix(sea, color, ground);

    // The coasts and borders glimmer.
    float shore = (1.0 - smoothstep(0.0, 0.16, abs(land - 0.5))) * (1.0 - smoothstep(0.02, 0.5, max(india, kerala)));
    color += mix(vec3(0.16, 0.36, 0.95), hue, 0.35) * shore * 0.16 * day;
    color += vec3(0.45, 0.65, 1.0) * brim(india, 1.6) * showIndia * 0.35;
    color += mix(vec3(1.0, 0.8, 0.5), hue, 0.4) * brim(kerala, 1.5) * showKerala * 0.6;
    color += vec3(1.0, 0.88, 0.66) * brim(wayanad, 1.6) * showWayanad * 0.8;
    // Stippled, like everything here, and wrapped in a thin blue breath of air.
    color *= 0.84 + 0.32 * grain;
    color += vec3(0.05, 0.16, 0.62) * pow(1.0 - facing, 5.0) * (0.15 + 0.45 * day);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

/** Draws a region's outline as a filled map, and says where it lies. */
function regionMap(rings, size) {
  const [xs, ys] = [0, 1].map((axis) => rings.flat().map((point) => point[axis]));
  const [west, east, south, north] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const margin = Math.max(east - west, north - south) * 0.02;
  const [left, bottom, width, height] = [west - margin, south - margin, east - west + margin * 2, north - south + margin * 2];
  const canvas = document.createElement("canvas");
  const unit = size / Math.max(width, height);
  canvas.width = Math.round(width * unit);
  canvas.height = Math.round(height * unit);
  const context = canvas.getContext("2d");
  context.fillStyle = "#000";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#fff";
  context.beginPath();
  for (const ring of rings) {
    ring.forEach(([x, y], index) => {
      context[index ? "lineTo" : "moveTo"]((x - left) * unit, canvas.height - (y - bottom) * unit);
    });
    context.closePath();
  }
  context.fill("evenodd");
  const texture = new CanvasTexture(canvas);
  texture.generateMipmaps = false;
  texture.minFilter = LinearFilter;
  return { texture, box: new Vector4(left, bottom, 1 / width, 1 / height) };
}

/** The land, softened so that its coasts run smoothly between the map's points. */
function landMap() {
  const { width, height, at } = earthLand();
  const map = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let weight = 0;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const share = (3 - Math.abs(dx)) * (3 - Math.abs(dy));
          sum += at(x + dx, y + dy) * share;
          weight += share;
        }
      }
      map[y * width + x] = Math.round(255 * sum / weight);
    }
  }
  const texture = new DataTexture(map, width, height, RedFormat);
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.wrapS = RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

export function createEarth({ uTime, uEarthRotation, uOrbitProgress, uOrbitalExit }) {
  const india = regionMap(regionRings.india, 1024);
  const kerala = regionMap(regionRings.kerala, 1024);
  const wayanad = regionMap(regionRings.wayanad, 768);
  const land = landMap();
  const material = new ShaderMaterial({
    vertexShader, fragmentShader,
    uniforms: {
      uTime, uOrbitProgress, uOrbitalExit,
      uEarthRotation: uEarthRotation ?? { value: new Vector2(1, 0) },
      uPuff: { value: 0 },
      uLand: { value: land },
      uIndia: { value: india.texture }, uKerala: { value: kerala.texture }, uWayanad: { value: wayanad.texture },
      uIndiaBox: { value: india.box }, uKeralaBox: { value: kerala.box }, uWayanadBox: { value: wayanad.box },
    },
  });
  const mesh = new Mesh(new SphereGeometry(earthRadius - 0.02, 256, 160), material);
  mesh.position.x = earthCenterX;
  mesh.renderOrder = -1;
  return {
    mesh,
    /** Keeps the crowns about the same size on screen, however near the camera is. */
    update(camera) {
      const away = Math.max(0.3, camera.position.distanceTo(mesh.position) - earthRadius);
      material.uniforms.uPuff.value = -Math.log2(away * 0.021);
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      [land, india.texture, kerala.texture, wayanad.texture].forEach((texture) => texture.dispose());
    },
  };
}
