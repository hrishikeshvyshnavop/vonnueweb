"use client";

import { useEffect, useRef } from "react";
import {
  BackSide, BufferGeometry, Color, Float32BufferAttribute, Frustum, Group, HalfFloatType, MathUtils, Matrix4, Mesh, PerspectiveCamera, Plane,
  PlaneGeometry, Points, Scene, ShaderMaterial, SphereGeometry, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget,
} from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { forestRandom } from "./forest-geometry";
import { jewelChunk, sparkChunk } from "./sparkles";
import { afterMount } from "./after-mount";
import { lookAround, watchMouse } from "./look-around";
import { createPictureSize } from "./picture-size";
import { createDragonfly } from "./dragonfly";
import { createPaintedShore } from "./lake-painting";
import { createStandingTrees, forestHaze } from "./standing-trees";
import { horizon, skyTop, skyVertex, skyFragment, skyClock, forestFrom, lakeEnd, lakeEye, lakeGaze, lakeView, handoverFov, skyDarkness, darkenSky } from "./night-sky";

// The opening: a still lake at night, mirroring a row of great carved trees, one of them full of
// coloured light and the rest dim. A dragonfly leads the way over the water, then flies off, and
// the camera glides on between the trees on the shore into the forest that stands behind them.

const waterVertex = `
  varying vec3 vWorld;
  varying vec4 vClip;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vClip = projectionMatrix * viewMatrix * world;
    gl_Position = vClip;
  }
`;

const waterFragment = `
  uniform float uTime;
  uniform vec3 uCamera;
  uniform float uGalaxy;
  uniform sampler2D uMirror;
  varying vec3 vWorld;
  varying vec4 vClip;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  void main() {
    vec2 at = vClip.xy / vClip.w * 0.5 + 0.5;
    float reach = length(vWorld - uCamera);
    // Barely a breath of wind: the mirror trembles, a little more close by.
    float near = 1.0 / (1.0 + reach * 0.12);
    float tremble = noise(vWorld.xz * vec2(0.9, 3.2) + vec2(uTime * 0.12, uTime * 0.3)) - 0.5;
    float fine = noise(vWorld.xz * vec2(2.4, 11.0) - vec2(uTime * 0.2, 0.0)) - 0.5;
    vec2 bend = vec2(tremble * 0.0036 + fine * 0.0012, tremble * 0.005) * (0.25 + near * 1.2);
    vec3 mirror = texture2D(uMirror, vec2(at.x, 1.0 - at.y) + bend).rgb;
    // What it mirrors comes back a little darker and bluer.
    vec3 color = mirror * vec3(0.74, 0.80, 0.98) + vec3(0.0012, 0.004, 0.018) * uGalaxy;
    // Stippled, like everything here.
    color *= 0.86 + 0.28 * hash(floor(gl_FragCoord.xy * 0.5));
    // An ember line and a green reflection lie along the far bank.
    float bank = smoothstep(-43.5, -47.0, vWorld.z) * step(0.62, noise(vec2(vWorld.x * 0.7, vWorld.z * 7.0)));
    color += vec3(0.30, 0.13, 0.03) * bank * (1.0 - smoothstep(-47.5, -49.0, vWorld.z)) * 0.55;
    // The lake ends at the far shore; past it the forest shows through.
    gl_FragColor = vec4(color, smoothstep(-57.0, -51.0, vWorld.z));
    #include <colorspace_fragment>
  }
`;

// The grains of the forest floor: the same fine moonlit dust as the trail's ground.
const particleTreeVertex = `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uHeight;
  attribute float tone;
  attribute float leaf;
  attribute float seed;
  varying float vTone;
  varying float vLeaf;
  varying float vNear;
  varying vec4 vSpark;
  ${jewelChunk}
  void main() {
    vTone = tone;
    vLeaf = leaf;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * view;
    // Too fine to see from across the water, they come out as the camera nears them.
    vNear = 1.0 - smoothstep(9.0, 24.0, -view.z);
    float size = mix(0.014, 0.026, leaf) * (0.7 + seed * 0.6);
    gl_PointSize = clamp(size * uHeight * projectionMatrix[1][1] * 0.5 / max(0.5, -view.z), 0.72, 4.25 * uPixelRatio);
    vSpark = vec4(0.0);
    if (fract(seed * 97.31) < 0.006) {
      float star = step(fract(seed * 211.3), 0.16);
      vSpark = vec4(jewel(hueField(position * 0.12) + (fract(seed * 53.7) - 0.5) * 0.5), twinkle(seed, uTime));
      gl_PointSize = mix(2.8, 10.0, star) * (0.7 + 0.6 * fract(seed * 19.1)) * uPixelRatio;
    }
  }
`;

const particleTreeFragment = `
  uniform vec3 uHorizon;
  uniform float uHaze;
  varying float vTone;
  varying float vLeaf;
  varying float vNear;
  varying vec4 vSpark;
  ${sparkChunk}
  void main() {
    if (vNear < 0.01) discard;
    if (vSpark.a > 0.0) {
      vec4 star = spark(gl_PointCoord - 0.5, vSpark.rgb, vSpark.a);
      gl_FragColor = vec4(star.rgb, star.a * vNear);
      #include <colorspace_fragment>
      return;
    }
    float radius = length(gl_PointCoord - 0.5);
    if (radius > 0.48) discard;
    vec3 color = mix(vec3(0.38, 0.48, 0.67), vec3(0.34, 0.44, 0.62) * (0.7 + 0.6 * vTone), vLeaf);
    color = mix(color, uHorizon, uHaze) * 0.5;
    gl_FragColor = vec4(color, (1.0 - smoothstep(0.15, 0.48, radius)) * (0.92 - uHaze * 0.4) * vNear);
    #include <colorspace_fragment>
  }
`;

// The bank: grass laid on in small strokes, dark under the trees, with an ember glow at the waterline.
const landVertex = `
  varying vec3 vWorld;
  varying vec3 vNormal;
  void main() {
    vec4 local = vec4(position, 1.0);
    vec3 normalLocal = normal;
    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
      normalLocal = mat3(instanceMatrix) * normalLocal;
    #endif
    vec4 world = modelMatrix * local;
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normalLocal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
const landFragment = `
  uniform float uDark;
  varying vec3 vWorld;
  varying vec3 vNormal;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  void main() {
    // Past the trees the bank ends, and the forest's own floor takes over in the dark.
    if (uDark >= 1.0 && vWorld.z < -59.0) discard;
    float strokes = noise(vWorld.xz * vec2(9.0, 4.0)) * 0.6 + noise(vWorld.xz * vec2(23.0, 9.0)) * 0.4;
    float open = smoothstep(-56.0, -49.0, vWorld.z);
    vec3 grass = mix(vec3(0.002, 0.005, 0.005), vec3(0.055, 0.085, 0.030), open) * (0.35 + 1.1 * strokes);
    float brim = 1.0 - smoothstep(0.02, 0.2, vWorld.y);
    grass += vec3(0.28, 0.115, 0.03) * brim * smoothstep(0.5, 0.75, strokes) * open;
    grass *= 1.0 - uDark * smoothstep(-55.5, -58.5, vWorld.z);
    gl_FragColor = vec4(grass, 1.0);
    #include <colorspace_fragment>
  }
`;

function shoreLine(x) {
  return -47 - 1.6 * Math.sin(x * 0.21) - 0.9 * Math.sin(x * 0.67 + 1.3) - 0.5 * Math.sin(x * 1.9 + 0.4);
}
function bankHeight(x, z) {
  const back = shoreLine(x) - z;
  // A low lip at the water, a steeper step up a metre or two in, then rolling forest floor.
  const lip = Math.min(1, Math.max(0, back / 1.2));
  const stepAt = 1.4 + 1.1 * Math.sin(x * 0.13 + 2.0);
  const step = 1 / (1 + Math.exp(-(back - stepAt) * 2.4));
  const tall = 0.55 + 0.35 * Math.sin(x * 0.07 + 0.8) + 0.2 * Math.sin(x * 0.29);
  const roll = 0.18 * Math.sin(x * 0.31 + z * 0.17) + 0.1 * Math.sin(x * 1.7 - z * 0.9) + 0.05 * Math.sin(x * 4.3 + z * 3.1);
  return -0.32 + lip * 0.18 + step * (tall + roll);
}

// How far along its way over the lake the camera is. It slows to a stroll as it reaches the trail.
const travelAt = (lake) => lake * lake * (3 - 2 * lake) * 0.55 + (lake + lake * lake - lake * lake * lake) * 0.45;
// How far it has come when the forest is first drawn behind the shore , for the dolly zoom.
const handoverTravel = travelAt(forestFrom);
// Smootherstep: eases in and out with no sudden change of speed at either end.
const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);

const smooth = (edge0, edge1, value) => {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

/** @param {{ onReady: () => void }} props */
export default function LakeScene({ onReady }) {
  const wrapper = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => afterMount(() => {
    const canvas = canvasRef.current;
    const layer = wrapper.current;
    const viewport = layer?.closest(".forest-journey__viewport");
    if (!canvas || !layer || !viewport) return;

    let renderer;
    try {
      renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "default" });
      renderer.setClearColor(0x000000, 0);
    } catch {
      layer.style.display = "none";
      onReady();
      return;
    }
    const mobile = window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;
    const picture = createPictureSize(mobile ? 1.15 : 1.5);

    const scene = new Scene();
    const camera = new PerspectiveCamera(42, 1, 0.1, 900);
    let baseFov = 42;
    const time = { value: 0 };
    // The sky runs on the page-wide sky clock, so the forest's sky matches it star for star.
    const skyTime = { value: skyClock() };

    const skyMaterial = new ShaderMaterial({
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      side: BackSide,
      depthWrite: false,
      uniforms: { uTime: skyTime, uSky: { value: skyTop.clone() }, uHorizon: { value: horizon.clone() }, uGalaxy: { value: 1 } },
    });
    const sky = new Mesh(new SphereGeometry(600, 32, 16), skyMaterial);
    scene.add(sky);

    const pixelRatioUniform = { value: 1 };
    // The woods and land behind the shore sink into the dark, where the forest is waiting.
    const dark = { value: 0 };
    const viewHeight = { value: 900 };
    const treeHaze = new Color("#0a1430");
    const shore = createPaintedShore({
      mobile, ground: bankHeight, shoreLine,
      shared: { time, pixelRatio: pixelRatioUniform, height: viewHeight, dark },
    });
    scene.add(shore.group);
    // The forest itself, seen between the trees on the shore.
    const forest = createStandingTrees(mobile ? 0.4 : 1);
    const woods = new Group();
    woods.position.z = lakeEnd.z;
    woods.add(...forest.meshes);
    // Drawn after the shore, which hides most of them.
    forest.meshes.forEach((mesh) => { mesh.renderOrder += 4.5; });
    scene.add(woods);
    const woodsFrustum = new Frustum();
    const woodsView = new Matrix4();
    const woodsEye = new Vector3();
    const dragonfly = createDragonfly(time);
    scene.add(dragonfly.group);

    // The floor under the trees on the shore: the same fine grain of particles as the trail's.
    const groundRandom = forestRandom(7310);
    const groundCount = mobile ? 40000 : 140000;
    const groundPositions = new Float32Array(groundCount * 3);
    const groundTones = new Float32Array(groundCount);
    const groundLeaves = new Float32Array(groundCount);
    const groundSeeds = new Float32Array(groundCount);
    for (let point = 0; point < groundCount; point++) {
      const z = -47.5 - groundRandom() * 12;
      const x = (groundRandom() * 2 - 1) * Math.pow(groundRandom(), 0.6) * 34;
      groundPositions[point * 3] = x;
      groundPositions[point * 3 + 1] = bankHeight(x, z) + groundRandom() * 0.16;
      groundPositions[point * 3 + 2] = z;
      groundTones[point] = groundRandom() * 0.45;
      groundLeaves[point] = groundRandom() < 0.6 ? 1 : 0;
      groundSeeds[point] = groundRandom();
    }
    const groundGeometry = new BufferGeometry();
    groundGeometry.setAttribute("position", new Float32BufferAttribute(groundPositions, 3));
    groundGeometry.setAttribute("tone", new Float32BufferAttribute(groundTones, 1));
    groundGeometry.setAttribute("leaf", new Float32BufferAttribute(groundLeaves, 1));
    groundGeometry.setAttribute("seed", new Float32BufferAttribute(groundSeeds, 1));
    const groundPoints = new Points(groundGeometry, new ShaderMaterial({
      vertexShader: particleTreeVertex,
      fragmentShader: particleTreeFragment,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: time,
        uPixelRatio: pixelRatioUniform,
        uHeight: viewHeight,
        uHorizon: { value: treeHaze },
        uHaze: { value: 0.2 },
      },
    }));
    groundPoints.renderOrder = 10;
    scene.add(groundPoints);
    // The bank itself: land that rises out of the water at the shore and rolls gently back under
    // the trees, so the trunks stand on ground, not in the lake.
    const landGeometry = new PlaneGeometry(540, 118, 216, 48);
    landGeometry.rotateX(-Math.PI / 2);
    landGeometry.translate(0, 0, -47 - 59);
    const landPosition = landGeometry.getAttribute("position");
    for (let vertex = 0; vertex < landPosition.count; vertex++) {
      landPosition.setY(vertex, bankHeight(landPosition.getX(vertex), landPosition.getZ(vertex)));
    }
    landGeometry.computeVertexNormals();
    const landMaterial = new ShaderMaterial({
      vertexShader: landVertex,
      fragmentShader: landFragment,
      uniforms: { uDark: dark },
    });
    const land = new Mesh(landGeometry, landMaterial);
    land.renderOrder = 3;
    scene.add(land);

    // The water is a true mirror: the shore is drawn once more from beneath the surface, at half
    // size, and the lake shows that picture upside down.
    const mirrorTarget = new WebGLRenderTarget(4, 4, { type: HalfFloatType });
    const mirrorCamera = new PerspectiveCamera();
    const surface = new Plane();
    const surfaceClip = new Vector4();
    const corner = new Vector4();
    const waterGeometry = new PlaneGeometry(700, 700);
    waterGeometry.rotateX(-Math.PI / 2);
    const water = new Mesh(waterGeometry, new ShaderMaterial({
      vertexShader: waterVertex,
      fragmentShader: waterFragment,
      uniforms: {
        uTime: time,
        uCamera: { value: camera.position },
        uMirror: { value: mirrorTarget.texture },
        uGalaxy: sky.material.uniforms.uGalaxy,
      },
      transparent: true,
    }));
    water.renderOrder = 5;
    scene.add(water);
    const drawMirror = () => {
      mirrorCamera.position.set(camera.position.x, -camera.position.y, camera.position.z);
      // Turned exactly as the camera is, looking around included, but flipped in the water.
      const { x, y, z, w } = camera.quaternion;
      mirrorCamera.quaternion.set(-x, y, -z, w);
      mirrorCamera.updateMatrixWorld();
      mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
      // Clip at the surface, so what lies under water stays out of the reflection.
      surface.setComponents(0, 1, 0, -0.01).applyMatrix4(mirrorCamera.matrixWorldInverse);
      surfaceClip.set(surface.normal.x, surface.normal.y, surface.normal.z, surface.constant);
      const lens = mirrorCamera.projectionMatrix.elements;
      corner.set((Math.sign(surfaceClip.x) + lens[8]) / lens[0], (Math.sign(surfaceClip.y) + lens[9]) / lens[5], -1, (1 + lens[10]) / lens[14]);
      surfaceClip.multiplyScalar(2 / surfaceClip.dot(corner));
      lens[2] = surfaceClip.x;
      lens[6] = surfaceClip.y;
      lens[10] = surfaceClip.z + 1;
      lens[14] = surfaceClip.w;
      mirrorCamera.projectionMatrixInverse.copy(mirrorCamera.projectionMatrix).invert();
      const full = [viewHeight.value, pixelRatioUniform.value];
      viewHeight.value *= 0.5;
      pixelRatioUniform.value *= 0.5;
      water.visible = false;
      renderer.setRenderTarget(mirrorTarget);
      renderer.clear();
      renderer.render(scene, mirrorCamera);
      renderer.setRenderTarget(null);
      water.visible = true;
      [viewHeight.value, pixelRatioUniform.value] = full;
    };

    // Bloom, as in Hashgraph's render: only the brightest light (the moon's glints on the
    // water) spills a soft glow; the water and sky stay crisp beneath it.
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new Vector2(1, 1), mobile ? 0.45 : 0.55, 0.55, 0.72);
    // A broken pixel (not a number) would be blurred over the whole picture and blank it for a
    // frame. `max` drops it before the glow; `isnan` does not survive some graphics drivers.
    bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader.replace(
      "vec4 texel = texture2D( tDiffuse, vUv );",
      "vec4 texel = min(max(texture2D( tDiffuse, vUv ), vec4(0.0)), vec4(64.0));",
    );
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    let lake = 0;
    let raf = 0;
    let last = 0;
    let width = 0;
    let height = 0;
    const trail = { x: 0, y: 0, look: 0, lean: 0 };
    const look = new Vector3();

    const resize = () => {
      width = layer.clientWidth;
      height = layer.clientHeight;
      const pixelRatio = picture.ratio(width, height);
      pixelRatioUniform.value = pixelRatio;
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
      viewHeight.value = height * pixelRatio;
      mirrorTarget.setSize(Math.max(2, Math.round(width * pixelRatio / 2)), Math.max(2, Math.round(height * pixelRatio / 2)));
      composer.setPixelRatio(pixelRatio);
      composer.setSize(width, height);
      // The glow is soft, so it can be worked out at half resolution.
      bloom.setSize(width * pixelRatio / 2, height * pixelRatio / 2);
      camera.aspect = width / Math.max(1, height);
      // Keep the tree in frame on tall, narrow screens.
      baseFov = camera.aspect < 0.8 ? 58 : 42;
      camera.fov = baseFov;
      camera.updateProjectionMatrix();
    };

    const frame = (now) => {
      raf = 0;
      if (last && picture.tooSlow(now - last)) resize();
      const delta = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      time.value += delta;
      // Following the dragonfly across the lake to the far shore, low over the water, then on
      // between the great trees and in among the forest's own.
      const travel = travelAt(lake);
      const sway = Math.sin(time.value * 0.4) * 0.04;
      const lift = smooth(0.55, 1, lake);
      const along = 12 - travel * (12 - lakeEnd.z);
      // For the first stretch the camera trails the dragonfly: it drifts after each turn, well
      // behind it, and both its place and its gaze are eased, so none of the weave shakes the view. Then it lets go and glides straight on to the
      // forest, while the dragonfly flies out of the picture.
      dragonfly.update(time.value, along);
      const chase = 1 - smooth(-8, 7, -along);
      const catchUp = 1 - Math.exp(-delta * 0.7);
      const before = trail.x;
      trail.x += (dragonfly.position.x - trail.x) * catchUp;
      trail.y += (dragonfly.position.y - 1 - trail.y) * catchUp;
      if (delta > 0) trail.lean += ((trail.x - before) / delta * 0.02 - trail.lean) * catchUp;
      const lean = MathUtils.clamp(trail.lean, -0.03, 0.03) * chase;
      const follow = trail.x * 0.6 * chase;
      const behind = Math.max(3, along - dragonfly.position.z);
      trail.look += ((dragonfly.position.x - follow) / behind * 30 * 0.3 - trail.look) * catchUp;
      const toward = trail.look * chase;
      camera.up.set(Math.sin(lean), Math.cos(lean), 0);
      camera.position.set(follow + sway, 1.25 - smooth(0, 0.5, lake) * 0.35 + trail.y * 0.8 * chase + lift * 0.75 + Math.sin(time.value * 0.6) * 0.03, along);
      look.set(follow + toward, 2.4 + lift * 0.4, along - 30);
      dark.value = smooth(0.16, forestFrom - 0.01, lake);
      groundPoints.visible = along < -20 && along > -59;
      shore.update();
      // Once the forest is drawing beneath, its own sky, black by now, takes over from this one.
      const handedOver = lake >= forestFrom;
      sky.visible = !handedOver;
      forest.sway();
      forestHaze(lake, forest.material.uniforms.uFogColor.value);
      skyTime.value = skyClock();
      darkenSky(sky.material.uniforms, skyDarkness(lake));
      // Dolly zoom: the view widens with the distance travelled, so the trees keep growing
      // steadily as the camera nears them, and matches the forest's view at the handover. The
      // lens is eased in tangent space (how wide the frame is), with no jolt at either end.
      const widen = smoother(Math.min(1, travel / handoverTravel));
      const fov = MathUtils.radToDeg(2 * Math.atan(
        MathUtils.lerp(Math.tan(MathUtils.degToRad(baseFov) / 2), Math.tan(MathUtils.degToRad(handoverFov(camera.aspect)) / 2), widen),
      ));
      if (Math.abs(camera.fov - fov) > 0.01) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(look);
      camera.getWorldDirection(lakeGaze);
      lookAround(camera);
      lakeView.copy(camera.quaternion);
      lakeEye.copy(camera.position);

      // Past the water's edge there is nothing left to mirror.
      water.visible = along > -48;
      // The water still shows the woods after the forest's own scene has taken over drawing them.
      woods.visible = !handedOver || along > -48;
      if (woods.visible) {
        camera.updateMatrixWorld();
        woods.updateMatrixWorld();
        woodsView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(woods.matrixWorld);
        forest.cull(woodsFrustum.setFromProjectionMatrix(woodsView), woodsEye.copy(camera.position).sub(woods.position));
      }
      forest.lighten(true);
      if (water.visible) drawMirror();
      forest.lighten(lake < 0.14);
      woods.visible = !handedOver;
      composer.render(delta);
      if (lake < 1 && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (!raf && lake < 1 && !document.hidden) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    };

    const onStory = (event) => {
      const nextLake = event.detail.lake ?? 1;
      if (lake === nextLake) return;
      lake = nextLake;
      // The shore's trees have gone by on either side, and only the forest is left.
      layer.style.visibility = lake >= 1 ? "hidden" : "visible";
      wake();
    };

    // Everything is drawn once, unseen, so what only appears on the way across the lake is already
    // on the graphics card and the first scroll runs without a hitch.
    const warmUp = () => {
      const before = [];
      scene.traverse((object) => {
        before.push([object, object.visible, object.frustumCulled]);
        // The water shows this very picture, so it cannot also be drawn into it.
        object.visible = object !== water;
        object.frustumCulled = false;
      });
      renderer.setRenderTarget(mirrorTarget);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      before.forEach(([object, shown, culled]) => {
        object.visible = shown;
        object.frustumCulled = culled;
      });
    };

    resize();
    warmUp();
    wake();
    onReady();
    const observer = new ResizeObserver(resize);
    observer.observe(layer);
    viewport.addEventListener("forest-story", onStory);
    const stopWatching = watchMouse();
    document.addEventListener("visibilitychange", wake);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      viewport.removeEventListener("forest-story", onStory);
      stopWatching();
      document.removeEventListener("visibilitychange", wake);
      scene.traverse((object) => {
        object.geometry?.dispose();
        object.material?.dispose();
      });
      shore.dispose();
      mirrorTarget.dispose();
      composer.dispose();
      bloom.dispose();
      renderer.dispose();
    };
  }), [onReady]);

  return (
    <div ref={wrapper} className="lake-scene absolute inset-0">
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}

