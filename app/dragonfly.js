import {
  BufferGeometry, CatmullRomCurve3, DoubleSide, Float32BufferAttribute, Group, Matrix4, Mesh, ShaderMaterial, SphereGeometry, TubeGeometry, Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// A dragonfly with glowing blue wings and a golden body, weaving low over the lake. The camera
// follows it a little way; then it veers up and off to the right, close past the camera and out of
// the picture, and the way into the forest is open. It is built seen from its back: head up (y),
// wings along x, its back toward z.

const wingVertex = `
  uniform float uBeat;
  uniform float uFlap;
  attribute vec3 wing; // along, across, which pair
  varying vec3 vWing;
  varying vec2 vPlace;
  void main() {
    vWing = wing;
    vec3 p = position;
    vPlace = p.xy;
    // Hinged at the body, bending a little toward the tips; the two pairs beat out of step.
    float angle = 0.10 + sin(uBeat + wing.z * 1.9) * uFlap;
    angle *= 0.75 + 0.25 * wing.x;
    float side = sign(p.x);
    float reach = abs(p.x);
    p.x = side * reach * cos(angle);
    p.z += reach * sin(angle);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const wingFragment = `
  uniform float uTime;
  varying vec3 vWing;
  varying vec2 vPlace;
  vec2 hash2(vec2 p) {
    return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
  }
  // Distance to the nearest wall between cells: the fine net of veins.
  float net(vec2 x) {
    vec2 n = floor(x);
    vec2 f = fract(x);
    vec2 nearest = vec2(0.0);
    float best = 8.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 r = g + 0.15 + 0.7 * hash2(n + g) - f;
      float d = dot(r, r);
      if (d < best) { best = d; nearest = r; }
    }
    float wall = 8.0;
    for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 r = g + 0.15 + 0.7 * hash2(n + g) - f;
      vec2 gap = r - nearest;
      if (dot(gap, gap) > 0.0001) wall = min(wall, dot(0.5 * (nearest + r), normalize(gap)));
    }
    return wall;
  }
  void main() {
    float along = vWing.x;
    float across = vWing.y;
    // Long veins fan out from the root; small cells fill the space between, finest at the rear edge.
    float cells = net(vPlace * vec2(27.0, 38.0) + vWing.z * 9.0);
    float softness = fwidth(cells) * 1.2 + 0.015;
    float veins = 1.0 - smoothstep(0.03, 0.03 + softness, cells);
    float fan = abs(fract(across * 4.2 - 0.12 * sin(along * 5.0) + 0.5) - 0.5);
    float ribs = (1.0 - smoothstep(0.02, 0.02 + fwidth(fan) * 1.4 + 0.012, fan)) * (1.0 - smoothstep(0.55, 0.95, along)) * step(across, 0.72);
    float front = 1.0 - smoothstep(0.0, 0.13, across);
    // White-hot blue at the root and the leading edge, sinking to clear, dark teal at the tips.
    float glow = clamp(exp(-along * 3.4) * 1.25 + front * 0.6 * (1.0 - along * 0.35), 0.0, 1.35);
    vec3 color = mix(vec3(0.004, 0.055, 0.11), vec3(0.015, 0.27, 0.72), smoothstep(0.02, 0.5, glow + 0.12 * (1.0 - along)));
    color = mix(color, vec3(0.20, 0.72, 0.95), smoothstep(0.4, 1.05, glow));
    color = mix(color, vec3(0.75, 0.95, 0.82), smoothstep(0.93, 1.3, glow) * 0.8);
    // Specks of light scattered over the membrane.
    vec2 spot = vPlace * 30.0;
    vec2 pick = hash2(floor(spot));
    float speck = step(pick.x, 0.24) * (1.0 - smoothstep(0.05, 0.36, length(fract(spot) - 0.3 - pick.yx * 0.4)));
    color += vec3(0.03, 0.34, 0.62) * speck * (0.4 + 0.6 * pick.y);
    color *= 1.0 - 0.72 * max(veins * 0.85, ribs);
    // A bright blue rim, violet toward the tip, and the dark cell near the end of the front edge.
    float rim = max(1.0 - smoothstep(0.0, 0.035, across), max(smoothstep(0.965, 1.0, across), smoothstep(0.982, 1.0, along)));
    color = mix(color, mix(vec3(0.03, 0.42, 1.0), vec3(0.06, 0.09, 0.9), along), rim * 0.85);
    color *= 1.0 - 0.85 * front * smoothstep(0.80, 0.815, along) * (1.0 - smoothstep(0.88, 0.895, along)) * step(0.02, across);
    color *= 1.0 + 0.06 * sin(uTime * 1.7);
    gl_FragColor = vec4(color, mix(0.96, 0.66, smoothstep(0.1, 0.8, along)));
    #include <colorspace_fragment>
  }
`;

const bodyVertex = `
  attribute float zone;
  varying float vZone;
  varying vec3 vLocal;
  varying vec3 vNormal;
  void main() {
    vZone = zone;
    vLocal = position;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const bodyFragment = `
  varying float vZone; // 0 abdomen, 1 thorax, 2 eyes, 3 face
  varying vec3 vLocal;
  varying vec3 vNormal;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  void main() {
    vec3 n = normalize(vNormal);
    float light = 0.22 + 0.78 * clamp(dot(n, normalize(vec3(-0.25, 0.45, 0.85))), 0.0, 1.0);
    float grain = noise(vLocal.xy * 90.0);
    vec3 color;
    if (vZone < 0.5) {
      // Golden rings, each with a dark join and a pair of dark marks that grow toward the tail.
      float ring = fract((-vLocal.y - 0.10) / 0.0855);
      float tail = smoothstep(-0.45, -0.85, vLocal.y);
      color = mix(vec3(0.72, 0.30, 0.045), vec3(0.95, 0.52, 0.10), grain);
      color *= 1.0 - 0.88 * (1.0 - smoothstep(0.0, 0.07, min(ring, 1.0 - ring)));
      float mark = 1.0 - smoothstep(0.006, 0.010, abs(abs(vLocal.x) - 0.021 + tail * 0.014));
      color *= 1.0 - 0.9 * mark * smoothstep(0.35 - tail * 0.2, 0.5, ring) * step(ring, 0.93);
      color = mix(color, vec3(0.25, 0.08, 0.04), smoothstep(-0.86, -0.9, vLocal.y));
    } else if (vZone < 1.5) {
      float plates = noise(vLocal.xy * vec2(34.0, 26.0));
      color = mix(vec3(0.24, 0.085, 0.02), vec3(0.66, 0.40, 0.10), plates);
      color = mix(color, vec3(0.35, 0.62, 0.66), smoothstep(0.62, 0.78, noise(vLocal.xy * 27.0 + 8.0)) * 0.8);
      color *= 1.0 - 0.85 * smoothstep(0.42, 0.5, plates) * (1.0 - smoothstep(0.5, 0.58, plates));
    } else if (vZone < 2.5) {
      // Compound eyes: a fine grid of blue facets.
      vec2 facet = fract(vLocal.xy * 150.0) - 0.5;
      color = vec3(0.025, 0.15, 0.62) * (0.65 + 0.8 * (1.0 - smoothstep(0.1, 0.45, length(facet))));
      color += vec3(0.12, 0.45, 0.9) * pow(max(0.0, dot(n, normalize(vec3(-0.3, 0.5, 0.8)))), 9.0) * 0.6;
    } else {
      color = mix(vec3(0.09, 0.32, 0.36), vec3(0.72, 0.52, 0.16), step(0.5, grain));
    }
    float rim = pow(max(0.0, 1.0 - abs(n.z)), 3.0);
    gl_FragColor = vec4(color * light + vec3(0.02, 0.07, 0.3) * rim * 0.5, 1.0);
    #include <colorspace_fragment>
  }
`;

const ease = (from, to, value) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

function wingsGeometry() {
  const position = [];
  const wing = [];
  const index = [];
  const steps = 46;
  const rows = 12;
  // Front pair, then the broader hind pair, each given by its root, tip and width along the way.
  const pairs = [
    { root: [0.045, 0.055], tip: [1.0, 0.15], width: (u) => 0.045 + 0.185 * ease(0, 0.62, u), bow: 0.035 },
    { root: [0.05, -0.05], tip: [0.99, -0.13], width: (u) => 0.07 + 0.24 * ease(0, 0.24, u) - 0.09 * ease(0.35, 1, u), bow: 0.05 },
  ];
  pairs.forEach(({ root, tip, width, bow }, pair) => {
    for (const side of [-1, 1]) {
      const first = position.length / 3;
      for (let step = 0; step <= steps; step++) {
        const u = step / steps;
        const x = root[0] + (tip[0] - root[0]) * u;
        // The end closes in a rounded tip.
        const close = u > 0.8 ? Math.sqrt(Math.max(0, 1 - ((u - 0.8) / 0.2) ** 2)) : 1;
        const wide = width(u) * close;
        const lead = root[1] + (tip[1] - root[1]) * u + Math.sin(u * Math.PI) * bow - width(u) * (1 - close) * 0.35;
        for (let row = 0; row <= rows; row++) {
          position.push(side * x, lead - wide * row / rows, 0.02 - pair * 0.012);
          wing.push(u, row / rows, pair);
          if (step === steps || row === rows) continue;
          const here = first + step * (rows + 1) + row;
          index.push(here, here + 1, here + rows + 1, here + 1, here + rows + 2, here + rows + 1);
        }
      }
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("wing", new Float32BufferAttribute(wing, 3));
  geometry.setIndex(index);
  return geometry;
}

const zoned = (geometry, zone) => {
  geometry.deleteAttribute("uv");
  geometry.setAttribute("zone", new Float32BufferAttribute(new Float32Array(geometry.getAttribute("position").count).fill(zone), 1));
  return geometry;
};
const ball = (x, y, z, rx, ry, rz, zone) => {
  const geometry = new SphereGeometry(1, 24, 18);
  geometry.scale(rx, ry, rz);
  geometry.translate(x, y, z);
  geometry.computeVertexNormals();
  return zoned(geometry, zone);
};

function bodyGeometry() {
  // The abdomen: a slim tube that narrows at the waist and swells a little toward the tail.
  const spine = new CatmullRomCurve3([new Vector3(0, -0.08, 0), new Vector3(0, -0.35, 0.012), new Vector3(0, -0.65, 0.01), new Vector3(0, -0.9, -0.015)]);
  const abdomen = new TubeGeometry(spine, 72, 1, 14);
  const place = abdomen.getAttribute("position");
  const middle = new Vector3();
  for (let ring = 0; ring <= 72; ring++) {
    const t = ring / 72;
    spine.getPointAt(t, middle);
    const thick = (0.046 - 0.018 * ease(0, 0.3, t) + 0.017 * ease(0.45, 0.8, t) - 0.026 * ease(0.86, 1, t)) * (1 + 0.05 * Math.cos((0.82 * t / 0.0855) * Math.PI * 2));
    for (let side = 0; side <= 14; side++) {
      const at = ring * 15 + side;
      place.setXYZ(at, middle.x + (place.getX(at) - middle.x) * thick, middle.y + (place.getY(at) - middle.y) * thick, middle.z + (place.getZ(at) - middle.z) * thick);
    }
  }
  abdomen.computeVertexNormals();
  return mergeGeometries([
    zoned(abdomen, 0), ball(0, 0.02, 0, 0.066, 0.125, 0.062, 1), ball(0, 0.125, 0, 0.05, 0.05, 0.045, 1),
    ball(-0.041, 0.222, 0.012, 0.06, 0.05, 0.052, 2), ball(0.041, 0.222, 0.012, 0.06, 0.05, 0.052, 2),
    ball(0, 0.178, 0.01, 0.058, 0.034, 0.04, 3), ball(0, 0.262, 0.01, 0.034, 0.024, 0.03, 3),
    ball(-0.012, -0.915, -0.016, 0.005, 0.034, 0.005, 1), ball(0.012, -0.915, -0.016, 0.005, 0.034, 0.005, 1),
  ]);
}

/** Call `update` each frame with the scene's time and how far along the lake (z) the camera is. */
export function createDragonfly(time) {
  const beat = { value: 0 };
  const wings = new Mesh(wingsGeometry(), new ShaderMaterial({
    vertexShader: wingVertex, fragmentShader: wingFragment, side: DoubleSide, transparent: true, depthWrite: false,
    uniforms: { uBeat: beat, uFlap: { value: 0.5 }, uTime: time },
  }));
  const body = new Mesh(bodyGeometry(), new ShaderMaterial({ vertexShader: bodyVertex, fragmentShader: bodyFragment, side: DoubleSide }));
  const group = new Group();
  group.add(body, wings);
  // Drawn after the shore's particles, so the clear wings lie over everything behind them.
  body.renderOrder = 20;
  wings.renderOrder = 21;
  wings.frustumCulled = body.frustumCulled = false;

  // How far it has gone on its way out of the picture (0-1), for a camera at `from`.
  const leaving = (from) => ease(-10, 27, -from);
  // It weaves slowly from side to side, up and down, nearer and farther, both on its own and with every
  // metre of the crossing. Leaving, the weave gives way to one long curve up past the camera.
  const flight = (seconds, from, at) => {
    const gone = leaving(from);
    const weave = 1 - gone;
    at.set(
      (Math.sin(seconds * 0.24) * 1.8 + Math.sin(from * 0.13) * 1.3 + Math.sin(seconds * 0.53 + 1) * 0.22) * weave + 6.5 * gone * gone,
      1.95 + (Math.sin(seconds * 0.36 + 0.6) * 0.3 + Math.sin(from * 0.19) * 0.2) * weave + 2.4 * gone * gone,
      from - 7.5 + Math.sin(seconds * 0.31) * 0.8 * weave + 9 * gone,
    );
  };
  const next = new Vector3();
  const heading = new Vector3();
  const back = new Vector3();
  const side = new Vector3();
  const basis = new Matrix4();
  return {
    group,
    position: group.position,
    update(seconds, from) {
      const gone = leaving(from);
      flight(seconds, from, group.position);
      flight(seconds + 0.15, from - 0.3, next);
      // Its head leads toward the far shore and it banks into each turn, seen from behind and a
      // little above; on the way out it leans hard into the curve.
      const turn = Math.max(-1, Math.min(1, (next.x - group.position.x) * 3.2)) * (1 - gone) + Math.min(1, gone * 2.2);
      heading.set(turn * 0.8, 0.7 + (next.y - group.position.y), -1).normalize();
      back.set(turn * 0.45, 1, 0.55);
      side.crossVectors(heading, back).normalize();
      back.crossVectors(side, heading).normalize();
      group.quaternion.setFromRotationMatrix(basis.makeBasis(side, heading, back));
      group.visible = gone < 0.98;
      beat.value = seconds * 41;
    },
  };
}
