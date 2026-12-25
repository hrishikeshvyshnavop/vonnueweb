import {
  BufferGeometry, Color, Float32BufferAttribute, Frustum, Matrix4, Mesh, Points, ShaderMaterial, Sphere, Vector2, Vector3,
} from "three";
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";
import { buildDeepRoots, buildGiantTree, createBarkMaterial } from "./hero-tree";
import { createLeafMaterial } from "./foliage";
import { createMycelium } from "./mycelium";
import { createStandingTrees } from "./standing-trees";
import { jewelChunk, sparkChunk } from "./sparkles";
import {
  buildForestSurfaces, clientGiants, clientSoilHeight, forestFloor, forestRandom, heroGiant, sectionAcross, sectionCenter,
  sectionFacing, trailCenter,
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
  uniform float uWalkProgress;
  uniform float uOrbitProgress;
  uniform vec2 uEarthRotation;
  uniform mat4 uMapProjection;
  uniform mat4 uCanopyProjection;
  uniform float uRegionMorph;
  uniform float uOrbitalExit;
  uniform float uCanopyArrival;
  uniform vec3 uTreeBase;
  uniform float uTreeScale;
  uniform float uTreeTurn;
  uniform float uTreeLit;
  uniform float uTreeGlow; // 1 for a tree with coloured light in it
  uniform float uRootGrowth;
  uniform float uGrowth;
  uniform vec3 uTip;
  uniform float uGroveReveal;
  uniform float uSection;
  uniform float uFloorGrain;
  uniform float uDepthBlur;
  uniform float uFocus;
  uniform float uNightSky;
  varying float vBlur;
  const float SOIL = ${clientSoilHeight.toFixed(4)};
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
  varying vec4 vSpark;
  varying float vStain;
  ${jewelChunk}

  // A soft band of light that travels up through roots and stem, like sap.
  float sap(float height) {
    float band = fract(height * 0.9 - uTime * 0.45) - 0.5;
    return exp(-band * band * 90.0);
  }

  // Places a point of the shared tree model into one client tree: turned, sized and moved.
  vec3 plant(vec3 local) {
    float c = cos(uTreeTurn);
    float s = sin(uTreeTurn);
    local.xz = mat2(c, -s, s, c) * local.xz;
    return local * uTreeScale + uTreeBase;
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
      // A fully grown tree stops glowing at its tips; a client tree in focus glows with sap.
      float growth = uKind == 4.0 ? uRootGrowth : uGrowth;
      float age = growth - particleJoint;
      vReveal = step(0.0, age);
      // The roots only show while the cutaway is open.
      if (uKind == 4.0) vReveal *= step(particleSeed, uSection);
      grow = clamp(0.06 + age * 1.4, 0.06, 1.0);
      bark = smoothstep(0.015, 0.25, age);
      p = position + particleDestination * grow;
      float front = (1.0 - smoothstep(0.0, 0.045, age)) * (1.0 - step(0.999, growth));
      float flow = sap(uKind == 4.0 ? -p.y : p.y * 0.35);
      glow = front * 1.5 + (1.0 - front) * flow * 0.7 + uTreeLit * (0.75 + flow * 1.6);
      p = plant(p);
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
      glow = (1.0 - unfold) * 0.6 + uTreeLit * 0.45;
      grow = unfold;
      p = plant(p);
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
    if (uSection > 0.0 && (uKind <= 2.0 || uKind == 10.0)) {
      // Cutaway: clear everything below the soil line between the camera and the giants, so
      // the underground stays dark and the root network reads clearly.
      vec2 rel = p.xz - SECTION_CENTER;
      float front = dot(rel, SECTION_FACING);
      float inside = step(0.0, front) * step(front, 6.5) * step(abs(dot(rel, SECTION_ACROSS)), 11.0) * step(p.y, SOIL + (uKind == 10.0 ? 0.6 : 0.02));
      vReveal *= 1.0 - inside * step(particleSeed, uSection);
    }
    if (uKind == 10.0 && particleJoint > 0.4) vReveal *= step(particleSeed, uSection); // the earth's cut face
    if (uSection > 0.0 && uKind == 5.0) {
      // Grains on the roots in front of the opening, and on the stump, go with the wood under them.
      float front = step(-18.5, p.z) * step(p.y, SOIL + 0.3);
      float stump = step(p.y, uTreeBase.y - 0.1) * step(distance(p.xz, uTreeBase.xz), 0.95 * uTreeScale);
      vReveal *= 1.0 - max(front, stump) * step(particleSeed, uSection);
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
    float growthScale = uKind == 4.0 || uKind == 5.0 ? (0.55 + 0.45 * grow) * uTreeScale
      : uKind == 6.0 ? (0.4 + 0.6 * grow) * uTreeScale : uKind == 10.0 ? uFloorGrain : 1.0;
    float pointWidth = particleExtent * growthScale * uHeight * projectionMatrix[1][1] * 0.32 / depth;
    float maxSize = uKind == 3.0 ? 8.0 : uKind == 21.0 || uKind == 20.0 || uKind >= 22.0 ? 3.0 : 4.25;
    gl_PointSize = clamp(pointWidth, 0.72, maxSize * uPixelRatio);
    // Soft focus below ground: points away from the focal distance swell into dim discs.
    vBlur = uDepthBlur * clamp(abs(depth - uFocus) / 3.0, 0.0, 1.0);
    gl_PointSize *= 1.0 + vBlur * 2.4;
    // Against the open night sky the leaves fill out into a canopy mass rather than loose specks.
    if (uKind == 1.0 || uKind == 6.0) gl_PointSize *= 1.0 + 0.7 * uNightSky;
    // Young wood is green and turns to bark as it ages.
    vColor = uKind == 5.0 ? mix(vec3(0.42, 0.58, 0.24), particleColor, bark) : particleColor;
    vColor *= sunlight;
    // Growing particles glow warm (roots, stem) or fresh green (leaves) while they travel.
    // The glow keeps the light and shade of the bark and crown, so a lit tree stays carved.
    float relief = uKind == 5.0 || uKind == 6.0 ? clamp(dot(particleColor, vec3(0.299, 0.587, 0.114)) * 3.2, 0.12, 1.7) : 1.0;
    if (glow > 0.0) vColor = mix(vColor, (uKind == 6.0 ? vec3(0.72, 0.92, 0.45) : vec3(0.98, 0.80, 0.48)) * relief, min(0.85, glow * 0.45)) * (1.0 + glow * 0.35);
    vDepth = depth;
    vSeed = particleSeed;
    // Coloured light: a few grains are sparks, more of them on the client trees and their roots
    // than anywhere else, and the wood around them is stained with clouds of the same colours.
    bool wooden = uKind == 4.0 || uKind == 5.0;
    float hue = hueField(uKind >= 12.0 ? p * 0.05 : p);
    float pick = fract(particleSeed * 97.31);
    float share = wooden ? mix(0.008, 0.03, uTreeGlow) : uKind == 6.0 ? 0.012 : uKind == 0.0 ? 0.008
      : uKind == 1.0 || uKind == 10.0 || uKind == 11.0 ? 0.004 : uKind == 2.0 ? 0.03
      : uKind == 15.0 ? 0.3 : uKind == 3.0 || uKind == 8.0 || uKind == 21.0 ? 0.0 : uKind >= 12.0 ? 0.012 : 0.0;
    vSpark = vec4(jewel(hue + (fract(particleSeed * 53.7) - 0.5) * 0.14), 0.0);
    vStain = wooden ? smoothstep(-0.55, 0.45, sin(p.x * 2.9 + p.z * 1.7) * sin(p.y * 3.1 + p.x * 1.3 + 0.7)) * 0.88 * uTreeGlow : 0.0;
    // Oversized grains are the hero tree's great stars.
    bool great = uKind == 5.0 && particleExtent > 0.06;
    if (pick < share || great) {
      vSpark.rgb = jewel(hue + (fract(particleSeed * 53.7) - 0.5) * 0.5);
      vSpark.a = twinkle(particleSeed, uTime);
      // One spark in seven is a bright star; the rest are small coloured grains.
      float star = great ? 1.0 : step(fract(particleSeed * 211.3), 0.14);
      // Sized by distance, so near trees carry large stars and far ones only a glitter.
      float near = uKind >= 12.0 ? 0.75 : clamp(9.0 / depth, 0.45, 1.5);
      gl_PointSize = (great ? 34.0 : mix(4.0, 15.0, star)) * near * (0.7 + 0.6 * fract(particleSeed * 19.1)) * uPixelRatio;
    }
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
      vColor = mix(particleColor, vec3(0.10, 0.16, 0.26), travel);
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
  uniform float uTime;
  uniform vec3 uFogColor;
  uniform float uNightSky;
  uniform float uDepthBlur;
  uniform float uSight;
  varying float vBlur;
  varying vec3 vColor;
  varying float vDepth;
  varying float vFogLight;
  varying float vSeed;
  varying float vReveal;
  varying float vLimb;
  varying float vJoint;
  varying float vWet;
  varying vec4 vSpark;
  varying float vStain;
  ${sparkChunk}

  void main() {
    if (vReveal < 0.01) discard;
    float seen = uKind < 12.0 ? 1.0 - smoothstep(uSight * 0.55, uSight, vDepth) : 1.0;
    if (seen < 0.004) discard;
    vec2 local = gl_PointCoord - 0.5;
    if (vSpark.a > 0.0) {
      float far = uKind >= 12.0 ? 0.0 : 1.0 - exp(-vDepth * 0.03);
      vec4 star = spark(local, vSpark.rgb, vSpark.a);
      star.a *= (1.0 - far * 0.6) * (1.0 - vBlur * 0.5) * vReveal * seen;
      // The dark corners of a spark must not hide what is behind them.
      if (star.a < 0.06) discard;
      gl_FragColor = star;
      #include <colorspace_fragment>
      return;
    }
    bool streak = uKind == 7.0 && vJoint < 0.5;
    float radius = length(local * (uKind == 2.0 ? vec2(1.0, 2.1) : streak ? vec2(3.4, 1.0) : vec2(1.0)));
    if (radius > 0.48) discard;
    float coverage = (1.0 - smoothstep(0.15 * (1.0 - vBlur), 0.48, radius)) * (1.0 - vBlur * 0.72);
    // Underground the fog thickens, so the far roots sink into the dark.
    float fog = uKind >= 12.0 ? 0.0 : min(0.72 + uDepthBlur * 0.18, 1.0 - exp(-vDepth * 0.028 * (1.0 + uDepthBlur * 2.6)));
    vec3 fogColor = uFogColor + vec3(0.030, 0.046, 0.075) * vFogLight;
    vec3 color = vColor;
    // Moonlight: the forest keeps its light and shade but loses its colour to a cold blue-white,
    // the way a night forest reads under the moon. Glowing trees and roots come out white-blue.
    if (uKind < 12.0) {
      float light = dot(color, vec3(0.299, 0.587, 0.114));
      // The ground, the undergrowth and the dim trees lie in the lake shore's deeper blue.
      vec3 moon = uKind == 10.0 ? vec3(0.30, 0.60, 1.34) : uKind < 2.0 || uKind == 11.0 ? vec3(0.40, 0.62, 1.28) : vec3(0.66, 0.84, 1.18);
      color = mix(light * moon * 1.3, color, 0.08);
      // Clouds of colour lie over the bark and roots, keeping their light and shade.
      color = mix(color, vSpark.rgb * (light * 3.6 + 0.03), vStain);
    }
    // The planets and craft hang in the same moonlight, with a trace of their own colours.
    if (uKind >= 13.0 && uKind < 20.0) color = mix(dot(color, vec3(0.299, 0.587, 0.114)) * vec3(0.66, 0.84, 1.18) * 1.2, color, 0.3);
    color = mix(color, fogColor, fog * 0.65);
    // Leaves read as dark silhouettes against the moonlit sky, as a canopy does at night.
    if (uKind == 1.0 || uKind == 6.0) color = mix(color, color * vec3(0.22, 0.27, 0.36), uNightSky);
    if (uKind == 12.0) color += vec3(0.025, 0.105, 0.155) * vLimb;
    if (uKind >= 16.0 && uKind <= 18.0) color *= 1.0 - 0.55 * vLimb;
    if (uKind == 3.0) {
      float haze = exp(-radius * radius * 16.0);
      gl_FragColor = vec4(mix(color, fogColor, 0.42), coverage * haze * (0.045 + vFogLight * 0.16) * (1.0 - 0.85 * uNightSky));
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
      // Under the open night sky, far particles dissolve into the sky instead of turning to grey fog.
      opacity *= 1.0 - smoothstep(0.25, 0.7, fog) * 0.92 * uNightSky;
      gl_FragColor = vec4(color, coverage * opacity * vReveal * seen);
    }
    #include <colorspace_fragment>
  }
`;

const materials = {
  terrain: { count: 640000, palette: ["#6c8a48", "#86a05c", "#4d6637"], size: [0.018, 0.051], kind: 10 },
  stone: { count: 38000, palette: ["#687053", "#747957", "#4f5a3e"], size: [0.016, 0.038], kind: 0 },
  water: { count: 21500, palette: ["#598780", "#87ab96", "#bac7ab"], size: [0.021, 0.061], kind: 2 },
  bird: { count: 2650, palette: ["#9b9c79", "#adb38c", "#838b69"], size: [0.019, 0.036], kind: 8 },
  globe: { count: 36000, palette: ["#94a87a", "#728e6d", "#adad82"], size: [0.13, 0.26], kind: 12 },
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
  const ocean = new Color("#16306e");
  const shelf = new Color("#bcd2ff");
  const forestLand = new Color("#4f78e0");
  const highLand = new Color("#9dbcff");
  const cloudWhite = new Color("#c3d7dc");
  const arid = new Color("#7f9be8");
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
    uTreeBase: { value: new Vector3() },
    uTreeScale: { value: 1 },
    uTreeTurn: { value: 0 },
    uTreeLit: { value: 0 },
    uTreeGlow: { value: 1 },
    uRootGrowth: { value: 1 },
    uGrowth: { value: 1 },
    uTip: { value: new Vector3() },
    uGroveReveal: { value: 0 },
    uSection: { value: 0 },
    uFloorGrain: { value: 1 },
    uNetwork: { value: 0 },
    uDepthBlur: { value: 0 },
    uFocus: { value: 3 },
    uSight: { value: 1e6 }, // how far into the dark the forest can be seen, in metres
    uPixelRatio: { value: 1 },
    uHeight: { value: 1 },
    uPointer: { value: new Vector2() },
    uPointerStrength: { value: 0 },
    uFogColor: { value: new Color("#34445e") },
    uNightSky: { value: 0 },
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
    return { points: makePoints(geometry, kind), count, kind };
  }

  function makePoints(geometry, kind, own = {}) {
    const shader = new ShaderMaterial({
      // A constant, so each kind's shader is compiled down to its own branch.
      defines: { uKind: kind.toFixed(1) },
      uniforms: { ...uniforms, ...own },
      vertexShader: surfaceVertex,
      fragmentShader: surfaceFragment,
      transparent: true,
      depthWrite: kind < 2 || (kind >= 4 && kind <= 6) || kind === 10 || (kind >= 12 && kind < 20 && kind !== 15),
    });
    shader.defaultAttributeValues.particleDestination = [0, 0, 0];
    const points = new Points(geometry, shader);
    points.frustumCulled = false;
    points.renderOrder = kind === 20 ? 9 : kind === 23 ? 10 : kind === 21 ? 11 : kind === 3 ? 7 : kind === 2 ? 5 : 1;
    return points;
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
        // Mossy hollows and pale rises, so the floor reads as ground and not as an even haze.
        const x = position.x;
        const patch = Math.sin(x * 1.9 + Math.sin(distance * 1.3) * 1.4) * Math.cos(distance * 1.6 + Math.sin(x * 1.1) * 1.2);
        color.multiplyScalar(0.62 + patch * 0.4 + (random() < 0.04 ? 1.5 : 0));
      } else if (name === "stone") {
        const fleck = 0.5 + 0.5 * Math.sin(position.x * 12.4 + position.z * 9.1) * Math.cos(position.y * 17.8);
        const growth = Math.max(0, 1 - position.y * 0.46) * (normal.y * 0.24 + 0.42);
        color.lerp(moss, Math.max(0, growth * fleck));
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
        const shading = Math.max(0, dot);
        color.multiplyScalar(name === "globe" ? 0.92 * (0.85 + random() * 0.3) : (0.35 + shading * 0.75) * (0.62 + random() * 0.64));
      }
      return (definition.size[0] + (definition.size[1] - definition.size[0]) * random()) * sizeScale;
    });
    geometry.dispose();
    return result;
  });

  // The dim trees along the walk: carved wood, with crowns of blue leaves and their own grains over them.
  // Grains are dealt out tree by tree, so thinning a patch thins all of its trees alike.
  const walk = createStandingTrees(density, uniforms.uFogColor);
  const stands = walk.near;
  const dust = (list, kind) => {
    const each = Math.min(...walk.kinds.map((tree) => tree[list].length));
    return cloud(each * stands.length, kind, (index) => {
      const stand = stands[index % stands.length];
      const grain = walk.kinds[stand.kind][list][Math.floor(index / stands.length)];
      position.copy(grain.axis).add(grain.offset).applyMatrix4(stand.matrix);
      color.copy(grain.color).multiplyScalar(0.7);
      return grain.size * stand.scale;
    });
  };
  const canopy = dust("leaves", 1);
  clouds.push(dust("grains", 0), canopy);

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
  const localLand = new Color("#6f93ee");
  const localOcean = new Color("#1c3a80");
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
    { name: "india", kind: 20, count: 5400, tint: "#a9c1ff", size: 0.091 },
    { name: "kerala", kind: 23, count: 1700, tint: "#ffe0b0", size: 0.034 },
    { name: "wayanad", kind: 21, count: 680, tint: "#fff0d2", size: 0.013 },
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
      const treetops = canopy.points.geometry.getAttribute("position");
      const destinations = [];
      while (destinations.length < region.count * 3) {
        const index = Math.floor(random() * treetops.count);
        const y = treetops.getY(index);
        const z = treetops.getZ(index);
        if (y > 4.5 && z > -15 && z < -4) destinations.push(treetops.getX(index), y, z);
      }
      region.points.geometry.setAttribute("particleDestination", new Float32BufferAttribute(destinations, 3));
    }
    clouds.push(region);
  }

  // The three giants: great carved trees (see hero-tree.js) with their roots. Each has its own
  // base, size, turn and glow.
  const modelsOf = (lists) => lists.map(([list, kind]) => {
    const offsets = new Float32Array(list.length * 3);
    const model = cloud(list.length, kind, (index) => {
      const particle = list[index];
      position.copy(particle.axis);
      color.copy(particle.color);
      particle.offset.toArray(offsets, index * 3);
      sampleTags.r = particle.order;
      return particle.size;
    });
    model.points.geometry.setAttribute("particleDestination", new Float32BufferAttribute(offsets, 3));
    model.points.material.dispose();
    return model;
  });
  const deep = buildDeepRoots(density);
  const [deepRoots] = modelsOf([[deep.grains, 4]]);
  const underground = [];
  const buriedWood = (glow) => {
    const material = createBarkMaterial(uniforms, deep.texture);
    material.uniforms.uGlow.value = glow;
    material.uniforms.uLit.value = 0.75;
    material.uniforms.uDeep.value = 1;
    material.uniforms.uShow = uniforms.uSection;
    return material;
  };
  const carved = [];
  const trees = [];
  function plant({ base, scale, turn, growth = 1 }, tree, models, glow = 1) {
    const own = {
      uTreeBase: { value: base.clone() },
      uTreeScale: { value: scale },
      uTreeTurn: { value: turn },
      uTreeLit: { value: 0 },
      uTreeGlow: { value: glow },
      uGrowth: { value: growth },
      uRootGrowth: { value: growth },
      uTip: { value: tree.trunkTip(growth, new Vector3()) },
    };
    for (const { points, count, kind } of models) {
      // The buffers are shared between trees, but how much of them is drawn is each tree's own.
      const geometry = new BufferGeometry();
      Object.entries(points.geometry.attributes).forEach(([name, attribute]) => geometry.setAttribute(name, attribute));
      clouds.push({
        points: makePoints(geometry, kind, own), count, kind, tree: own,
        bounds: new Sphere(base.clone().add(new Vector3(0, 2.6 * scale, 0)), 4.6 * scale),
      });
    }
    trees.push(own);
    return own;
  }
  clientGiants.forEach((giant, index) => {
    // Each giant's surface roots are its own, since they lie on the ground it stands on.
    const { base, scale, turn } = giant;
    const ground = (x, z) => {
      const worldX = base.x + (Math.cos(turn) * x + Math.sin(turn) * z) * scale;
      const worldZ = base.z + (Math.cos(turn) * z - Math.sin(turn) * x) * scale;
      return (forestFloor(worldX, -worldZ) - base.y) / scale;
    };
    // The middle giant is the hero, the one tree full of coloured light; the others stay dim.
    const glow = index === heroGiant ? 1 : 0;
    const model = buildGiantTree(density, ground, glow ? 0 : index ? 2 : 1);
    const tree = plant(giant, model, [deepRoots, ...modelsOf([[model.wood, 5], [model.leaves, 6], [model.roots, 5]])], glow);
    const woodMaterial = createBarkMaterial(uniforms, model.texture);
    const rootMaterial = createBarkMaterial(uniforms, model.texture);
    woodMaterial.uniforms.uGlow.value = rootMaterial.uniforms.uGlow.value = glow;
    woodMaterial.uniforms.uRise.value = 0.5;
    const [wood, roots, crown] = [
      [model.surface, woodMaterial], [model.rootSurface, rootMaterial], [model.crown, createLeafMaterial(uniforms, woodMaterial.uniforms.uShow)],
    ].map(([geometry, material]) => {
      const mesh = new Mesh(geometry, material);
      mesh.position.copy(base);
      mesh.scale.setScalar(scale);
      mesh.rotation.y = turn;
      mesh.renderOrder = -1;
      return mesh;
    });
    const below = new Mesh(deep.surface, buriedWood(glow ? 1 : 0.5));
    below.position.copy(base);
    below.scale.setScalar(scale);
    below.rotation.y = turn;
    underground.push(below);
    carved.push({ wood, roots, crown, lit: tree.uTreeLit });
  });

  // The threads of fungus joining the trees underground (see mycelium.js).
  const mycelium = createMycelium(density, uniforms);
  underground.forEach((mesh) => { mesh.renderOrder = -1; });
  underground.push(mycelium);

  // The earth's cut face behind the roots: the same grains as the forest floor, packed close under
  // the surface and thinning into the dark below.
  clouds.push(cloud(Math.round(90000 * density), 10, () => {
    const down = random() ** 1.9;
    const x = (random() - 0.5) * 30;
    const layer = 0.5 + 0.5 * Math.sin(down * 26 + Math.sin(x * 0.7) * 1.6);
    position.set(x, clientSoilHeight - 0.05 - down * 4.2 + Math.sin(x * 1.3) * 0.08, -20.5 - random() * 2);
    color.set("#6c8a48").multiplyScalar((0.16 + 0.34 * layer) * (1 - down * 0.75) * (0.6 + random() * 0.8) + (random() < 0.02 ? 0.35 : 0));
    sampleTags.r = 0.5; // marks the cut face, seen only while the ground is open
    return 0.02 + random() ** 2 * 0.04;
  }));

  // The forest is far more than any one view shows, so its ground, trunks and leaves are cut
  // into patches, and each frame draws only the patches in view (see `cull`).
  const patchSize = 4;
  const patches = clouds.flatMap((whole) => {
    if (![0, 1, 10, 11].includes(whole.kind)) return [whole];
    const source = whole.points.geometry;
    const places = source.getAttribute("position");
    const cells = new Map();
    for (let index = 0; index < whole.count; index++) {
      const key = `${Math.floor(places.getX(index) / patchSize)},${Math.floor(places.getZ(index) / patchSize)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(index);
    }
    const parts = Array.from(cells.values(), (members) => {
      const geometry = new BufferGeometry();
      Object.entries(source.attributes).forEach(([name, { array, itemSize }]) => {
        const values = new Float32Array(members.length * itemSize);
        members.forEach((from, to) => {
          for (let item = 0; item < itemSize; item++) values[to * itemSize + item] = array[from * itemSize + item];
        });
        geometry.setAttribute(name, new Float32BufferAttribute(values, itemSize));
      });
      geometry.computeBoundingSphere();
      const points = new Points(geometry, whole.points.material);
      points.frustumCulled = false;
      points.renderOrder = whole.points.renderOrder;
      const bounds = geometry.boundingSphere.clone();
      // Room for wind and the pointer's push.
      bounds.radius += 0.4;
      // The earth's cut face shows only while the ground is open.
      const buried = whole.kind === 10 && geometry.getAttribute("particleJoint").getX(0) > 0.4;
      return { points, count: members.length, kind: whole.kind, bounds, buried };
    });
    source.dispose();
    return parts;
  });
  const frustum = new Frustum();
  const viewProjection = new Matrix4();
  let detail = 1;
  const floorShare = () => Math.max(0.6, detail);

  return {
    clouds: patches,
    uniforms,
    /** Hides the patches and trees outside the view, and thins out those far away, where many
        particles would land on the same pixel anyway. */
    cull(camera) {
      camera.updateMatrixWorld();
      viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(viewProjection);
      // While particles are flying in or out, a patch's own place says nothing about where it shows.
      const settled = uniforms.uCanopyArrival.value >= 1;
      walk.cull(frustum, camera.position);
      for (const { points, count, kind, bounds, tree, buried } of patches) {
        if (!bounds || !points.visible) continue;
        if ((buried && uniforms.uSection.value === 0) || (settled && !frustum.intersectsSphere(bounds))) {
          points.visible = false;
          continue;
        }
        const distance = camera.position.distanceTo(bounds.center);
        // Trees keep full detail while they are the subject of the shot; the rest stay lighter.
        const share = tree
          ? Math.min(1, Math.max(0.3, 9 / distance)) * (kind === 4 ? 1 : 0.5 + 0.5 * Math.min(1, tree.uTreeLit.value * 2))
          : Math.min(1, Math.max(0.24, 4.5 / Math.max(0.1, distance - bounds.radius * 0.5)));
        // On slower computers the floor has fewer grains, each a little larger, so it stays as closed.
        // The leaves' loose grains are only a dusting on the crowns, until the canopy comes apart into them.
        const loose = kind === 1 && settled ? 0.25 : 1;
        points.geometry.setDrawRange(0, Math.ceil(count * share * loose * (kind === 10 ? floorShare() : detail)));
      }
    },
    /** The giants' carved wood, roots and leaves, in the order of clientGiants. */
    carved,
    /** The carved roots below the ground: one set under each giant, then the fungus joining the trees. */
    underground,
    /** The dim trees along the walk: their meshes and the material they share. */
    walk,
    /** Each giant's own uniforms. */
    trees,
    setDensity(factor) {
      detail = factor;
      uniforms.uFloorGrain.value = 1 / Math.sqrt(floorShare());
      patches.forEach(({ points, count, kind, bounds }) => {
        if (!bounds) points.geometry.setDrawRange(0, kind >= 20 && kind !== 22 ? count : Math.round(count * factor));
      });
    },
    dispose() {
      patches.forEach(({ points }) => {
        points.geometry.dispose();
        points.material.dispose();
      });
      for (const mesh of [...underground, ...walk.meshes, ...carved.flatMap(({ wood, roots, crown }) => [wood, roots, crown])]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      walk.texture.dispose();
    },
  };
}
