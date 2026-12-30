import {
  AddEquation, BufferGeometry, CustomBlending, Float32BufferAttribute, Group, Mesh, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera, PlaneGeometry, Points,
  Scene, ShaderMaterial, Vector2, WebGLRenderer, ZeroFactor,
} from "three";
import { lookAround, watchMouse } from "../look-around";
import { createPictureSize } from "../picture-size";
import { placeOnHill } from "./approach";
import { createTrail } from "./trail";
import { hillAt, hillEnd, paintHill, smooth, treeAhead } from "./hill";

// Draws the hill (hill.js) with mist behind it. The forest shows through from its own scene underneath,
// and nothing fades between the two: the mist breaks up into dots, and dots lift off the hill and fly on
// ahead, where the forest gathers out of them (glow-forest/gathering.js).

const noise = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
  }
  float drift(vec2 p) {
    float sum = 0.0, part = 0.5;
    for (int octave = 0; octave < 5; octave++) {
      sum += part * noise(p);
      p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;
      part *= 0.5;
    }
    return sum;
  }
`;

const mistFragment = `
  uniform float uTime;
  uniform float uBreak;
  uniform float uHeight;
  uniform vec2 uShape;
  uniform float uHorizon;
  varying vec2 vAt;
  ${noise}
  void main() {
    vec2 at = (vAt - vec2(0.5, uHorizon)) * uShape;
    vec2 sky = vec2(at.x * 1.5, at.y * 3.4);
    vec2 pull = vec2(drift(sky * 0.9 + uTime * 0.018), drift(sky * 0.8 - uTime * 0.013 + 4.0));
    float cloud = drift(sky + pull * 2.3 + vec2(uTime * 0.024, 0.0));
    // Brightest low over the hollow, fading to black overhead.
    float low = exp(-max(0.0, at.y) * 3.4) * exp(min(0.0, at.y) * 2.0);
    vec3 teal = vec3(0.007, 0.050, 0.062);
    vec3 blue = vec3(0.007, 0.027, 0.056);
    vec3 color = mix(blue, teal, smoothstep(0.25, 0.75, pull.x)) * (low * (0.45 + 1.1 * cloud) + 0.34 * smoothstep(0.42, 0.78, cloud) * exp(-max(0.0, at.y) * 1.1));
    // Bank by bank its light gathers into fine dots, and the haze between them clears. They drift on,
    // and go out one at a time. Each lies anywhere in its own cell, so no grid shows.
    float broken = clamp(smoothstep(0.0, 1.0, uBreak * 1.7 - 0.7 * cloud), 0.0, 1.0);
    float left = 1.0 - smoothstep(0.0, 0.7, broken);
    float dots = 0.0;
    if (broken > 0.0 && broken < 1.0) {
      vec2 grid = gl_FragCoord.xy / (uHeight * 0.0042) + vec2(uTime * 0.25, -uTime * 0.4) + 3.0 * pull;
      vec2 cell = floor(grid);
      for (int side = 0; side < 9; side++) {
        vec2 near = cell + vec2(float(side % 3) - 1.0, float(side / 3) - 1.0);
        float seed = hash(near);
        float off = length(near + vec2(seed, hash(near + 9.0)) - grid);
        float lives = 1.0 - smoothstep(0.55 + 0.35 * seed, 0.65 + 0.35 * seed, broken);
        dots += (1.0 - smoothstep(0.1, 0.42, off)) * (0.25 + 1.5 * seed * seed) * lives;
      }
      dots *= smoothstep(0.0, 0.6, broken);
    }
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
    gl_FragColor.rgb += (hash(gl_FragCoord.xy + floor(uTime * 12.0) * 17.0) - 0.5) * 0.014;
    gl_FragColor = vec4(max(gl_FragColor.rgb, 0.0) * (left + 1.6 * dots), left);
  }
`;

const beadVertex = `
  uniform float uTime;
  uniform float uHeight;
  uniform float uThin;
  uniform float uGo;
  attribute vec4 bead; // size, seed, brightness, how far the wind moves it (below 0: adrift)
  varying vec3 vLight;
  void main() {
    vec4 place = modelMatrix * vec4(position, 1.0);
    float wind = sin(uTime * 1.1 + place.x * 0.9 + place.z * 0.4) + 0.5 * sin(uTime * 2.3 + bead.y * 40.0);
    place.x += max(0.0, bead.w) * 0.13 * wind;
    if (bead.w < 0.0) place.xyz += 0.35 * vec3(sin(uTime * 0.13 + bead.y * 50.0), sin(uTime * 0.17 + bead.y * 90.0), 0.0);
    // Some lift off and fly on to the forest; those of the far ridges all do.
    vec3 chance = fract(sin(vec3(dot(position, vec3(127.1, 311.7, 74.7)), dot(position, vec3(269.5, 183.3, 246.1)), dot(position, vec3(113.5, 271.9, 124.6)))) * 43758.5453);
    bool ridge = position.z < -40.0;
    float gone = ridge || chance.x < 0.25 ? smoothstep(0.0, 0.32, uGo - 0.12 - (ridge ? 0.2 : 0.4) * chance.y) : 0.0;
    float turn = 6.283 * (chance.z + 0.7 * gone);
    place.xyz += gone * vec3((chance.z - 0.5) * 5.0, 1.5 + 5.0 * chance.y * chance.z, ridge ? 12.0 : -7.0 - 9.0 * chance.z)
      + sin(3.14159 * gone) * (0.4 + chance.z) * vec3(cos(turn), 0.7 * sin(turn), 0.0);
    vec4 view = viewMatrix * place;
    float away = -view.z;
    float size = bead.x * uHeight * projectionMatrix[1][1] * 0.5 / max(0.3, away);
    float shown = max(1.3, size);
    vec3 color = mix(vec3(0.020, 0.150, 0.215), vec3(0.11, 0.66, 0.84), clamp(bead.z * (0.7 + 0.4 * bead.y), 0.0, 1.1));
    color = mix(color, vec3(0.26, 0.42, 0.92) * (0.25 + 0.75 * bead.z), 0.55 * smoothstep(9.0, 24.0, away) * step(0.35, bead.y));
    color += vec3(0.17, 0.44, 0.47) * step(0.965, bead.y) * bead.z * (0.6 + 0.4 * sin(uTime * (0.8 + bead.y) + bead.y * 900.0));
    float mist = exp(-max(0.0, away - 5.0) * mix(0.115, 0.017, uThin));
    // Near the forest the land shines as the ground there does.
    color = mix(color, mix(vec3(0.16, 0.62, 0.80), vec3(0.26, 0.42, 0.92), 0.5 * smoothstep(6.0, 17.0, away)) * 1.25, (ridge ? 0.0 : 0.85) * uThin);
    vLight = color * bead.z * 1.5 * (0.75 + 0.25 * sin(uTime * (0.6 + bead.y * 1.8) + bead.y * 60.0)) * min(1.0, 0.3 + size / shown)
      * mist * mix(0.62, 1.0, uThin) * smoothstep(0.4, 1.4, away) * (1.0 - smoothstep(0.7, 1.0, gone));
    gl_PointSize = min(shown, uHeight * 0.012);
    gl_Position = projectionMatrix * view;
  }
`;
const beadFragment = `
  varying vec3 vLight;
  void main() {
    gl_FragColor = vec4(vLight * (1.0 - smoothstep(0.1, 0.5, length(gl_PointCoord - 0.5))), 1.0);
    #include <colorspace_fragment>
  }
`;

// The leaves, shaded as those of the forest are (glow-forest/trees.js). Behind each leaf is a dark dot,
// so that the ones in front stand clear of those behind.
const leafVertex = (dark) => `
  uniform float uTime;
  uniform float uHeight;
  uniform float uThin;
  attribute vec2 grain; // light, seed
  varying vec3 vLight;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    float seed = grain.y;
    world.x += sin(uTime * 0.5 + world.x * 0.12 + world.z * 0.09) * 0.03 + sin(uTime * 1.3 + world.y * 1.7 + world.z) * 0.02;
    world.y += sin(uTime * 1.0 + world.x * 1.3) * 0.02;
    vec4 view = viewMatrix * world;
    float away = -view.z;
    float pixel = uHeight * projectionMatrix[1][1] * 0.5 / max(0.4, away);
    ${dark ? `
    vLight = vec3(0.0);
    view.z -= 0.35;
    gl_PointSize = clamp(0.026 * (0.8 + 0.4 * seed) * pixel, 1.6, uHeight * 0.03);
    ` : `
    float light = 1.35 * pow(grain.x, 1.7);
    vec3 color = mix(vec3(0.020, 0.150, 0.215), vec3(0.11, 0.66, 0.84), clamp(light * (0.7 + 0.4 * seed), 0.0, 1.15));
    color += vec3(0.17, 0.44, 0.47) * step(0.965, seed) * light * (0.6 + 0.4 * sin(uTime * (0.8 + seed) + seed * 900.0));
    float size = 0.0135 * pixel;
    float shown = clamp(size, 1.6, uHeight * 0.010);
    vLight = color * mix(0.72, 1.0, uThin) * min(1.0, 0.25 + 0.75 * size / shown) * smoothstep(0.4, 1.4, away);
    gl_PointSize = shown;
    `}
    gl_Position = projectionMatrix * view;
  }
`;
const shadeFragment = "void main() { if (length(gl_PointCoord - 0.5) > 0.5) discard; gl_FragColor = vec4(0.0, 0.0, 0.0, 0.55); }";
const leafFragment = `
  varying vec3 vLight;
  void main() {
    gl_FragColor = vec4(vLight * (1.0 - smoothstep(0.08, 0.5, length(gl_PointCoord - 0.5))), 1.0);
    #include <colorspace_fragment>
  }
`;

// The wood of the tree: black, with ridged bark that catches a little light at its edges.
const woodVertex = `
  attribute vec3 bark; // round the limb, along it, and how thick it is
  varying vec3 vBark;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vBark = bark;
    vNormal = normalMatrix * normal;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vView = view.xyz;
    gl_Position = projectionMatrix * view;
  }
`;
const woodFragment = `
  uniform float uThin;
  varying vec3 vBark;
  varying vec3 vNormal;
  varying vec3 vView;
  ${noise}
  void main() {
    // Long ridges that split and join, crossed by cracks. Read round a circle, so there is no seam.
    vec2 round = vec2(cos(vBark.x), sin(vBark.x)) * (1.5 + vBark.z * 16.0);
    float warp = noise(vec2(vBark.y * 2.2, round.x + round.y * 1.7));
    float ridges = noise(vec2(round.x * 1.6 + warp * 1.6, vBark.y * 2.4 + round.y * 1.6));
    float fine = noise(vec2(round.x * 4.0 + round.y * 5.0 + warp * 2.0, vBark.y * 13.0));
    float raised = smoothstep(0.38, 0.72, ridges) * (0.55 + 0.45 * fine);
    vec3 normal = normalize(vNormal);
    float edge = 1.0 - max(0.0, dot(normal, normalize(-vView)));
    float lit = max(0.0, dot(normal, normalize(vec3(0.55, 0.65, 0.35))));
    float strength = raised * (0.10 + 0.75 * lit) + 0.5 * edge * edge * (0.35 + 0.65 * fine);
    vec3 color = mix(vec3(0.010, 0.075, 0.105), vec3(0.030, 0.200, 0.230), raised) * 0.6 * strength * smoothstep(0.0, 0.05, vBark.z) * mix(0.65, 1.0, uThin);
    float left = mix(0.90, 0.98, uThin);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb * left, left);
  }
`;

/** Draws the hill on a canvas, and its tree on another, `front`, so that the words can stand between the two. */
export function* createHillView(canvas, front) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  const small = window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;
  const painting = yield* paintHill(small ? 0.5 : 1);
  const uniforms = {
    uTime: { value: 0 },
    uHeight: { value: 900 },
    uThin: { value: 0 }, // how thin the mist is, 0 to 1
    uBreak: { value: 0 }, // how far it has broken up into dots
    uGo: { value: 0 },
    uShape: { value: new Vector2(1, 1) },
    uHorizon: { value: 0.42 },
  };
  const scene = new Scene();
  const camera = new PerspectiveCamera(54, 1, 0.1, 160);
  const over = { blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, transparent: true };

  const sky = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms, fragmentShader: mistFragment, ...over, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -3;

  // The land is black, and hides what lies behind it.
  const solid = new ShaderMaterial({
    uniforms, ...over, depthWrite: true,
    vertexShader: "varying float vAway; void main() { vec4 view = modelViewMatrix * vec4(position, 1.0); vAway = -view.z; gl_Position = projectionMatrix * view; }",
    fragmentShader: `
      uniform float uThin;
          varying float vAway;
      void main() {
        gl_FragColor = vec4(0.0, 0.0, 0.0, mix(0.94 * exp(-max(0.0, vAway - 7.0) * 0.16), 1.0, smoothstep(0.0, 0.7, uThin)));
      }
    `,
  });
  const land = new PlaneGeometry(120, hillEnd + 1, 160, 60);
  land.rotateX(-Math.PI / 2);
  land.translate(0, 0, (1 - hillEnd) / 2);
  const places = land.getAttribute("position");
  for (let index = 0; index < places.count; index++) places.setY(index, hillAt(places.getX(index), -places.getZ(index)) - 0.03);
  const earth = new Mesh(land, solid);
  earth.renderOrder = -2;

  // Light only adds to the picture, and leaves what the mist covers as it is.
  const glowing = {
    transparent: true, depthWrite: false,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
  };
  const beads = new ShaderMaterial({ uniforms, vertexShader: beadVertex, fragmentShader: beadFragment, ...glowing });
  const points = ({ position, bead }) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
    geometry.setAttribute("bead", new Float32BufferAttribute(bead, 4));
    const mesh = new Points(geometry, beads);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    return mesh;
  };
  const woodGeometry = new BufferGeometry();
  woodGeometry.setAttribute("position", new Float32BufferAttribute(painting.tree.wood.position, 3));
  woodGeometry.setAttribute("normal", new Float32BufferAttribute(painting.tree.wood.normal, 3));
  woodGeometry.setAttribute("bark", new Float32BufferAttribute(painting.tree.wood.bark, 3));
  woodGeometry.setIndex(painting.tree.wood.index);
  // First only its depth, so that limbs never show through one another.
  const woodDepth = new Mesh(woodGeometry, new ShaderMaterial({ vertexShader: woodVertex, fragmentShader: "void main() { gl_FragColor = vec4(0.0); }", colorWrite: false, transparent: true }));
  const wood = new Mesh(woodGeometry, new ShaderMaterial({ uniforms, vertexShader: woodVertex, fragmentShader: woodFragment, ...over, depthWrite: false }));
  woodDepth.renderOrder = -1;
  const foliage = ({ position, grain }, material, order) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
    geometry.setAttribute("grain", new Float32BufferAttribute(grain, 2));
    const mesh = new Points(geometry, material);
    mesh.renderOrder = order;
    return mesh;
  };
  const shade = new ShaderMaterial({ uniforms, vertexShader: leafVertex(true), fragmentShader: shadeFragment, ...over, depthWrite: true });
  const leaf = new ShaderMaterial({ uniforms, vertexShader: leafVertex(false), fragmentShader: leafFragment, ...glowing });
  const tree = new Group();
  tree.scale.setScalar(0.82);
  tree.add(woodDepth, wood, points(painting.tree.dots), foliage(painting.tree.shade, shade, 1), foliage(painting.tree.leaves, leaf, 2));
  const rest = new Group();
  yield;
  const trail = createTrail({ uTime: uniforms.uTime, uHeight: uniforms.uHeight, density: small ? 0.6 : 1 });
  rest.add(sky, trail.points, ...[painting.ground, painting.ridges, painting.motes].map(points));
  scene.add(earth, tree, rest);
  yield renderer.compileAsync(scene, camera);
  const inFront = front.getContext("2d");

  const picture = createPictureSize(small ? 1.2 : 1.5, 2.1e6);
  const stopWatching = watchMouse();
  let [width, height] = [0, 0];
  const size = () => {
    const ratio = picture.ratio(width, height);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    [front.width, front.height] = [canvas.width, canvas.height];
    uniforms.uHeight.value = height * ratio;
  };
  return {
    resize() {
      [width, height] = [canvas.clientWidth, canvas.clientHeight];
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.fov = camera.aspect < 1 ? 66 : 54; // as in the forest
      camera.updateProjectionMatrix();
      uniforms.uShape.value.set(Math.max(0.7, camera.aspect), 1);
      // The tree stands to the left, just clear of the title, whose first letters say "AI", and still in a narrow picture.
      const x = -(camera.aspect > 1 ? Math.min(11.6, 5.2 + 3 * camera.aspect) : Math.max(3.3, treeAhead * 0.45 * camera.aspect));
      tree.position.set(x, hillAt(x, treeAhead), -treeAhead);
      size();
    },
    /** `opened`, 0 to 1, is how far the picture has come in from behind the preloader. */
    draw(time, go, opened) {
      if (!width || !height) return;
      uniforms.uTime.value = time;
      uniforms.uThin.value = smooth(0.03, 0.95, go);
      uniforms.uBreak.value = smooth(0.1, 0.55, go);
      uniforms.uGo.value = go;
      const ahead = placeOnHill(camera, go, time);
      trail.update(go);
      // It glides the last steps up to its place while the preloader clears.
      const back = (1 - opened) ** 3 * (1 - smooth(0, 0.12, go));
      camera.position.z += 2.6 * back;
      camera.position.y += 0.45 * back;
      lookAround(camera);
      const near = ahead < treeAhead + 3;
      if (near || !front.hidden) inFront.clearRect(0, 0, front.width, front.height);
      front.hidden = !near;
      if (near) {
        // The tree alone, cut off where the land rises before it; then all the rest without it.
        [tree.visible, rest.visible, solid.colorWrite] = [true, false, false];
        renderer.render(scene, camera);
        inFront.drawImage(canvas, 0, 0);
      }
      [tree.visible, rest.visible, solid.colorWrite] = [false, true, true];
      renderer.render(scene, camera);
    },
    /** Takes each frame's length in milliseconds, and draws smaller on a computer that can't keep up. */
    pace(duration) { if (picture.tooSlow(duration)) size(); },
    dispose() {
      stopWatching();
      scene.traverse((part) => part.geometry?.dispose());
      for (const material of [sky.material, trail.points.material, solid, beads, shade, leaf, woodDepth.material, wood.material]) material.dispose();
      renderer.dispose();
    },
  };
}
