"use client";

import { useEffect, useRef } from "react";
import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from "three";
import { afterMount } from "../after-mount";
import { lookAround, watchMouse } from "../look-around";
import { createPictureSize } from "../picture-size";
import { journeyFraction } from "../story-scroll";
import { createArrival, loadLogo } from "./arrival";
import { createTrees } from "./trees";
import { createGround } from "./ground";
import { heightAt, pathAt, walkLength } from "./valley";

// A night forest made only of particles: the visitor walks along a valley between tall dark trunks,
// under glowing leaves, over ground drawn in fine chains of light. Scrolling is walking.

// How long the forest takes to gather once the preloader goes, and how long it waits, in seconds.
const gathers = 4.6;
const waits = 0.9;

/** @param {{ open: boolean, onReady: () => void }} props `open` lets the visitor in from the preloader. */
export default function GlowForest({ open, onReady }) {
  const canvasRef = useRef(null);
  const openRef = useRef(open);

  useEffect(() => { openRef.current = open; }, [open]);

  useEffect(() => afterMount(() => {
    const canvas = canvasRef.current;
    const viewport = canvas?.closest(".forest-journey__viewport");
    if (!canvas || !viewport) return;
    let renderer;
    try {
      renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    } catch {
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
    const logo = loadLogo();
    let arrival;
    let opened = 0;
    const scene = new Scene();
    const camera = new PerspectiveCamera(54, 1, 0.08, 120);
    const ground = createGround({ uTime, uHeight, uOpen, density: small ? 0.5 : 1 });
    const trees = createTrees({ uTime, uHeight, uOpen });
    scene.add(ground.group, trees.group);

    const look = new Vector3();
    let raf = 0;
    let last = 0;
    let walked = journeyFraction();
    let pace = 0;
    let told = 0;
    let width = 0;
    let height = 0;

    const place = (fraction) => {
      const ahead = fraction * walkLength;
      // A little rise and fall and sway, in step with the walk.
      const x = pathAt(ahead) + Math.sin(ahead * 0.9) * 0.03;
      const y = heightAt(x, ahead);
      camera.position.set(x, y + 1.62 + Math.sin(ahead * 1.8) * 0.018 + Math.sin(uTime.value * 0.5) * 0.012, -ahead);
      const on = ahead + 11;
      // At the end of the walk the view lifts to the crowns.
      const end = Math.max(0, (fraction - 0.88) / 0.12);
      look.set(pathAt(on) * 0.8 + x * 0.2, heightAt(pathAt(on), on) * 0.5 + y * 0.5 + 3.1 + end * end * (3 - 2 * end) * 5, -on);
      camera.lookAt(look);
      return ahead;
    };
    const draw = () => {
      if (!width || !height) return;
      const ahead = place(walked);
      if (!still.matches) lookAround(camera);
      camera.updateMatrixWorld();
      ground.update(ahead, small ? 0.6 : 1);
      trees.update(camera);
      renderer.render(scene, camera);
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
      draw();
    };
    const frame = (now) => {
      raf = 0;
      if (document.hidden || still.matches) return;
      const duration = last ? now - last : 16.7;
      last = now;
      const step = Math.min(duration, 50) / 1000;
      uTime.value += step;
      if (openRef.current && uOpen.value < 1) {
        if (!opened) {
          arrival = createArrival({ viewport, logo, ahead: walked * walkLength, uTime, uHeight });
          if (arrival) scene.add(arrival.points);
        }
        opened += step;
        uOpen.value = Math.min(1, Math.max(0, opened - waits) / gathers);
        if (arrival?.update(step, uHeight.value / height)) {
          scene.remove(arrival.points);
          arrival.dispose();
          arrival = undefined;
        }
      }
      // The page scrolls freely, and the walk trails softly behind it.
      const before = walked;
      walked += (journeyFraction() - walked) * (1 - Math.exp(-step * 5));
      // The sound follows how far the walk has come, and how fast it goes.
      pace += (Math.min(1, Math.abs(walked - before) * walkLength / step / 7) - pace) * (1 - Math.exp(-step * 3));
      if (now - told > 200) {
        told = now;
        viewport.dispatchEvent(new CustomEvent("forest-story", { detail: { walk: walked, pace } }));
      }
      if (picture.tooSlow(duration)) applySize();
      draw();
      raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (raf || document.hidden || still.matches) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };

    // Everything is drawn once, unseen behind the preloader, so it is already on the graphics card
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

    resize();
    warmUp();
    draw();
    wake();
    onReady();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const stopWatching = watchMouse();
    document.addEventListener("visibilitychange", wake);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      stopWatching();
      document.removeEventListener("visibilitychange", wake);
      scene.traverse((object) => {
        object.geometry?.dispose();
        object.material?.dispose();
      });
      renderer.dispose();
    };
  }), [onReady]);

  return <canvas ref={canvasRef} className="glow-forest block h-full w-full" />;
}
