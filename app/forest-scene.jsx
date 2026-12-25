"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/dist/ScrollTrigger";
import { CatmullRomCurve3, Color, Matrix4, PerspectiveCamera, Quaternion, Scene, Vector2, Vector3, WebGLRenderer } from "three";
import { createNightBackdrop, darkenSky, forestFrom, lakeEnd, lakeEye, lakeGaze, lakeView, skyClock, skyDarkness } from "./night-sky";
import { forestHaze } from "./standing-trees";
import { lookAround, watchMouse } from "./look-around";
import { createPictureSize } from "./picture-size";
import { createEarth } from "./earth";
import { createForestPoints } from "./forest-points";
import { clientGiants, clientGround, clientSoilHeight, heroGiant, sectionFacing } from "./forest-geometry";
import { trunkHeight } from "./tree-growth";
import { afterMount } from "./after-mount";
import { createTreeSurvey } from "./tree-survey";
import { showDiagram, showText } from "./story-text";
import { descentEnd, morphEnd, outroFlight, stages, startProgress, storyTime } from "./story-timeline";
import { earthRadius, orbitalPoint, stationPosition, wayanad } from "./orbit-geometry";

gsap.registerPlugin(ScrollTrigger);

// Follow the trail from the landing to the near side of the river.
const cameraPath = new CatmullRomCurve3([
  new Vector3(-0.18, 1.68, 0.52),
  new Vector3(-0.13, 1.66, -0.48),
  new Vector3(0.02, 1.61, -1.48),
  new Vector3(0.13, 1.59, -2.45),
  new Vector3(0.28, 1.62, -6.5),
  new Vector3(0.36, 1.64, -10.0),
  new Vector3(-0.38, 1.84, -12.55),
]);
const targetPath = new CatmullRomCurve3([
  new Vector3(0.18, 1.92, -10),
  new Vector3(0.19, 1.89, -11),
  new Vector3(0.30, 1.83, -12),
  new Vector3(0.42, 1.78, -13.1),
  new Vector3(0.41, 1.42, -14.8),
  new Vector3(0.32, 0.79, -16.5),
  new Vector3(0.24, 0.42, -17.6),
]);
const orbitEnd = 0.202;
const morphStart = 0.174;
// In the outro the Earth turns back from India and, once the camera has pulled away past the
// station, spins on its own.
const spinEnd = startProgress + 0.003;
const globeAligned = 0.095;
const wayanadPosition = orbitalPoint(wayanad.latitude, wayanad.longitude, earthRadius + 0.05);
const orbitalPath = new CatmullRomCurve3([
  new Vector3(520, 25, 87),
  new Vector3(528, 19, 72),
  stationPosition.clone().add(new Vector3(4, 2.4, 5.1)),
  stationPosition.clone().add(new Vector3(1.5, 0.6, -3.8)),
  orbitalPoint(wayanad.latitude + 2, wayanad.longitude + 3, earthRadius + 10),
  orbitalPoint(wayanad.latitude + 0.6, wayanad.longitude + 0.8, earthRadius + 0.95),
]);
const orbitalTarget = new CatmullRomCurve3([
  new Vector3(500, 1, 0),
  new Vector3(515, 7, 28),
  stationPosition,
  new Vector3(511, 9, 34),
  wayanadPosition,
  wayanadPosition.clone(),
]);
const descent = new CatmullRomCurve3([
  new Vector3(-1.25, 16.5, -2.6),
  new Vector3(-0.75, 11.2, -3.0),
  new Vector3(-0.36, 6.2, -2.2),
  new Vector3(-0.19, 2.75, -0.72),
  cameraPath.getPoint(0),
]);
const descentTarget = new CatmullRomCurve3([
  new Vector3(0.15, 2.1, -8.7),
  new Vector3(0.23, 2.6, -9.6),
  new Vector3(0.22, 2.4, -10.1),
  new Vector3(0.18, 1.98, -10.2),
  targetPath.getPoint(0),
]);
const soilHeight = clientSoilHeight;
// Under the lake's night sky the fog takes the sky's horizon colour.
const deepFog = new Color("#000000");
const forestFog = new Color();
// At the trail's end the drone drops over the water, skims upstream, turns, runs back
// downstream on the near half of the river (clear of the far-bank trunks and the river rock
// near x 2), then rises over the water facing the far bank and its three giants. It looks
// ahead along its own path but angled toward the far bank, which keeps the world's upstream
// edge out of view, then settles on the middle giant.
const riverPath = new CatmullRomCurve3([
  cameraPath.getPoint(1),
  new Vector3(-1.2, 0.85, -14.6),
  new Vector3(-2.4, 0.02, -15.6),
  new Vector3(-3.6, -0.05, -15.8),
  new Vector3(-4.4, 0.12, -16.5),
  new Vector3(-3.7, 0.10, -17.1),
  new Vector3(-2.0, -0.05, -16.9),
  new Vector3(-0.6, 0.00, -16.5),
  new Vector3(0.4, 0.35, -16.1),
  new Vector3(0.1, 0.70, -16.0),
]);
const bankLook = new Vector3(clientGround.x, soilHeight + 1.6, -clientGround.distance);
const lookAhead = new Vector3();
const farBank = new Vector3();

function riverView(river, position, target) {
  const travel = phase(river, 0, 1);
  riverPath.getPointAt(travel, position);
  riverPath.getPointAt(Math.min(1, travel + 0.06), lookAhead);
  lookAhead.y -= 0.12;
  lookAhead.lerp(farBank.set(position.x + 0.8, 0.2, -19.5), 0.45);
  target.copy(targetPath.getPoint(1)).lerp(lookAhead, phase(river, 0, 0.14));
  target.lerp(bankLook, phase(river, 0.74, 1));
}

// Each giant is seen from over the river: the camera sweeps part of the way round it, rising
// from the roots toward the crown. t runs 0–1 through that giant's stretch.
// The giant sits right of centre, leaving room for its case study on the left.
const sideways = new Vector3();
const worldUp = new Vector3(0, 1, 0);
let aspect = 1;
function giantView(index, t, position, target) {
  const { base, scale } = clientGiants[index];
  if (index === heroGiant) {
    // The hero tree fills the frame from its spreading roots to where its limbs leave the picture,
    // and the camera sways round its front. On a tall screen it stands above the words instead.
    const tall = aspect < 1;
    const angle = 0.3 - t * 0.52;
    const radius = (tall ? 7.4 : 6.5) * scale;
    position.set(base.x + Math.sin(angle) * radius, base.y + (1.78 + t * 0.2) * scale, base.z + Math.cos(angle) * radius);
    target.set(base.x, base.y + (tall ? 0.1 : 1.72) * scale, base.z);
    sideways.subVectors(target, position).cross(worldUp).setY(0).normalize();
    target.addScaledVector(sideways, tall || !showText ? 0 : -Math.min(2.25, aspect * 1.2) * scale);
    return;
  }
  const angle = 0.55 - t * 0.8 + (index - 1) * 0.1;
  const radius = 6.6 + scale * 1.7;
  position.set(base.x + Math.sin(angle) * radius, base.y + 1.1 + t * 1.6, base.z + Math.cos(angle) * radius);
  target.set(base.x, base.y + 2.35 + t * 1.2 * scale, base.z);
  sideways.subVectors(target, position).cross(worldUp).setY(0).normalize();
  if (showText) target.addScaledVector(sideways, -2.6);
}

// Below ground the cutaway clears the bank in front of the giants. The camera sinks through the
// soil line beside the first giant, slips in among its roots, then draws back until all three
// giants stand above the threads that join them, and rests there while light passes between them.
const sectionEye = (distance, lift = 0.03) => new Vector3(
  clientGround.x + sectionFacing.x * distance,
  soilHeight + lift,
  -clientGround.distance + sectionFacing.y * distance,
);
const sectionLook = (lift = 0.03) => new Vector3(clientGround.x, soilHeight + lift, -clientGround.distance);
const rootsPath = new CatmullRomCurve3([
  new Vector3(-5.7, soilHeight + 1.3, -15.4),
  new Vector3(-5.3, soilHeight - 0.4, -15.9),
  new Vector3(-4.0, soilHeight - 0.95, -16.3),
  new Vector3(-2.0, soilHeight - 0.85, -15.2),
  new Vector3(-0.7, soilHeight - 0.4, -13.4),
  new Vector3(-0.3, soilHeight - 0.2, -12.3),
]);
const rootsTarget = new CatmullRomCurve3([
  new Vector3(-5.2, soilHeight + 0.3, -19.6),
  new Vector3(-4.6, soilHeight - 0.7, -19.4),
  new Vector3(-2.8, soilHeight - 0.95, -19.3),
  new Vector3(-1.2, soilHeight - 0.8, -19.3),
  new Vector3(-0.4, soilHeight - 0.65, -19.3),
  new Vector3(-0.3, soilHeight - 0.6, -19.3),
]);
function rootsView(t, position, target) {
  // A slow start and finish, like a dolly on a track.
  const along = phase(t, 0, 1);
  rootsPath.getPoint(along, position);
  rootsTarget.getPoint(along, target);
  position.y += Math.sin(t * Math.PI * 2) * 0.05;
}
// Climbing the middle giant: the camera rises with the trunk and backs off, keeping the crown
// in frame and the roots showing below the soil line while the cutaway stays open.
const middleHeight = trunkHeight * clientGiants[1].scale;
function crownView(height, position, target) {
  position.copy(sectionEye(5.3 + height * 0.25, 0.25 + height * 0.7));
  target.copy(sectionLook(0.25 + height * 0.78));
}
// The pullback starts from the crown view of the middle giant and climbs above the canopy.
const grovePath = new CatmullRomCurve3([
  sectionEye(5.3 + middleHeight * 0.25, 0.25 + middleHeight * 0.7),
  new Vector3(-0.4, 7.6, -10.2),
  new Vector3(-0.5, 10.6, -7.6),
  new Vector3(-0.62, 15.7, -3.2),
]);
const groveTarget = new CatmullRomCurve3([
  sectionLook(0.25 + middleHeight * 0.78),
  new Vector3(-0.3, 5.2, -19.4),
  new Vector3(-0.4, 5.0, -19.6),
  new Vector3(-0.5, 4.8, -19.0),
]);

const riseEye = new Vector3();
const riseLook = new Vector3();
const fromEye = new Vector3();
const fromLook = new Vector3();

function phase(progress, start, end) {
  const value = Math.min(1, Math.max(0, (progress - start) / (end - start)));
  return value * value * (3 - 2 * value);
}

function local(walk, [start, end]) {
  return Math.min(1, Math.max(0, (walk - start) / (end - start)));
}

// Eases from the pose another view would give (from) into the current one over the first part
// of a stretch, so each part of the story hands over to the next without a cut.
function blendFrom(amount, view, position, target) {
  if (amount >= 1) return;
  view(fromEye, fromLook);
  position.lerpVectors(fromEye, position, amount);
  target.lerpVectors(fromLook, target, amount);
}

function forestView(walk, river, position, target) {
  const { trail, bank, giants, roots, climb, clearing } = stages;
  // The walk is held at the trail's end for the whole flight, so test the flight first.
  if (river > 0 && river < 1) {
    riverView(river, position, target);
  } else if (walk < trail[1]) {
    // Never quite standing still at either end, so scrolling always moves the picture.
    const progress = 0.5 * phase(walk, trail[0], trail[1]) + 0.5 * local(walk, trail);
    cameraPath.getPointAt(progress, position);
    targetPath.getPoint(progress, target);
  } else if (walk < bank[1]) {
    giantView(0, 0, position, target);
    blendFrom(phase(walk, bank[0], bank[1]), (eye, look) => riverView(1, eye, look), position, target);
  } else if (walk < giants[2][1]) {
    const index = giants.findIndex(([, end]) => walk < end);
    const t = local(walk, giants[index]);
    giantView(index, t, position, target);
    if (index > 0) blendFrom(phase(t, 0, 0.32), (eye, look) => giantView(index - 1, 1, eye, look), position, target);
  } else if (walk < roots[1]) {
    const t = local(walk, roots);
    rootsView(t, position, target);
    blendFrom(phase(t, 0, 0.3), (eye, look) => giantView(2, 1, eye, look), position, target);
  } else if (walk < climb[1]) {
    const t = local(walk, climb);
    crownView(phase(t, 0.08, 1) * middleHeight, position, target);
    blendFrom(phase(t, 0, 0.22), (eye, look) => rootsView(1, eye, look), position, target);
  } else {
    const progress = phase(walk, clearing[0], clearing[1]);
    grovePath.getPointAt(progress, position);
    groveTarget.getPoint(progress, target);
  }
}

/** @param {{ onReady: (ready: boolean) => void, introComplete: import("react").RefObject<boolean> }} props */
export default function ForestScene({ onReady, introComplete }) {
  const canvasRef = useRef(null);
  const surveyRef = useRef(null);

  useEffect(() => afterMount(() => {
    const canvas = canvasRef.current;
    const viewport = canvas?.closest(".forest-journey__viewport");
    const journey = viewport?.closest(".forest-journey");
    if (!canvas || !viewport || !journey) return;

    let renderer;
    try {
      renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "default" });
    } catch {
      viewport.dataset.forestArrived = "";
      onReady(true);
      return;
    }

    const scene = new Scene();
    const camera = new PerspectiveCamera(49, 1, 0.16, 250);
    // The lake's sky and hills over the forest too, so the two are one place. The sky is turned
    // once, at the handover, so its stars stand exactly where they did over the lake.
    const night = createNightBackdrop({ distance: 220 });
    scene.add(night.group);
    let nightTurned = false;
    const gaze = new Vector3();
    const skyTurn = new Quaternion();
    const transitionCamera = new PerspectiveCamera();
    const initialCanopyProjection = new Matrix4();
    const mobile = window.matchMedia("(max-width: 767px), (pointer: coarse)");
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const lowMemory = (navigator.deviceMemory ?? 8) <= 4;
    const forest = createForestPoints(mobile.matches || lowMemory ? 0.36 : 1);
    forest.clouds.forEach(({ points }) => scene.add(points));
    const earth = createEarth(forest.uniforms);
    scene.add(earth.mesh);
    forest.carved.forEach(({ wood, roots, crown }) => scene.add(wood, roots, crown));
    scene.add(...forest.walk.meshes, ...forest.underground);
    const survey = showDiagram && createTreeSurvey(surveyRef.current, renderer, clientGiants[heroGiant], forest.carved[heroGiant]);

    const playhead = { progress: 0 };
    const base = new Vector3();
    const target = new Vector3();
    const mouse = new Vector2();
    const pointer = new Vector2();
    let pointerTarget = 0;
    let visible = true;
    let contextLost = false;
    const picture = createPictureSize(mobile.matches || lowMemory ? 1.05 : 1.4);
    let detail = 1;
    let last = 0;
    let elapsed = 0;
    let globeRotation = 0;
    let raf = 0;
    let width = 0;
    let height = 0;
    let scroll;
    const arrival = new Vector3();

    function render() {
      if (contextLost || !width || !height) return;
      const { progress, lake, river, walk: storyWalk, outro } = storyTime(playhead.progress);
      if (motion.matches && lake < forestFrom) return;
      const walk = motion.matches ? storyWalk : 1;
      const orbit = motion.matches && progress < orbitEnd;
      const uniforms = forest.uniforms;
      earth.mesh.visible = orbit;
      if (orbit) {
        const position = phase(progress, 0, 0.164);
        orbitalPath.getPoint(position, base);
        orbitalTarget.getPoint(position, target);
        // Closing pull: past the station the camera backs away from the Earth into deep space.
        const pull = phase(outro, outroFlight, 1);
        if (pull > 0) base.sub(target).multiplyScalar(1 + 1.9 * pull).add(target);
      } else if (motion.matches && outro > 0) {
        // Rising out of the canopy: from where the grove pullback ends to the top of the old
        // descent, while the canopy dissolves into the map of Wayanad.
        const rise = phase(progress, morphEnd, orbitEnd);
        grovePath.getPointAt(1, base).lerp(descent.getPoint(0, riseEye), rise);
        groveTarget.getPoint(1, target).lerp(descentTarget.getPoint(0, riseLook), rise);
      } else {
        forestView(walk, motion.matches ? river : 1, base, target);
        if (motion.matches && lake < 1) {
          // Arriving from the lake: this camera walks in step with the lake's, whose shore stands
          // right in front of the trail, then turns to the trail's own view by the end.
          const own = phase(lake, 0.72, 1);
          arrival.copy(target).sub(base).normalize().lerpVectors(lakeGaze, arrival, own).normalize();
          base.x += lakeEye.x * (1 - own);
          base.y += (lakeEye.y - lakeEnd.y) * (1 - own);
          base.z += lakeEye.z - lakeEnd.z;
          target.copy(base).addScaledVector(arrival, 10.4);
        }
      }
      // How far the mouse may turn the view: not while the canopy and the map trade places.
      const freedom = orbit
        ? 1 - phase(progress, 0.10, 0.155)
        : motion.matches ? phase(progress, morphEnd, descentEnd) * (1 - 0.5 * phase(walk, 0.62, 0.68) * (1 - phase(walk, 0.88, 0.94))) : 0;
      camera.position.copy(base);
      camera.lookAt(target);
      if (motion.matches) lookAround(camera, freedom);
      camera.updateMatrixWorld();
      night.group.visible = !orbit && outro === 0;
      night.group.position.copy(camera.position);
      night.time.value = skyClock();
      // Inside the forest the sky goes to pure black: the Milky Way and stars ease away
      // as the camera walks in under the trees. The far hills are already gone behind the lake trees.
      const inForest = motion.matches ? skyDarkness(lake) : 1;
      night.ridge.visible = false;
      // The stars, horizon glow and moonlit haze go too, leaving the forest against pure black.
      darkenSky(night.sky.material.uniforms, inForest);
      if (!nightTurned) {
        camera.getWorldDirection(gaze);
        if (motion.matches && lake < 1) {
          // Turn the sky so this camera sees it exactly as the lake camera last did.
          skyTurn.copy(camera.quaternion).multiply(lakeView.clone().invert());
        } else {
          // Arrived without crossing the lake: face the sky's level gaze the way the camera looks.
          gaze.y = 0;
          skyTurn.setFromUnitVectors(new Vector3(0, 0, -1), gaze.normalize());
        }
        night.group.quaternion.copy(skyTurn);
        nightTurned = true;
      }
      const morphing = motion.matches && progress > morphStart && progress < morphEnd;
      uniforms.uRegionMorph.value = morphing ? (progress - morphStart) / (morphEnd - morphStart) : 0;
      uniforms.uOrbitalExit.value = orbit ? phase(progress, morphStart, orbitEnd) : 0;
      uniforms.uCanopyArrival.value = !orbit && motion.matches ? phase(progress, orbitEnd, morphEnd) : 1;
      if (morphing && !orbit) {
        uniforms.uCanopyProjection.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      } else if (morphing) {
        uniforms.uCanopyProjection.value.copy(initialCanopyProjection);
      }
      forest.uniforms.uTime.value = elapsed;
      forest.walk.sway();
      if (orbit) earth.update(camera);
      uniforms.uWalkProgress.value = walk;
      // The ground opens in front of the giants onto the fungal network, which grows from
      // the giants outward, then closes again as the camera climbs past the crown.
      // From the shore the forest stands in the dark; its dim trees are already seen from there; the giants and the floor come out as the camera nears them.
      uniforms.uSight.value = motion.matches && lake < 1 ? 30 + 90 * phase(lake, forestFrom, 0.7) : 1e6;
      uniforms.uSection.value = motion.matches ? phase(walk, 0.655, 0.69) * (1 - phase(walk, 0.83, 0.87)) : 0;
      uniforms.uNetwork.value = Math.min(1, Math.max(0, (walk - 0.68) / 0.08));
      // Soft focus and deeper fog while the camera is in among the roots, clearing for the wide view.
      uniforms.uDepthBlur.value = uniforms.uSection.value * (1 - phase(walk, 0.715, 0.745));
      uniforms.uFocus.value = camera.position.distanceTo(target);
      // The grove walls the trail from the moment the forest forms; it flows in with the rest.
      uniforms.uGroveReveal.value = 1;
      // Leaves fill out into a dark canopy only while the bright lake sky is behind them; against
      // the black forest sky they keep their own moonlit look.
      uniforms.uNightSky.value = night.group.visible ? 1 - inForest : 0;
      uniforms.uFogColor.value.copy(night.group.visible ? forestHaze(motion.matches ? lake : 1, forestFog) : deepFog);
      // Client trees glow softly when the story turns to them: all three giants as the trail
      // introduces the forest, then each giant in its own stretch.
      const introGlow = 0.45 * phase(walk, 0.07, 0.13) * (1 - phase(walk, 0.26, 0.3));
      forest.trees.forEach((tree, index) => {
        const [start, end] = stages.giants[index];
        let lit = Math.max(introGlow, phase(walk, start, start + 0.035) * (1 - phase(walk, end - 0.015, end + 0.01)));
        if (index === heroGiant) lit = Math.max(lit, 0.5 * phase(walk, 0.78, 0.8) * (1 - phase(walk, 0.89, 0.92)));
        tree.uTreeLit.value = motion.matches ? lit : 0;
      });
      forest.uniforms.uOrbitProgress.value = progress;
      const home = globeRotation > Math.PI ? 2 * Math.PI : 0;
      const spin = orbit ? globeRotation + (home - globeRotation) * phase(progress, spinEnd, globeAligned) : 0;
      forest.uniforms.uEarthRotation.value.set(Math.cos(spin), Math.sin(spin));
      for (const { points, kind } of forest.clouds) {
        if (kind >= 12) {
          if (kind === 21) {
            points.visible = morphing || (orbit && progress > 0.095);
            continue;
          }
          points.visible = orbit && (
            kind < 16 ||
            (kind < 20 && progress < 0.09) ||
            (kind === 20 && progress > 0.048 && progress < 0.145) ||
            (kind === 22 && progress > 0.107) ||
            (kind === 23 && progress > 0.060 && progress < 0.155)
          );
          continue;
        }
        points.visible = !orbit;
        if (kind === 4) points.visible = !orbit && uniforms.uSection.value > 0;
        if (kind === 8) points.visible = !orbit && walk < 0.36 && motion.matches;
        if (kind === 11) points.visible = !orbit && uniforms.uGroveReveal.value > 0;
      }
      forest.cull(camera);
      // The carved wood comes apart grain by grain when the canopy opens out into the map. When the
      // ground opens, the roots in front of it come apart and the deep ones gather.
      const whole = orbit ? 0 : uniforms.uCanopyArrival.value;
      forest.walk.material.uniforms.uShow.value = whole;
      forest.walk.material.uniforms.uEarth.value = uniforms.uSection.value;
      forest.walk.meshes.forEach((mesh) => { mesh.visible = whole > 0; });
      forest.underground.forEach((mesh) => { mesh.visible = !orbit && uniforms.uSection.value > 0; });
      const formed = whole;
      const gathered = motion.matches && lake < 1 ? phase(lake, forestFrom, forestFrom + 0.12) : 1;
      for (const { wood, roots, crown, lit } of forest.carved) {
        // The giants gather while they are still far off, once the forest is drawn.
        const whole = gathered * formed;
        wood.visible = crown.visible = roots.visible = whole > 0;
        wood.material.uniforms.uShow.value = whole;
        wood.material.uniforms.uEarth.value = uniforms.uSection.value;
        roots.material.uniforms.uShow.value = whole;
        roots.material.uniforms.uCut.value = uniforms.uSection.value;
        wood.material.uniforms.uLit.value = roots.material.uniforms.uLit.value = lit.value;
      }
      renderer.render(scene, camera);
      const [heroStart, heroEnd] = stages.giants[heroGiant];
      if (survey) survey.draw(camera, motion.matches && !orbit && outro === 0
        ? Math.min(1, Math.max(0, (walk - heroStart - 0.018) / 0.032)) * (1 - phase(walk, heroEnd - 0.02, heroEnd - 0.004)) : 0);
    }

    // Everything is drawn once, unseen behind the opening screen, so its shaders and points are
    // already on the graphics card and the way in from the lake runs without a hitch.
    function warmUp() {
      if (contextLost || !width || !height) return;
      const before = [];
      scene.traverse((object) => {
        before.push([object, object.visible, object.frustumCulled]);
        object.visible = true;
        object.frustumCulled = false;
      });
      renderer.render(scene, camera);
      before.forEach(([object, shown, culled]) => {
        object.visible = shown;
        object.frustumCulled = culled;
      });
      renderer.clear();
    }

    function applyResolution() {
      const ratio = picture.ratio(width, height);
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      forest.uniforms.uPixelRatio.value = ratio;
      forest.uniforms.uHeight.value = height * ratio;
    }

    function resize() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height || contextLost) return;
      camera.aspect = width / height;
      aspect = camera.aspect;
      if (survey) survey.resize(width, height);
      camera.fov = camera.aspect < 1 ? Math.min(75, 57 + (1 - camera.aspect) * 27) : 57;
      camera.updateProjectionMatrix();
      transitionCamera.projectionMatrix.copy(camera.projectionMatrix);
      transitionCamera.position.copy(orbitalPath.getPoint(1));
      transitionCamera.lookAt(wayanadPosition);
      transitionCamera.updateMatrixWorld();
      forest.uniforms.uMapProjection.value.multiplyMatrices(transitionCamera.projectionMatrix, transitionCamera.matrixWorldInverse);
      transitionCamera.position.copy(descent.getPoint(0));
      transitionCamera.lookAt(descentTarget.getPoint(0));
      transitionCamera.updateMatrixWorld();
      initialCanopyProjection.multiplyMatrices(transitionCamera.projectionMatrix, transitionCamera.matrixWorldInverse);
      applyResolution();
      render();
    }

    function frame(now) {
      raf = 0;
      if (!visible || document.hidden || contextLost || !motion.matches) return;
      if (!introComplete.current) {
        raf = window.requestAnimationFrame(frame);
        return;
      }
      const duration = last ? now - last : 16.7;
      last = now;
      const step = Math.min(duration, 50) / 1000;
      elapsed += step;
      const story = storyTime(playhead.progress).progress;
      if (story < spinEnd) {
        globeRotation = (globeRotation + step * 0.09) % (2 * Math.PI);
      } else if (story >= globeAligned) {
        globeRotation = 0;
      }
      const blend = 1 - Math.exp(-step * 6);
      pointer.lerp(mouse, blend);
      forest.uniforms.uPointer.value.copy(pointer);
      forest.uniforms.uPointerStrength.value += (pointerTarget - forest.uniforms.uPointerStrength.value) * blend;
      if (picture.tooSlow(duration)) {
        detail = Math.max(0.5, detail - 0.12);
        forest.setDensity(detail);
        applyResolution();
      }
      render();
      raf = window.requestAnimationFrame(frame);
    }

    function stop() {
      window.cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    }

    function wake() {
      if (!visible || document.hidden || contextLost || (motion.matches && storyTime(playhead.progress).lake < forestFrom)) {
        stop();
      } else if (!motion.matches) {
        render();
      } else if (!raf) {
        raf = window.requestAnimationFrame(frame);
      }
    }

    function configureMotion() {
      stop();
      scroll?.scrollTrigger?.kill();
      scroll?.kill();
      scroll = undefined;
      playhead.progress = 0;
      globeRotation = 0;
      mouse.set(0, 0);
      pointer.set(0, 0);
      pointerTarget = 0;
      forest.uniforms.uPointerStrength.value = 0;
      viewport.style.removeProperty("--forest-progress");
      // The journey opens in the forest, so it has arrived from the start.
      viewport.dataset.forestArrived = "";
      delete viewport.dataset.orbit;
      if (motion.matches) {
        let previousFade = 0;
        scroll = gsap.to(playhead, {
          progress: 1,
          ease: "none",
          onUpdate: () => {
            if (!motion.matches) return;
            const { progress, lake, river, walk, outro } = storyTime(playhead.progress);
            // Run the forest only once it can be seen behind the shore.
            if (lake < forestFrom && raf) stop();
            else if (lake >= forestFrom && !raf) wake();
            viewport.toggleAttribute("data-orbit", progress < orbitEnd);
            // The headline belongs to the lake: it fades as the lake gives way to the forest.
            const fade = Math.min(1, Math.max(0, lake - 0.35) / 0.45) * 0.0625;
            if (fade !== previousFade) {
              viewport.style.setProperty("--forest-progress", String(fade));
              previousFade = fade;
            }
            viewport.toggleAttribute("data-forest-arrived", outro === 0);
            // The story captions follow the same smoothed playhead as the camera.
            viewport.dispatchEvent(new CustomEvent("forest-story", { detail: { progress, lake, walk, river, outro } }));
          },
          scrollTrigger: { trigger: journey, start: "top top", end: "bottom bottom", scrub: 0.8 },
        });
      } else {
        elapsed = 0;
      }
      wake();
    }

    function move(event) {
      if (event.pointerType !== "mouse" || !motion.matches) return;
      const rect = viewport.getBoundingClientRect();
      mouse.set(
        (event.clientX - rect.left) / rect.width * 2 - 1,
        1 - (event.clientY - rect.top) / rect.height * 2,
      );
      pointerTarget = 1;
    }

    function leave() {
      mouse.set(0, 0);
      pointerTarget = 0;
    }

    function loseContext(event) {
      event.preventDefault();
      contextLost = true;
      stop();
    }

    function restoreContext() {
      contextLost = false;
      resize();
      wake();
    }

    resize();
    configureMotion();
    warmUp();
    onReady(true);
    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(canvas);
    const viewObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    viewObserver.observe(canvas);
    const stopWatching = watchMouse();
    viewport.addEventListener("pointermove", move, { passive: true });
    viewport.addEventListener("pointerleave", leave);
    canvas.addEventListener("webglcontextlost", loseContext);
    canvas.addEventListener("webglcontextrestored", restoreContext);
    document.addEventListener("visibilitychange", wake);
    motion.addEventListener("change", configureMotion);

    return () => {
      stop();
      scroll?.scrollTrigger?.kill();
      scroll?.kill();
      sizeObserver.disconnect();
      viewObserver.disconnect();
      stopWatching();
      viewport.removeEventListener("pointermove", move);
      viewport.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("webglcontextlost", loseContext);
      canvas.removeEventListener("webglcontextrestored", restoreContext);
      document.removeEventListener("visibilitychange", wake);
      motion.removeEventListener("change", configureMotion);
      viewport.style.removeProperty("--forest-progress");
      delete viewport.dataset.forestArrived;
      delete viewport.dataset.orbit;
      forest.dispose();
      earth.dispose();
      renderer.dispose();
    };
  }), [onReady, introComplete]);

  return (
    <>
      <canvas ref={canvasRef} className="forest-journey__canvas absolute inset-0 block size-full" aria-hidden="true" />
      <canvas ref={surveyRef} className="absolute inset-0 block size-full" aria-hidden="true" />
    </>
  );
}
