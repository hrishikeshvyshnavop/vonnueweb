"use client";

import { useEffect, useRef } from "react";
import { PerspectiveCamera, Raycaster, Scene, Vector2, Vector3, WebGLRenderer } from "three";
import { afterMount } from "../after-mount";
import { inSteps, pause } from "../in-steps";
import { lookAround, watchMouse } from "../look-around";
import { createPictureSize } from "../picture-size";
import { approach, placeBeforeForest } from "../misty-hill/approach";
import { distance, hillAt, hillEnd } from "../misty-hill/hill";
import { createTrail, signalTrail } from "../misty-hill/trail";
import { journeyFraction } from "../story-scroll";
import { createTrees } from "./trees";
import { createGround } from "./ground";
import { createMist } from "./mist";
import { createRiver } from "./river";
import { createMushrooms } from "./mushrooms";
import { sendSignal, signalUniforms } from "./signals";
import { heightAt } from "./valley";
import { createWorks } from "./works";
import { createGiant } from "./giant";
import { showMarks } from "../story-text";
import { createNodes, develop, views } from "./nodes";
import { aheadAt, asideAt, climbAt, placeView, screens, worksAt } from "./journey";
import { stages } from "./story";

// A night forest made of particles: the visitor walks along a valley between tall dark trunks, under glowing leaves,
// over ground drawn in fine chains of light, until a river comes in from the side and carries the view on. Scrolling is walking.

/** @param {{ onReady: () => void }} props */
export default function GlowForest({ onReady }) {
  const canvasRef = useRef(null);
  const nodesRef = useRef(null);

  useEffect(() => afterMount(() => inSteps(function* () {
    const canvas = canvasRef.current;
    const viewport = canvas?.closest(".forest-journey__viewport");
    if (!canvas || !viewport) return;
    let renderer;
    try {
      renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    } catch {
      approach.built = true;
      onReady();
      return;
    }
    renderer.setClearColor(0x000000, 1);
    const small = window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const picture = createPictureSize(small ? 1.2 : 1.5, 2.1e6);
    const uTime = { value: 0 };
    const uHeight = { value: 900 };
    const uOpen = { value: still.matches ? 1 : 0 };
    // The ground and the trees behind it stay while the giant is looked at.
    const uStay = { value: uOpen.value };
    const scene = new Scene();
    const camera = new PerspectiveCamera(54, 1, 0.08, 120);
    const ground = yield* createGround({ uTime, uHeight, uOpen: uStay, density: small ? 0.5 : 1 });
    const trees = yield* createTrees({ uTime, uHeight, uOpen: uStay });
    const giant = yield* createGiant({ uTime, uHeight, density: small ? 0.5 : 1 });
    const mist = createMist({ uTime });
    const works = yield* createWorks({ uTime, uHeight });
    const nodes = showMarks ? createNodes(nodesRef.current, giant) : null;
    const river = createRiver({ uTime, uHeight, uOpen, density: small ? 0.5 : 1 });
    yield;
    const mushrooms = createMushrooms({ uTime, uHeight, uOpen, density: small ? 0.6 : 1 });
    yield;
    const trail = createTrail({ uTime, uHeight, density: small ? 0.6 : 1, forest: true });
    yield;
    scene.add(ground.group, trees.group, giant.group, mist.group, works.group, river.points, mushrooms.points, trail.points);

    const look = new Vector3();
    let raf = 0;
    let last = 0;
    let walked = journeyFraction();
    let pace = 0;
    let at = { ahead: 0, afloat: 0, rising: 0 };
    let told = 0;
    let width = 0;
    let height = 0;

    const place = (fraction) => {
      const at = placeView(fraction, uTime.value, camera.position, look, camera.aspect < 1 ? 1.45 : 1);
      camera.lookAt(look);
      if (still.matches || approach.go === 1) return at;
      // Still on the way down from the misty hill.
      placeBeforeForest(camera, approach.go, uTime.value);
      return { ...at, ahead: -camera.position.z };
    };
    /** Lights the giant, and the forest round it, as they are at a place in the walk. */
    const lightGiant = (fraction, ahead, more = 0) => {
      ground.update(ahead, small ? 0.6 : 1);
      // Beside the giant the trees step back a little, and at the end they glow the brighter.
      const { near, form } = asideAt(fraction);
      trees.glow(1 - 0.68 * near + more);
      const climb = climbAt(fraction);
      const [clear, lit] = [Math.min(1, form / 0.43), (1 - climb.under) ** 1.5];
      // Seen from close by, each part of the giant stands out from them the more.
      trees.clear(clear, lit * (1 - 0.3 * clear) * (1 - 0.4 * climb.into));
      ground.light(lit, near, clear);
      mist.update(0.24 * clear * lit * (1 - 0.45 * climb.into));
      giant.update(ahead, near, form, climb);
      // While the giant shows its colours only the trees behind it are left; under the ground, nothing.
      ground.group.visible = trees.group.visible = lit > 0;
      return { form, climb };
    };
    const draw = () => {
      if (!width || !height) return;
      at = place(walked);
      const { ahead } = at;
      const { near: visiting, grown } = worksAt(walked);
      // Beside the seven places there are words, so what is seen moves over for them: to the left, or up where the picture is narrow.
      const [across, up] = width / height >= 1.25 ? [0.13, 0] : [0, 0.12];
      // So it does on the climb up the giant, which has a stage beside each of its parts.
      const aside = width / height >= 1.25 ? 0.13 * climbAt(walked).aside : 0;
      if (aside > 0.001) camera.setViewOffset(width, height, aside * width, 0, width, height);
      else if (visiting > 0.001) camera.setViewOffset(width, height, across * visiting * width, up * visiting * height, width, height);
      else if (camera.view?.enabled) camera.clearViewOffset();
      works.update(ahead, grown);
      if (!still.matches) lookAround(camera);
      camera.updateMatrixWorld();
      const { form, climb } = lightGiant(walked, ahead, 0.25 * at.rising - 0.5 * visiting);
      trees.update(camera);
      river.update(ahead);
      mushrooms.update(ahead);
      trail.update(still.matches ? 1 : approach.go, Math.max(0, ahead));
      if (form > 0.45) river.points.visible = mushrooms.points.visible = trail.points.visible = false;
      renderer.render(scene, camera);
      nodes?.draw(camera, asideAt(walked).nodes, climb);
    };
    const applySize = () => {
      const ratio = picture.ratio(width, height);
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      uHeight.value = height * ratio;
    };
    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.fov = camera.aspect < 1 ? 66 : 54;
      camera.updateProjectionMatrix();
      applySize();
      nodes?.resize(width, height);
      draw();
    };
    const frame = (now) => {
      raf = 0;
      if (document.hidden || still.matches) return;
      const duration = last ? now - last : 16.7;
      last = now;
      const step = Math.min(duration, 50) / 1000;
      uTime.value += step;
      signalUniforms.uNow.value = now / 1000;
      // It gathers, grain by grain, as the visitor comes down to it (see gathering.js).
      // Before the giant all but the trees behind it scatter again, and come back as the walk goes on.
      uStay.value = Math.min(1, Math.max(0, (approach.go - 0.1) / 0.8));
      uOpen.value = uStay.value * (1 - Math.min(1, asideAt(walked).form / 0.43));
      // The page scrolls freely, and the walk trails softly behind it.
      const before = walked;
      walked += (journeyFraction() - walked) * (1 - Math.exp(-step * 5));
      approach.walked = walked;
      // The sound follows how far the walk has come, and how fast it goes.
      pace += (Math.min(1, Math.abs(aheadAt(walked) - aheadAt(before)) / step / 7) - pace) * (1 - Math.exp(-step * 3));
      if (now - told > 200) {
        told = now;
        viewport.dispatchEvent(new CustomEvent("forest-story", { detail: { walk: walked, pace, river: at.afloat, below: climbAt(walked).under } }));
      }
      // Under the misty hill there is nothing to see yet.
      if (!viewport.hasAttribute("data-covered")) {
        if (picture.tooSlow(duration)) applySize();
        draw();
      }
      raf = requestAnimationFrame(frame);
    };
    // A click sends a signal out from the place it points at (see signals.js).
    const ray = new Raycaster();
    const signal = (event) => {
      if (still.matches || viewport.hasAttribute("data-covered") || event.target.closest?.("a, button")) return;
      const box = canvas.getBoundingClientRect();
      const [x, y] = [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height];
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      ray.setFromCamera(new Vector2(x * 2 - 1, 1 - y * 2), camera);
      const climbing = climbAt(walked);
      const hanging = climbing.under > 0.5;
      const floorAt = ({ x, z }) => (-z < hillEnd - distance ? hillAt(x, distance - z) : heightAt(x, -z));
      const spot = new Vector3();
      let hit = false;
      for (let away = 0.6; away < 15 && !hit && !hanging; away += 0.12) {
        ray.ray.at(away, spot);
        hit = spot.y <= floorAt(spot) + 0.05;
      }
      // Among the roots of the giant it starts as deep in the picture as they hang.
      if (hanging) ray.ray.at(Math.max(3, climbing.away - 2), spot);
      // Up in the leaves or the dark: it starts from the ground beneath.
      else if (!hit) {
        ray.ray.at(8, spot);
        spot.y = floorAt(spot);
      }
      sendSignal(spot);
      if (!hanging) signalTrail(spot.x, -spot.z);
      viewport.dispatchEvent(new CustomEvent("forest-signal", { detail: { under: hanging } }));
    };
    const wake = () => {
      if (raf || document.hidden || still.matches) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };

    // Everything is drawn once, while still dark, so it is already on the graphics card
    // and nothing holds up the walk.
    const warmUp = () => {
      const before = [];
      scene.traverse((object) => {
        before.push([object, object.visible, object.frustumCulled]);
        object.visible = true;
        object.frustumCulled = false;
        if (object.geometry?.isInstancedBufferGeometry) object.geometry.instanceCount = 1;
      });
      renderer.render(scene, camera);
      before.forEach(([object, visible, culled]) => {
        object.visible = visible;
        object.frustumCulled = culled;
      });
    };

    // The graphics card gets its programs ready by itself in the meantime.
    yield renderer.compileAsync(scene, camera);
    resize();
    yield pause();
    warmUp();
    yield pause();
    // The close views of the giant for the small windows, taken in a corner of the picture while it is still dark.
    const prints = [];
    const eye = new PerspectiveCamera(54, 1, 0.08, 120);
    const [open, stay, tall] = [uOpen.value, uStay.value, uHeight.value];
    for (let index = 0; nodes && index < stages.length && width && height; index++) {
      const ratio = renderer.getPixelRatio();
      const side = Math.min(views.taken, Math.floor(height * ratio), Math.floor(width * ratio));
      // Just what is seen from close by while that step has its turn.
      const { from, to } = stages[index];
      const fraction = (from + to) / 2 / screens;
      placeView(fraction, 0, eye.position, look);
      eye.fov = views.wide[index];
      eye.updateProjectionMatrix();
      eye.lookAt(look);
      eye.updateMatrixWorld();
      [uOpen.value, uStay.value, uHeight.value] = [0, 1, side];
      lightGiant(fraction, aheadAt(fraction));
      trees.update(eye);
      river.points.visible = mushrooms.points.visible = trail.points.visible = works.group.visible = false;
      renderer.setViewport(0, 0, side / ratio, side / ratio);
      renderer.render(scene, eye);
      prints.push(develop(canvas, 0, canvas.height - side, side));
      yield pause();
    }
    works.group.visible = true;
    [uOpen.value, uStay.value, uHeight.value] = [open, stay, tall];
    if (width && height) renderer.setViewport(0, 0, width, height);
    nodes?.prints(prints);
    draw();
    wake();
    approach.built = true;
    onReady();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const stopWatching = watchMouse();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("click", signal);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      stopWatching();
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("click", signal);
      scene.traverse((object) => {
        object.geometry?.dispose();
        object.material?.dispose();
      });
      renderer.dispose();
    };
  }, () => {
    // Whatever broke off, the words go on without the picture.
    approach.built = true;
    onReady();
  })), [onReady]);

  return (
    <>
      <canvas ref={canvasRef} className="glow-forest block h-full w-full" />
      {showMarks && <canvas ref={nodesRef} className="tree-nodes" />}
    </>
  );
}
