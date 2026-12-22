"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/dist/ScrollTrigger";
import { CatmullRomCurve3, Color, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, SphereGeometry, Vector2, Vector3, WebGLRenderer } from "three";
import { createForestPoints } from "./forest-points";
import { sectionFacing, seedGround, seedSoilHeight } from "./forest-geometry";
import { bankStart, descentEnd, morphEnd, outroFlight, startProgress, storyTime } from "./story-timeline";
import { earthCenterX, earthRadius, orbitalPoint, stationPosition, wayanad } from "./orbit-geometry";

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
const seedRelease = 0.44;
const seedLands = 0.59;
const canopyReveal = 0.9;
// The branch tip of the far-bank tree, right above the landing spot.
const seedBranch = new Vector3(-0.22, 5.0, -19.3);
const soilHeight = seedSoilHeight;
const seedSoil = new Vector3(seedGround.x, soilHeight + 0.065, -seedGround.distance);
const dryFog = new Color("#616e4f");
const rainFog = new Color("#4f5a4e");
// At the trail's end the drone drops over the water, skims upstream, turns, runs back
// downstream on the near half of the river (clear of the far-bank trunk and the river rock
// near x 2), then rises over the water facing the far bank where the seed will fall. It looks
// ahead along its own path but angled toward the far bank, which keeps the world's upstream
// edge out of view, then settles on the landing spot.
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
const seedLook = new Vector3(-0.3, 1.0, -19.4);
// Hovering over the river, the camera rises and tilts up the far-bank tree to the seed.
const bankPath = new CatmullRomCurve3([
  riverPath.getPoint(1),
  new Vector3(-0.15, 1.3, -16.3),
  new Vector3(-0.35, 1.8, -16.6),
]);
const bankTarget = new CatmullRomCurve3([
  seedLook,
  new Vector3(-0.28, 3.2, -19.4),
  seedBranch,
]);
const lookAhead = new Vector3();
const farBank = new Vector3();

function riverView(river, position, target) {
  const travel = phase(river, 0, 1);
  riverPath.getPointAt(travel, position);
  riverPath.getPointAt(Math.min(1, travel + 0.06), lookAhead);
  lookAhead.y -= 0.12;
  lookAhead.lerp(farBank.set(position.x + 0.8, 0.2, -19.5), 0.45);
  target.copy(targetPath.getPoint(1)).lerp(lookAhead, phase(river, 0, 0.14));
  target.lerp(seedLook, phase(river, 0.74, 1));
}

const seedTracking = new CatmullRomCurve3([
  bankPath.getPoint(1),
  new Vector3(-0.35, 1.3, -17.2),
  new Vector3(-0.32, 0.6, -17.9),
  new Vector3(-0.3, soilHeight + 0.42, -18.45),
]);
// Growth is seen as a cutaway from over the river: the camera looks level and the bank in
// front of the seed is cleared below the soil line, so the ground line splits the frame into
// roots against the dark below and the shoot above. It starts close on the buried seed, backs
// away as the seedling grows, then rises with the young tree while keeping its roots in view.
const sectionEye = (distance, lift = 0.03) => new Vector3(
  seedSoil.x + sectionFacing.x * distance,
  soilHeight + lift,
  seedSoil.z + sectionFacing.y * distance,
);
const sectionLook = (lift = 0.03) => new Vector3(seedSoil.x, soilHeight + lift, seedSoil.z);
const growthPath = new CatmullRomCurve3([
  seedTracking.getPoint(1),
  sectionEye(0.95),
  sectionEye(1.55),
  sectionEye(2.4),
  sectionEye(3.6, 0.3),
  sectionEye(5.3, 0.25),
]);
const growthTarget = new CatmullRomCurve3([
  seedSoil,
  sectionLook(),
  sectionLook(),
  sectionLook(),
  sectionLook(0.3),
  sectionLook(0.25),
]);
// As the tree reaches up and leafs out, the camera rises with the climbing trunk tip and backs
// off, keeping the crown in frame, roots still showing below the soil line.
function crownView(tipHeight, position, target) {
  const height = Math.max(0, tipHeight);
  position.copy(sectionEye(5.3 + height * 0.25, 0.25 + height * 0.7));
  target.copy(sectionLook(0.25 + height * 0.78));
}
// The pullback starts from the crown view of the grown tree (set once the tree is built) and
// climbs above the canopy.
const grovePath = new CatmullRomCurve3([
  growthPath.getPoint(1),
  new Vector3(-0.4, 6.4, -10.6),
  new Vector3(-0.5, 9.8, -8.0),
  new Vector3(-0.62, 15.7, -3.2),
]);
const groveTarget = new CatmullRomCurve3([
  growthTarget.getPoint(1),
  new Vector3(-0.3, 5.2, -19.4),
  new Vector3(-0.4, 5.0, -19.6),
  new Vector3(-0.5, 4.8, -19.0),
]);

const crownEye = new Vector3();
const crownLook = new Vector3();
const riseEye = new Vector3();
const riseLook = new Vector3();

function phase(progress, start, end) {
  const value = Math.min(1, Math.max(0, (progress - start) / (end - start)));
  return value * value * (3 - 2 * value);
}


function forestView(walk, river, seedPosition, tipHeight, position, target) {
  // The walk is held at bankStart for the whole flight, so test the flight first.
  if (river > 0 && river < 1) {
    riverView(river, position, target);
  } else if (walk < bankStart) {
    const progress = phase(walk, 0, bankStart);
    cameraPath.getPointAt(progress, position);
    targetPath.getPoint(progress, target);
  } else if (walk < seedRelease) {
    const progress = phase(walk, bankStart, seedRelease);
    bankPath.getPoint(progress, position);
    bankTarget.getPoint(progress, target);
  } else if (walk < seedLands) {
    const progress = phase(walk, seedRelease, seedLands);
    seedTracking.getPoint(progress, position);
    target.copy(seedPosition);
  } else if (walk < canopyReveal) {
    const progress = phase(walk, seedLands, canopyReveal);
    growthPath.getPoint(progress, position);
    growthTarget.getPoint(progress, target);
    const follow = phase(walk, 0.8, 0.88);
    if (follow > 0) {
      crownView(tipHeight, crownEye, crownLook);
      position.lerp(crownEye, follow);
      target.lerp(crownLook, follow);
    }
  } else {
    const progress = phase(walk, canopyReveal, 1);
    grovePath.getPointAt(progress, position);
    groveTarget.getPoint(progress, target);
  }
}

/** @param {{ onReady: (ready: boolean) => void, introComplete: import("react").RefObject<boolean> }} props */
export default function ForestScene({ onReady, introComplete }) {
  const canvasRef = useRef(null);

  useEffect(() => {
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
    const earthOccluder = new Mesh(
      new SphereGeometry(earthRadius - 0.12, 48, 32),
      new MeshBasicMaterial({ colorWrite: false }),
    );
    earthOccluder.position.x = earthCenterX;
    scene.add(earthOccluder);
    const camera = new PerspectiveCamera(49, 1, 0.16, 250);
    const transitionCamera = new PerspectiveCamera();
    const initialCanopyProjection = new Matrix4();
    const mobile = window.matchMedia("(max-width: 767px), (pointer: coarse)");
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const lowMemory = (navigator.deviceMemory ?? 8) <= 4;
    const forest = createForestPoints(mobile.matches || lowMemory ? 0.36 : 1);
    // The pullback begins exactly where the camera finishes following the grown tree's crown.
    crownView(forest.trunkTip(1, new Vector3()).y, grovePath.points[0], groveTarget.points[0]);
    grovePath.updateArcLengths();
    forest.clouds.forEach(({ points }) => scene.add(points));

    const playhead = { progress: 0 };
    const base = new Vector3();
    const target = new Vector3();
    const mouse = new Vector2();
    const pointer = new Vector2();
    let pointerTarget = 0;
    let visible = true;
    let contextLost = false;
    let resolution = 1;
    let detail = 1;
    let frames = 0;
    let frameTime = 0;
    let last = 0;
    let elapsed = 0;
    let globeRotation = 0;
    let raf = 0;
    let width = 0;
    let height = 0;
    let scroll;

    function render() {
      if (contextLost || !width || !height) return;
      const { progress, river, walk: storyWalk, outro } = storyTime(playhead.progress);
      const walk = motion.matches ? storyWalk : 1;
      const orbit = motion.matches && progress < orbitEnd;
      const uniforms = forest.uniforms;
      const fall = phase(walk, seedRelease, seedLands);
      const seedPosition = uniforms.uSeedPosition.value;
      seedPosition.lerpVectors(seedBranch, seedSoil, fall);
      seedPosition.y = seedBranch.y + (seedSoil.y - seedBranch.y) * Math.pow(fall, 1.32);
      seedPosition.x += Math.sin(fall * Math.PI * 2) * 0.10;
      seedPosition.y -= phase(walk, seedLands + 0.02, 0.67) * 0.21;
      earthOccluder.visible = orbit && progress <= morphStart;
      if (orbit) {
        const position = phase(progress, 0, 0.164);
        orbitalPath.getPoint(position, base);
        orbitalTarget.getPoint(position, target);
        // Closing pull: past the station the camera backs away from the Earth into deep space.
        const pull = phase(outro, outroFlight, 1);
        if (pull > 0) base.sub(target).multiplyScalar(1 + 1.9 * pull).add(target);
      } else if (motion.matches && outro > 0) {
        // Rising out of the grown canopy: from where the grove pullback ends to the top of the
        // old descent, while the canopy dissolves into the map of Wayanad.
        const rise = phase(progress, morphEnd, orbitEnd);
        grovePath.getPointAt(1, base).lerp(descent.getPoint(0, riseEye), rise);
        groveTarget.getPoint(1, target).lerp(descentTarget.getPoint(0, riseLook), rise);
      } else {
        // The trunk tip is needed first: the camera follows it up as the tree grows.
        uniforms.uGrowth.value = phase(walk, 0.672, 0.885) ** 2;
        forest.trunkTip(uniforms.uGrowth.value, uniforms.uTip.value);
        forestView(walk, motion.matches ? river : 1, seedPosition, uniforms.uTip.value.y, base, target);
      }
      const parallax = orbit
        ? 1 - phase(progress, 0.10, 0.155)
        : motion.matches ? phase(progress, morphEnd, descentEnd) * (1 - 0.88 * phase(walk, 0.44, 0.55)) : 0;
      camera.position.copy(base);
      camera.position.x += pointer.x * 0.12 * parallax;
      camera.position.y += pointer.y * 0.074 * parallax;
      target.x += pointer.x * 0.21 * parallax;
      target.y += pointer.y * 0.15 * parallax;
      camera.lookAt(target);
      camera.updateMatrixWorld();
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
      uniforms.uWalkProgress.value = walk;
      // Two full turns, so the seed comes to rest lying level on its side.
      uniforms.uSeedSpin.value = fall * Math.PI * 4;
      // Roots lead and the tree follows; both grow from their tips over the same stretch.
      // Growth starts slow (a thin seedling for a while) and speeds up, as real growth does.
      uniforms.uRootGrowth.value = phase(walk, 0.615, 0.88) ** 1.6;
      uniforms.uGrowth.value = phase(walk, 0.672, 0.885) ** 2;
      forest.trunkTip(uniforms.uGrowth.value, uniforms.uTip.value);
      uniforms.uSoilOpening.value = phase(walk, 0.615, 0.66) * (1 - phase(walk, 0.733, 0.80)) * 0.99;
      uniforms.uGroveReveal.value = phase(walk, 0.90, 0.995);
      // Rain gathers as the seed comes down, soaks the soil around it, then clears for the roots.
      uniforms.uRain.value = phase(walk, 0.545, 0.60) * (1 - phase(walk, 0.675, 0.725));
      uniforms.uSoak.value = phase(walk, 0.585, 0.655) * (1 - 0.75 * phase(walk, 0.76, 0.86));
      uniforms.uFogColor.value.lerpColors(dryFog, rainFog, uniforms.uRain.value * 0.7);
      uniforms.uSection.value = phase(walk, 0.585, 0.625) * (1 - phase(walk, 0.89, 0.95));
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
        if (kind === 7) points.visible = !orbit && (uniforms.uRain.value > 0 || uniforms.uSection.value > 0);
        if (kind === 4) points.visible = !orbit && uniforms.uRootGrowth.value > 0 && uniforms.uSection.value > 0;
        if (kind === 5 || kind === 6) points.visible = !orbit && uniforms.uGrowth.value > 0;
        if (kind === 8) points.visible = !orbit && walk < 0.36 && motion.matches;
        if (kind === 9) points.visible = !orbit && walk >= 0.405 && walk < 0.79;
        if (kind === 11) points.visible = !orbit && uniforms.uGroveReveal.value > 0;
      }
      renderer.render(scene, camera);
    }

    function applyResolution() {
      const cap = mobile.matches || lowMemory ? 1.05 : 1.4;
      const ratio = Math.min(window.devicePixelRatio || 1, cap) * resolution;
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
      frameTime += duration;
      frames++;
      if (frames === 90) {
        if (frameTime / frames > 24 && resolution > 0.7) {
          resolution = Math.max(0.7, resolution - 0.12);
          detail = Math.max(0.72, detail - 0.1);
          forest.setDensity(detail);
          applyResolution();
        }
        frames = 0;
        frameTime = 0;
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
      if (!visible || document.hidden || contextLost) {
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
        scroll = gsap.to(playhead, {
          progress: 1,
          ease: "none",
          onUpdate: () => {
            if (!motion.matches) return;
            const { progress, river, walk, outro } = storyTime(playhead.progress);
            viewport.toggleAttribute("data-orbit", progress < orbitEnd);
            viewport.style.setProperty("--forest-progress", String(walk));
            viewport.toggleAttribute("data-forest-arrived", outro === 0);
            // The story captions follow the same smoothed playhead as the camera.
            viewport.dispatchEvent(new CustomEvent("forest-story", { detail: { progress, walk, river, outro } }));
          },
          scrollTrigger: { trigger: journey, start: "top top", end: "bottom bottom", scrub: 1.6 },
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
    onReady(true);
    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(canvas);
    const viewObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    viewObserver.observe(canvas);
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
      earthOccluder.geometry.dispose();
      earthOccluder.material.dispose();
      renderer.dispose();
    };
  }, [onReady, introComplete]);

  return <canvas ref={canvasRef} className="forest-journey__canvas absolute inset-0 block size-full" aria-hidden="true" />;
}
