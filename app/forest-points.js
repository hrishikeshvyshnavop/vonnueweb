import {
  BufferGeometry, Color, Float32BufferAttribute, Matrix4, Mesh, Points, ShaderMaterial, Vector2, Vector3,
} from "three";
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";
import { buildGrowingTree } from "./tree-growth";
import {
  buildForestSurfaces, forestFloor, forestRandom, sectionAcross, sectionCenter, sectionFacing, seedGround,
  seedSoilHeight, trailCenter,
} from "./forest-geometry";
import { buildOrbitSurfaces, createOrbitalRegionSampler, earthCenterX, orbitalPoint, orbitalSurface, stationPosition, wayanad } from "./orbit-geometry";

const surfaceVertex = `
  attribute vec3 particleColor;
  attribute float particleExtent;
  attribute float particleSeed;
  attribute float particleJoint;
  attribute vec3 particleDestination;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uHeight;
  uniform float uKind;
  uniform float uWalkProgress;
  uniform float uOrbitProgress;
  uniform vec2 uEarthRotation;
  uniform mat4 uMapProjection;
  uniform mat4 uCanopyProjection;
  uniform float uRegionMorph;
  uniform float uOrbitalExit;
  uniform float uCanopyArrival;
  uniform vec3 uSeedPosition;
  uniform float uSeedSpin;
  uniform float uRootGrowth;
  uniform float uGrowth;
  uniform vec3 uTip;
  uniform float uSoilOpening;
  uniform float uGroveReveal;
  uniform float uRain;
  uniform float uSoak;
  uniform float uSection;
  const float SOIL = ${seedSoilHeight.toFixed(4)};
  const vec2 SECTION_CENTER = vec2(${sectionCenter.x.toFixed(4)}, ${sectionCenter.y.toFixed(4)});
  const vec2 SECTION_FACING = vec2(${sectionFacing.x.toFixed(4)}, ${sectionFacing.y.toFixed(4)});
  // Saturn's spin axis (its ring normal) and the space scenes' sun, as in createForestPoints.
  const vec3 SATURN_AXIS = vec3(-0.2412, -0.6606, 0.7109);
  const vec3 ORBITAL_SUN = vec3(-0.5182, 0.6182, 0.5910);
  const vec2 SECTION_ACROSS = vec2(${sectionAcross.x.toFixed(4)}, ${sectionAcross.y.toFixed(4)});
  uniform vec2 uPointer;
  uniform float uPointerStrength;
  varying vec3 vColor;
  varying float vDepth;
  varying float vFogLight;
  varying float vSeed;
  varying float vReveal;
  varying float vLimb;
  varying float vJoint;
  varying float vWet;

  // A soft band of light that travels up through roots and stem, like sap.
  float sap(float height) {
    float band = fract(height * 0.9 - uTime * 0.45) - 0.5;
    return exp(-band * band * 90.0);
  }

  void main() {
    float glow = 0.0;
    float sunlight = 1.0;
    float grow = 1.0;
    float bark = 1.0;
    vec3 p = position;
    vReveal = 1.0;
    vLimb = 0.0;
    vJoint = particleJoint;
    vWet = 0.0;
    if (uKind == 1.0) {
      float breeze = sin(uTime * 0.9 + p.x * 1.2 - p.z * 0.39);
      p.x += breeze * 0.025;
      p.y += sin(uTime * 1.16 + p.x * 1.9 + p.z * 0.31) * 0.018;
    } else if (uKind == 2.0) {
      p.x = mod(p.x + 12.0 + uTime * (0.72 + particleSeed * 0.20), 24.0) - 12.0;
      p.z -= (sin(p.x * 0.46) - sin(position.x * 0.46)) * 0.44 + (p.x - position.x) * 0.065;
      p.y += sin(p.x * 4.0 + uTime * 3.0) * 0.025;
    } else if (uKind == 3.0) {
      p.x += sin(uTime * 0.36 + particleSeed * 16.0) * 0.38;
      p.y += cos(uTime * 0.42 + particleSeed * 12.0) * 0.15;
      p.z += sin(uTime * 0.28 + particleSeed * 22.0) * 0.42;
    } else if (uKind == 4.0 || uKind == 5.0) {
      // Roots (4) and wood (5) grow from their tips: a particle appears once growth reaches its
      // place, then the limb thickens with age, from a thin green shoot to full-girth bark.
      float age = (uKind == 4.0 ? uRootGrowth : uGrowth) - particleJoint;
      vReveal = step(0.0, age);
      // Once the cutaway closes, the roots dissolve back under the ground.
      if (uKind == 4.0) vReveal *= step(particleSeed, uSection);
      grow = clamp(0.06 + age * 1.4, 0.06, 1.0);
      bark = smoothstep(0.015, 0.25, age);
      p = position + particleDestination * grow;
      float front = 1.0 - smoothstep(0.0, 0.045, age);
      glow = front * 1.5 + (1.0 - front) * sap(uKind == 4.0 ? -p.y : p.y * 0.35) * 0.7;
      p += uSeedPosition;
    } else if (uKind == 6.0) {
      // Leaves unfold in place, at full size, once their twig has grown to them. Seedling leaves
      // (joint -1) ride the climbing tip and drop away as the crown fills in.
      float unfold;
      if (particleJoint < 0.0) {
        unfold = smoothstep(0.0, 0.04, uGrowth) * (1.0 - smoothstep(0.32, 0.5, uGrowth));
        p = uTip + particleDestination * unfold;
      } else {
        unfold = smoothstep(0.0, 0.06, uGrowth - particleJoint);
        p = position + particleDestination * mix(0.1, 1.0, unfold);
      }
      vReveal = step(0.02, unfold);
      p.x += sin(uTime * 1.5 + p.y + position.z) * 0.02 * unfold;
      glow = (1.0 - unfold) * 0.6;
      grow = unfold;
      p += uSeedPosition;
    } else if (uKind == 7.0) {
      if (particleJoint < 0.5) {
        // A raindrop falls from 3 units above its own patch of ground, then starts again.
        float height = mod(particleSeed * 3.0 - uTime * (5.2 + particleSeed * 1.4), 3.0);
        p.y += height;
        p.x += height * 0.07;
        vReveal = step(fract(particleSeed * 7.31), uRain) * smoothstep(3.0, 2.55, height) * smoothstep(0.0, 0.05, height);
      } else {
        // Splash rings: eight points per ring share a centre and a timing offset.
        float cycle = particleJoint - 1.0;
        float angle = floor(cycle) * 0.7853982;
        float offset = fract(cycle) / 0.9;
        float burst = fract(uTime * 1.7 + offset);
        p.xz += vec2(cos(angle), sin(angle)) * burst * 0.075;
        p.y += sin(burst * 3.14159) * 0.022;
        vReveal = step(offset, uRain) * (1.0 - burst) * uRain;
      }
    } else if (uKind == 9.0) {
      float c = cos(uSeedSpin);
      float s = sin(uSeedSpin);
      p.xy = mat2(c, s, -s, c) * p.xy;
      p += uSeedPosition;
    } else if (uKind == 10.0 && uSoilOpening > 0.0) {
      float radius = length(p.xz - uSeedPosition.xz);
      vReveal = smoothstep(uSoilOpening * 0.75, uSoilOpening, radius);
    } else if (uKind == 11.0) {
      p.y += sin(uTime * 0.87 + p.x * 0.8 + p.z * 0.52) * 0.045;
      vReveal = step(particleSeed, uGroveReveal);
    } else if (uKind == 8.0) {
      float bird = particleJoint;
      p.x -= bird * 1.2;
      float flap = sin(uTime * 13.0 + bird * 1.73) * 0.92 * smoothstep(0.05, 0.45, abs(p.x));
      float reach = abs(p.x);
      p.y += sin(flap) * reach;
      p.x = sign(p.x) * reach * cos(flap);
      vec2 flight = mat2(0.51, 0.86, -0.86, 0.51) * p.xz;
      float pass = mod(uTime * 0.15 + uWalkProgress * 0.83 + 0.26 - bird * 0.046, 1.0);
      p.x = flight.x + mix(-5.3, 5.3, pass);
      p.z = flight.y - 9.1 - bird * 0.82 - pass * 2.0;
      p.y += 2.62 + bird * 0.26 + sin(pass * 3.14159) * 0.36;
      vReveal = smoothstep(0.06, 0.17, pass) * (1.0 - smoothstep(0.84, 0.97, pass)) * (1.0 - smoothstep(0.24, 0.36, uWalkProgress));
    } else if (uKind == 12.0 || uKind >= 20.0) {
      vec3 center = vec3(${earthCenterX.toFixed(1)}, 0.0, 0.0);
      vec3 local = p - center;
      float c = uEarthRotation.x;
      float s = uEarthRotation.y;
      local.xz = mat2(c, -s, s, c) * local.xz;
      p = center + local;
      vec3 normal = normalize(local);
      float facing = dot(normal, normalize(cameraPosition - p));
      vReveal = smoothstep(-0.025, 0.055, facing);
      vLimb = pow(1.0 - clamp(facing, 0.0, 1.0), 3.1);
      if (uKind == 20.0) {
        vReveal *= 0.72 * smoothstep(0.048, 0.088, uOrbitProgress) * (1.0 - smoothstep(0.106, 0.145, uOrbitProgress));
      } else if (uKind == 21.0) {
        vReveal *= 0.9 * smoothstep(0.095, 0.129, uOrbitProgress);
      } else if (uKind == 22.0) {
        vReveal *= smoothstep(0.107, 0.148, uOrbitProgress);
      } else if (uKind == 23.0) {
        vReveal *= 0.77 * smoothstep(0.060, 0.096, uOrbitProgress) * (1.0 - smoothstep(0.127, 0.155, uOrbitProgress));
      }
    } else if (uKind == 13.0 || uKind == 14.0) {
      // Each spacecraft sways gently about its own centre, a slow roll and yaw, as it floats.
      vec3 station = vec3(${stationPosition.x.toFixed(2)}, ${stationPosition.y.toFixed(2)}, ${stationPosition.z.toFixed(2)});
      vec3 hub = distance(position, station) < 14.0 ? station : vec3(485.0, 6.0, 50.0);
      vec3 v = p - hub;
      float roll = sin(uTime * 0.21) * 0.12;
      float yaw = sin(uTime * 0.13 + 1.3) * 0.09;
      v.yz = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * v.yz;
      v.xz = mat2(cos(yaw), sin(yaw), -sin(yaw), cos(yaw)) * v.xz;
      p = hub + v;
      p.x += sin(uTime * 0.23 + position.x * 0.035) * 0.32;
      p.y += sin(uTime * 0.41) * 0.21;
      vReveal = 1.0 - smoothstep(0.080, 0.105, uOrbitProgress);
    } else if (uKind == 15.0) {
      // Galaxies fade away as the camera dives toward India, before it swings them edge-on
      // across the view; the stars fade out before the space scene ends instead of cutting off.
      vReveal = particleJoint > 0.5
        ? 1.0 - smoothstep(0.085, 0.12, uOrbitProgress)
        : 1.0 - smoothstep(0.165, 0.198, uOrbitProgress);
    } else if (uKind >= 16.0) {
      vReveal = 1.0 - smoothstep(0.018, 0.09, uOrbitProgress);
      vec3 center = uKind == 16.0 ? vec3(450.0, -20.0, -32.0) : uKind == 17.0 ? vec3(449.0, 27.0, -49.0) : vec3(558.0, 15.0, -23.0);
      if (uKind >= 18.0) {
        // Saturn turns on its axis; ring particles orbit it, the inner ones faster.
        vec3 v = p - center;
        float spin = uKind == 18.0 ? uTime * 0.16 : uTime * 0.09 / pow(max(length(v) / 8.0, 1.0), 1.5);
        v = v * cos(spin) + cross(SATURN_AXIS, v) * sin(spin) + SATURN_AXIS * dot(SATURN_AXIS, v) * (1.0 - cos(spin));
        p = center + v;
        if (uKind == 18.0) {
          // Lit from the fixed sun, so the day and night sides stay put while the surface turns.
          sunlight = 0.1 + max(0.0, dot(normalize(v), ORBITAL_SUN)) * 1.15;
        } else {
          // The thin ring catches light on either face, and the planet's shadow falls across it.
          sunlight = 0.55 + 0.45 * abs(dot(SATURN_AXIS, ORBITAL_SUN));
          float along = dot(-v, ORBITAL_SUN);
          if (along > 0.0 && length(-v - ORBITAL_SUN * along) < 8.0) sunlight *= 0.16;
        }
      }
      if (uKind < 19.0) {
        // Planets read as solid: the far hemisphere is hidden and the rim darkens.
        float facing = dot(normalize(p - center), normalize(cameraPosition - p));
        vReveal *= smoothstep(-0.02, 0.06, facing);
        vLimb = pow(1.0 - clamp(facing, 0.0, 1.0), 2.5);
      } else {
        // Saturn's ring is hidden where the planet stands between it and the camera.
        vec3 toPoint = p - cameraPosition;
        float reach = length(toPoint);
        vec3 oc = cameraPosition - center;
        float b = dot(oc, toPoint / reach);
        float h = b * b - dot(oc, oc) + 64.0;
        if (h > 0.0 && -b - sqrt(h) > 0.0 && -b - sqrt(h) < reach) vReveal = 0.0;
      }
    }
    if (uSection > 0.0 && (uKind <= 2.0 || uKind == 7.0 || uKind == 10.0)) {
      // Cutaway: clear everything below the soil line between the camera and the seed, so the
      // underground stays dark and the roots read clearly.
      vec2 rel = p.xz - SECTION_CENTER;
      float front = dot(rel, SECTION_FACING);
      float inside = step(0.0, front) * step(front, 6.5) * step(abs(dot(rel, SECTION_ACROSS)), 6.0) * step(p.y, SOIL + 0.02);
      vReveal *= 1.0 - inside * step(particleSeed, uSection);
    }
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    vec4 clip = projectionMatrix * view;
    float depth = max(0.2, -view.z);
    vec2 delta = clip.xy / max(clip.w, 0.01) - uPointer;
    float influence = exp(-dot(delta, delta) * 14.0) * uPointerStrength;
    float flexibility = uKind == 3.0 ? 1.0 : uKind == 1.0 ? 0.34 : 0.08;
    view.xy += delta * influence * flexibility * 0.13;
    gl_Position = projectionMatrix * view;
    // Leaves grow less than the tree, so at full size they match the canopy's leaf size.
    float growthScale = uKind == 4.0 || uKind == 5.0 ? 0.55 + 0.45 * grow : uKind == 6.0 ? 0.4 + 0.6 * grow : 1.0;
    float pointWidth = particleExtent * growthScale * uHeight * projectionMatrix[1][1] * 0.32 / depth;
    float maxSize = uKind == 3.0 ? 8.0 : uKind == 7.0 ? 12.0 : uKind >= 20.0 ? 3.0 : 4.25;
    gl_PointSize = clamp(pointWidth, 0.72, maxSize * uPixelRatio);
    // Young wood is green and turns to bark as it ages.
    vColor = uKind == 5.0 ? mix(vec3(0.42, 0.58, 0.24), particleColor, bark) : particleColor;
    vColor *= sunlight;
    // Growing particles glow warm (roots, stem) or fresh green (leaves) while they travel.
    if (glow > 0.0) vColor = mix(vColor, uKind == 6.0 ? vec3(0.72, 0.92, 0.45) : vec3(0.98, 0.80, 0.48), min(0.85, glow * 0.45)) * (1.0 + glow * 0.35);
    if (uKind == 10.0 && uSoak > 0.0) {
      // The wet patch spreads outward from the seed and darkens the soil.
      float reach = length(position.xz - uSeedPosition.xz) + particleSeed * 0.18;
      float front = 0.18 + uSoak * 1.45;
      vWet = (1.0 - smoothstep(front * 0.5, front, reach)) * min(1.0, uSoak * 1.8);
      vColor *= mix(vec3(1.0), vec3(0.56, 0.47, 0.38), vWet);
    }
    vDepth = depth;
    vSeed = particleSeed;
    vec2 shaft = vec2(p.x - (p.y - 2.8) * 0.58 - 0.75, (p.z + 13.0) * 0.23);
    vec2 secondShaft = vec2(p.x - p.y * 0.42 + 2.9, (p.z + 8.8) * 0.33);
    vFogLight = max(exp(-dot(shaft, shaft) * 0.56), exp(-dot(secondShaft, secondShaft) * 0.91) * 0.55);
    if (uKind == 21.0 && uRegionMorph > 0.0) {
      vec4 start = uMapProjection * vec4(position, 1.0);
      vec4 end = uCanopyProjection * vec4(particleDestination, 1.0);
      vec2 from = start.xy / start.w;
      vec2 to = end.xy / max(end.w, 0.1);
      float travel = smoothstep(particleSeed * 0.17, 0.9 + particleSeed * 0.1, uRegionMorph);
      vec2 curve = vec2(particleSeed - 0.5, 0.45) * sin(travel * 3.14159) * 0.28;
      gl_Position = vec4(mix(from, to, travel) + curve, 0.0, 1.0);
      gl_PointSize = mix(2.2, 1.2, travel) * uPixelRatio;
      vColor = mix(particleColor, vec3(0.17, 0.25, 0.10), travel);
      vReveal = step(uRegionMorph, 0.78 + particleSeed * 0.22);
    } else if (uKind >= 12.0 && uKind != 21.0 && uOrbitalExit > 0.0) {
      gl_Position.xy *= 1.0 + uOrbitalExit * (2.6 + particleSeed * 2.0);
      vReveal *= step(uOrbitalExit, particleSeed);
    } else if (uKind < 12.0 && uCanopyArrival < 1.0) {
      gl_Position.xy *= mix(0.63 + particleSeed * 0.16, 1.0, uCanopyArrival);
      vReveal *= step(particleSeed, uCanopyArrival);
    }
  }
`;

const surfaceFragment = `
  uniform float uKind;
  uniform float uTime;
  uniform vec3 uFogColor;
  varying vec3 vColor;
  varying float vDepth;
  varying float vFogLight;
  varying float vSeed;
  varying float vReveal;
  varying float vLimb;
  varying float vJoint;
  varying float vWet;

  void main() {
    if (vReveal < 0.01) discard;
    vec2 local = gl_PointCoord - 0.5;
    bool streak = uKind == 7.0 && vJoint < 0.5;
    float radius = length(local * (uKind == 2.0 ? vec2(1.0, 2.1) : streak ? vec2(3.4, 1.0) : vec2(1.0)));
    if (radius > 0.48) discard;
    float coverage = 1.0 - smoothstep(0.15, 0.48, radius);
    float fog = uKind >= 12.0 ? 0.0 : min(0.72, 1.0 - exp(-vDepth * 0.028));
    vec3 fogColor = uFogColor + vec3(0.042, 0.046, 0.030) * vFogLight;
    vec3 color = mix(vColor, fogColor, fog * 0.65);
    if (uKind == 12.0) color += vec3(0.025, 0.105, 0.155) * vLimb;
    if (uKind >= 16.0 && uKind <= 18.0) color *= 1.0 - 0.55 * vLimb;
    if (uKind == 3.0) {
      float haze = exp(-radius * radius * 16.0);
      gl_FragColor = vec4(mix(color, fogColor, 0.42), coverage * haze * (0.045 + vFogLight * 0.16));
    } else {
      if (uKind == 2.0) {
        float glint = 0.5 + 0.5 * sin(vSeed * 25.0 + uTime * 2.8);
        color = mix(color * (1.10 + glint * 0.32), vec3(0.25, 0.39, 0.35), 0.22 + glint * 0.28);
      }
      if (vWet > 0.0) {
        float sheen = pow(0.5 + 0.5 * sin(vSeed * 41.0 + uTime * 1.3), 8.0);
        color += vec3(0.07, 0.055, 0.035) * vWet * sheen;
      }
      float opacity = (uKind == 2.0 ? 0.91 : uKind == 7.0 ? (streak ? 0.42 : 0.6) : 1.0) * (1.0 - fog * 0.44);
      gl_FragColor = vec4(color, coverage * opacity * vReveal);
    }
    #include <colorspace_fragment>
  }
`;

const materials = {
  timber: { count: 201000, palette: ["#828554", "#ab9e66", "#636e40"], size: [0.016, 0.039], kind: 0 },
  vegetation: { count: 330000, palette: ["#476e33", "#6b873d", "#879c4a", "#364f29"], size: [0.018, 0.049], kind: 1 },
  terrain: { count: 162000, palette: ["#576e38", "#6e804a", "#40542e"], size: [0.018, 0.051], kind: 10 },
  stone: { count: 38000, palette: ["#687053", "#747957", "#4f5a3e"], size: [0.016, 0.038], kind: 0 },
  water: { count: 21500, palette: ["#598780", "#87ab96", "#bac7ab"], size: [0.021, 0.061], kind: 2 },
  seed: { count: 4200, palette: ["#a8743d", "#8c5a2b", "#b98548"], size: [0.004, 0.009], kind: 9 },
  grove: { count: 174000, palette: ["#46633b", "#5e7945", "#6e8850", "#374f32"], size: [0.032, 0.081], kind: 11 },
  bird: { count: 2650, palette: ["#9b9c79", "#adb38c", "#838b69"], size: [0.019, 0.036], kind: 8 },
  globe: { count: 142000, palette: ["#94a87a", "#728e6d", "#adad82"], size: [0.13, 0.26], kind: 12 },
  satelliteBody: { count: 4700, palette: ["#dbe6da", "#aab6b9", "#cdbd91"], size: [0.023, 0.064], kind: 13 },
  satellitePanels: { count: 4250, palette: ["#62849e", "#799cb1", "#526c93"], size: [0.018, 0.056], kind: 14 },
  mars: { count: 7000, palette: ["#bb765e", "#a6614b", "#d38d72"], size: [0.1, 0.19], kind: 16 },
  jupiter: { count: 14200, palette: ["#d7b084", "#ad7660", "#e6c6a7"], size: [0.13, 0.26], kind: 17 },
  saturn: { count: 22000, palette: ["#e2cf9e", "#cdb27c", "#b89a62"], size: [0.08, 0.15], kind: 18 },
  saturnRing: { count: 28000, palette: ["#cdbf9f", "#ddd0b0", "#b3a585"], size: [0.05, 0.11], kind: 19 },
};

export function createForestPoints(density) {
  const surfaces = { ...buildForestSurfaces(), ...buildOrbitSurfaces() };
  const random = forestRandom(42081);
  const colorRandom = forestRandom(8371);
  const light = new Vector3(-0.32, 0.88, -0.23).normalize();
  const position = new Vector3();
  const normal = new Vector3();
  const color = new Color();
  const sampleTags = new Color();
  const moss = new Color("#778646");
  const trail = ["#8f7d4f", "#b39c63", "#696640"].map((value) => new Color(value));
  const mist = new Color("#b2c47a");
  const seedTip = new Color("#5b3a1f");
  const seedFlesh = new Color("#f2e2b4");
  const ocean = new Color("#1f5a78");
  const shelf = new Color("#bfe2cf");
  const forestLand = new Color("#8fb164");
  const highLand = new Color("#c2c48a");
  const cloudWhite = new Color("#c3d7dc");
  const arid = new Color("#bda47a");
  const starColor = new Color("#c9d9e3");
  const orbitalSun = new Vector3(-0.57, 0.68, 0.65).normalize();
  const ringCenter = new Vector3(558, 15, -23);
  // Matches the ring geometry in orbit-geometry.js: tilted on x, then z, then moved to Saturn.
  const ringMatrix = new Matrix4().makeTranslation(558, 15, -23)
    .multiply(new Matrix4().makeRotationZ(-0.35))
    .multiply(new Matrix4().makeRotationX(0.78));
  const ringNormal = new Vector3(0, 0, 1).transformDirection(ringMatrix);
  const saturnCream = new Color("#e6d4a5");
  const saturnTan = new Color("#b4935c");
  const saturnPole = new Color("#8e9384");
  const uniforms = {
    uTime: { value: 0 },
    uWalkProgress: { value: 0 },
    uOrbitProgress: { value: 0 },
    uEarthRotation: { value: new Vector2(1, 0) },
    uMapProjection: { value: new Matrix4() },
    uCanopyProjection: { value: new Matrix4() },
    uRegionMorph: { value: 0 },
    uOrbitalExit: { value: 0 },
    uCanopyArrival: { value: 1 },
    uSeedPosition: { value: new Vector3() },
    uSeedSpin: { value: 0 },
    uRootGrowth: { value: 0 },
    uGrowth: { value: 0 },
    uTip: { value: new Vector3() },
    uSoilOpening: { value: 0 },
    uGroveReveal: { value: 0 },
    uRain: { value: 0 },
    uSoak: { value: 0 },
    uSection: { value: 0 },
    uPixelRatio: { value: 1 },
    uHeight: { value: 1 },
    uPointer: { value: new Vector2() },
    uPointerStrength: { value: 0 },
    uFogColor: { value: new Color("#616e4f") },
  };

  function cloud(count, kind, sample) {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const extents = new Float32Array(count);
    const seeds = new Float32Array(count);
    const joints = new Float32Array(count);
    for (let index = 0; index < count; index++) {
      sampleTags.r = 0;
      extents[index] = sample(index);
      joints[index] = sampleTags.r;
      position.toArray(positions, index * 3);
      color.toArray(colors, index * 3);
      seeds[index] = random();
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.setAttribute("particleColor", new Float32BufferAttribute(colors, 3));
    geometry.setAttribute("particleExtent", new Float32BufferAttribute(extents, 1));
    geometry.setAttribute("particleSeed", new Float32BufferAttribute(seeds, 1));
    geometry.setAttribute("particleJoint", new Float32BufferAttribute(joints, 1));
    const shader = new ShaderMaterial({
      uniforms: { ...uniforms, uKind: { value: kind } },
      vertexShader: surfaceVertex,
      fragmentShader: surfaceFragment,
      transparent: true,
      depthWrite: kind < 2 || (kind >= 4 && kind <= 6) || kind === 9 || kind === 10 || (kind >= 12 && kind < 20 && kind !== 15),
    });
    shader.defaultAttributeValues.particleDestination = [0, 0, 0];
    const points = new Points(geometry, shader);
    points.frustumCulled = false;
    points.renderOrder = kind === 20 ? 9 : kind === 23 ? 10 : kind === 21 ? 11 : kind === 3 ? 7 : kind === 2 ? 5 : 1;
    return { points, count, kind };
  }

  const clouds = Object.entries(surfaces).map(([name, geometry]) => {
    const definition = materials[name];
    const palette = definition.palette.map((value) => new Color(value));
    const mesh = new Mesh(geometry);
    const sampler = new MeshSurfaceSampler(mesh).setRandomGenerator(random);
    if (name === "terrain") sampler.setWeightAttribute("trailWeight");
    sampler.build();
    const result = cloud(Math.round(definition.count * density), definition.kind, () => {
      sampler.sample(position, normal, name === "bird" ? sampleTags : undefined);
      let sizeScale = 1;
      const tone = colorRandom();
      color.copy(palette[Math.floor(tone * palette.length)]);
      const distance = -position.z;
      if (name === "terrain") {
        const edge = Math.abs(position.x - trailCenter(distance));
        const path = 1 - Math.min(1, Math.max(0, (edge - 0.53) / 0.72));
        color.lerp(trail[Math.floor(tone * trail.length)], path);
      } else if (name === "timber" || name === "stone") {
        const fleck = 0.5 + 0.5 * Math.sin(position.x * 12.4 + position.z * 9.1) * Math.cos(position.y * 17.8);
        const growth = Math.max(0, 1 - position.y * 0.46) * (normal.y * 0.24 + 0.42);
        color.lerp(moss, Math.max(0, growth * fleck));
      } else if (name === "seed") {
        // Striped husk, a darker tip, and pale flesh where the husk splits along its seam.
        const stripe = 0.5 + 0.5 * Math.sin(Math.atan2(position.z, position.y) * 11 + position.x * 24);
        color.multiplyScalar(0.78 + stripe * 0.32);
        if (position.x < -0.07) color.lerp(seedTip, Math.min(1, (-0.07 - position.x) / 0.06));
        if (position.y > 0.02 && Math.abs(position.z) < 0.022 && position.x > -0.05) color.copy(seedFlesh);
      } else if (name === "globe") {
        const surface = orbitalSurface(position);
        const x = position.x - earthCenterX;
        const y = position.y;
        const z = position.z;
        // Continents read clearly: bright, dense land with a pale coastline rim against dim,
        // fine-grained ocean, and only thin wisps of cloud.
        if (surface === "coast") {
          color.copy(shelf);
          sizeScale = 1.1;
        } else if (surface === "ocean") {
          color.copy(ocean).multiplyScalar(0.62 + Math.sin(x * 0.14 - z * 0.16) * 0.08);
          sizeScale = 0.6;
        } else {
          color.copy(forestLand).lerp(highLand, 0.5 + 0.5 * Math.sin(x * 0.3 + y * 0.22 - z * 0.17));
          const dryBelt = Math.max(0, 1 - Math.abs(y - 14) / 8);
          color.lerp(arid, dryBelt * (0.45 + 0.3 * Math.cos(x * 0.21 + z * 0.12)));
          color.multiplyScalar(1.25);
          sizeScale = 1.2;
        }
        const band = Math.sin(y * 0.62 + Math.sin(x * 0.15 + z * 0.1) * 2.6);
        const broken = Math.sin(x * 0.43 + z * 0.27) * Math.cos(y * 0.36 - z * 0.12);
        const haze = band * 0.65 + broken * 0.45;
        if (haze > 0.7) color.lerp(cloudWhite, Math.min(0.3, (haze - 0.7) * 0.9));
        color.multiplyScalar(0.38 + Math.max(0, normal.dot(orbitalSun)) * 1.08);
      } else if (name === "jupiter") {
        const band = 0.5 + 0.5 * Math.sin(position.y * 2.3 + Math.sin(position.z * 0.26) * 0.28);
        color.multiplyScalar(0.66 + band * 0.57);
      } else if (name === "saturn") {
        // Soft cream and tan latitude bands, greying toward the poles.
        const latitude = (position.y - ringCenter.y) / 8;
        const wave = 0.5 + 0.35 * Math.sin(latitude * 14 + Math.sin(position.x * 0.4) * 0.3) + 0.15 * Math.sin(latitude * 31);
        color.copy(saturnCream).lerp(saturnTan, wave);
        color.lerp(saturnPole, Math.min(1, Math.max(0, (Math.abs(latitude) - 0.72) / 0.2)));
      } else if (name === "saturnRing") {
        // Ring bands by radius, in Saturn radii: the faint C ring, the bright B ring, the
        // Cassini division, then the A ring with the thin Encke gap.
        const pick = random();
        let radius = pick < 0.14 ? 1.24 + random() * 0.28 : pick < 0.68 ? 1.52 + random() * 0.43 : 2.03 + random() * 0.24;
        if (radius > 2.2 && radius < 2.215) radius -= 0.02;
        const angle = random() * Math.PI * 2;
        position.set(Math.cos(angle) * radius * 8, Math.sin(angle) * radius * 8, (random() - 0.5) * 0.05).applyMatrix4(ringMatrix);
        const band = radius < 1.52 ? 0.42 : radius < 1.95 ? 1 : 0.72;
        color.multiplyScalar(band * (0.82 + 0.18 * Math.sin(radius * 61) + 0.1 * Math.sin(radius * 173)));
        normal.copy(ringNormal);
      }
      const sunlit = ["mars", "jupiter", "saturn", "saturnRing"].includes(name);
      if (sunlit) {
        // Planets are lit by the same sun as the Earth, with a dark night side; the thin ring
        // catches light on either face.
        // Saturn turns, so its light and ring shadow are applied in the shader instead.
        const sun = name.startsWith("saturn") ? 1 : 0.1 + Math.max(0, normal.dot(orbitalSun)) * 1.15;
        color.multiplyScalar(sun * (0.85 + random() * 0.3));
      } else {
        const dot = normal.dot(light);
        const shading = name === "vegetation" ? Math.abs(dot) : Math.max(0, dot);
        color.multiplyScalar(name === "globe" ? 0.92 * (0.85 + random() * 0.3) : (0.35 + shading * 0.75) * (0.62 + random() * 0.64));
      }
      return (definition.size[0] + (definition.size[1] - definition.size[0]) * random()) * sizeScale;
    });
    geometry.dispose();
    return result;
  });

  clouds.push(cloud(Math.round(1100 * density), 3, () => {
    position.set((random() - 0.5) * 15, 0.15 + random() ** 1.4 * 5.9, -2 - random() * 32);
    color.copy(mist).multiplyScalar(0.46 + random() * 0.22);
    return 0.07 + random() ** 3 * 0.36;
  }));
  clouds.push(cloud(Math.round(1120 * density), 15, () => {
    position.set(earthCenterX + (random() - 0.5) * 240, (random() - 0.5) * 160, -45 - random() * 70);
    color.copy(starColor).multiplyScalar(0.25 + random() * 0.40);
    return 0.07 + random() ** 2 * 0.27;
  }));
  const galaxies = [
    { x: -60, y: 43, z: -77, radius: 22, tilt: 0.42, color: "#748aa5" },
    { x: 97, y: 27, z: -89, radius: 16, tilt: -0.55, color: "#9684a3" },
    { x: -69, y: -43, z: -69, radius: 28, tilt: -0.62, color: "#a9a48b" },
    { x: 37, y: -60, z: -100, radius: 19, tilt: 0.35, color: "#768fa8" },
  ];
  for (const galaxy of galaxies) {
    const tint = new Color(galaxy.color);
    const cosine = Math.cos(galaxy.tilt);
    const sine = Math.sin(galaxy.tilt);
    clouds.push(cloud(Math.round(1650 * density), 15, (index) => {
      sampleTags.r = 1; // marks galaxy particles, which fade sooner than the stars
      const radius = random() ** 1.65;
      const arm = (index % 3) * Math.PI * 2 / 3;
      const angle = arm + radius * 7.5 + (random() - 0.5) * (1.8 - radius * 0.65);
      const x = Math.cos(angle) * radius * galaxy.radius;
      const y = Math.sin(angle) * radius * galaxy.radius * 0.36;
      position.set(earthCenterX + galaxy.x + x * cosine - y * sine, galaxy.y + x * sine + y * cosine, galaxy.z + y);
      color.copy(tint).lerp(cloudWhite, (1 - radius) ** 3 * 0.58);
      color.multiplyScalar(0.31 + random() * 0.55);
      return 0.07 + (1 - radius) * random() * 0.3;
    }));
  }
  const localLand = new Color("#627457");
  const localOcean = new Color("#264d61");
  clouds.push(cloud(Math.round(14400 * density), 22, () => {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random());
    const latitude = wayanad.latitude + Math.sin(angle) * radius * 7;
    const longitude = wayanad.longitude + Math.cos(angle) * radius * 9;
    position.copy(orbitalPoint(latitude, longitude));
    const surface = orbitalSurface(position);
    color.copy(surface === "ocean" ? localOcean : localLand);
    color.multiplyScalar((0.3 + random() * 0.5) * Math.min(1, (1 - radius) * 4));
    return 0.008 + random() * 0.017;
  }));
  const regions = [
    { name: "india", kind: 20, count: 5400, tint: "#a8c28f", size: 0.091 },
    { name: "kerala", kind: 23, count: 1700, tint: "#b5d88c", size: 0.034 },
    { name: "wayanad", kind: 21, count: 680, tint: "#d4ec9b", size: 0.013 },
  ];
  for (const { name, kind, count, tint, size } of regions) {
    const sampleRegion = createOrbitalRegionSampler(name, random);
    const regionColor = new Color(tint);
    const region = cloud(Math.round(count * Math.max(0.58, density)), kind, () => {
      position.copy(sampleRegion());
      color.copy(regionColor).multiplyScalar(0.6 + random() * 0.46);
      return size * (0.62 + random() * 0.78);
    });
    if (name === "wayanad") {
      const canopy = clouds.find(({ kind }) => kind === 1).points.geometry.getAttribute("position");
      const destinations = [];
      while (destinations.length < region.count * 3) {
        const index = Math.floor(random() * canopy.count);
        const y = canopy.getY(index);
        const z = canopy.getZ(index);
        if (y > 4.5 && z > -15 && z < -4) destinations.push(canopy.getX(index), y, z);
      }
      region.points.geometry.setAttribute("particleDestination", new Float32BufferAttribute(destinations, 3));
    }
    clouds.push(region);
  }

  // Rain at the seed's landing spot, one cloud (kind 7) told apart by joint:
  //   1–9    splash rings (1 + spoke + offset * 0.9) on the soil
  //   0      raindrops anchored to their patch of ground and animated in the shader
  // Rings come first so a lower draw range trims drops, never half-rings.
  const rainRandom = forestRandom(60317);
  const rainColor = new Color("#c4d3cc");
  const ringPoints = Math.round(170 * Math.max(0.58, density)) * 8;
  let ringOffset = 0;
  clouds.push(cloud(ringPoints + Math.round(5200 * density), 7, (index) => {
    if (index < ringPoints) {
      const ring = Math.floor(index / 8);
      const spoke = index % 8;
      if (spoke === 0) ringOffset = rainRandom();
      // A golden-angle spiral gives each ring its own centre, shared by its eight points.
      const angle = ring * 2.399963;
      const reach = Math.sqrt((ring * 0.618034) % 1) * 1.1;
      const x = seedGround.x + Math.cos(angle) * reach;
      const distance = seedGround.distance + Math.sin(angle) * reach;
      position.set(x, forestFloor(x, distance) + 0.012, -distance);
      sampleTags.r = 1 + spoke + ringOffset * 0.9;
      color.copy(rainColor).multiplyScalar(0.8 + rainRandom() * 0.25);
      return 0.006 + rainRandom() * 0.004;
    }
    const angle = rainRandom() * Math.PI * 2;
    const reach = Math.sqrt(rainRandom()) * 2.3;
    const x = seedGround.x + Math.cos(angle) * reach;
    const distance = seedGround.distance + Math.sin(angle) * reach;
    position.set(x, forestFloor(x, distance), -distance);
    color.copy(rainColor).multiplyScalar(0.55 + rainRandom() * 0.45);
    return 0.018 + rainRandom() * 0.014;
  }));

  // The seed's tree and roots, grown from their tips (see tree-growth.js).
  const tree = buildGrowingTree(density);
  for (const [list, kind] of [[tree.roots, 4], [tree.wood, 5], [tree.leaves, 6]]) {
    const offsets = new Float32Array(list.length * 3);
    const grown = cloud(list.length, kind, (index) => {
      const particle = list[index];
      position.copy(particle.axis);
      color.copy(particle.color);
      particle.offset.toArray(offsets, index * 3);
      sampleTags.r = particle.order;
      return particle.size;
    });
    grown.points.geometry.setAttribute("particleDestination", new Float32BufferAttribute(offsets, 3));
    clouds.push(grown);
  }

  return {
    clouds,
    uniforms,
    trunkTip: tree.trunkTip,
    setDensity(factor) {
      clouds.forEach(({ points, count, kind }) => points.geometry.setDrawRange(0, kind >= 20 && kind !== 22 ? count : Math.round(count * factor)));
    },
    dispose() {
      clouds.forEach(({ points }) => {
        points.geometry.dispose();
        points.material.dispose();
      });
    },
  };
}
