"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import CursorGrid from "./CursorGrid";
import FadeContent from "./FadeContent";

const maxParallaxSpeed = 40; // CSS pixels per second
const minimumLoaderDuration = 2000;
const maximumLoaderDuration = 5000;

export default function HeroScene() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const [heroReady, setHeroReady] = useState(false);
  const [minimumElapsed, setMinimumElapsed] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const loading = !timedOut && !(heroReady && minimumElapsed);

  useEffect(() => {
    if (loading) return;

    const scene = sceneRef.current;
    const hero = scene?.parentElement;
    if (!scene || !hero) return;

    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    let frame = 0;
    let idleTimer = 0;
    let previousTime = 0;
    let x = 0;
    let y = 0;
    let targetX = 0;
    let targetY = 0;

    const animate = (time: number) => {
      const elapsed = previousTime ? Math.min(time - previousTime, 32) : 16;
      previousTime = time;
      const deltaX = targetX - x;
      const deltaY = targetY - y;
      const distance = Math.hypot(deltaX, deltaY);
      const maxStep = maxParallaxSpeed * elapsed / 1000;
      const settled = distance <= Math.min(0.05, maxStep);
      const blend = settled ? 1 : Math.min(1 - Math.exp(-elapsed / 140), maxStep / distance);

      x += deltaX * blend;
      y += deltaY * blend;
      scene.style.setProperty("--hero-x", `${x}px`);
      scene.style.setProperty("--hero-y", `${y}px`);

      frame = settled ? 0 : window.requestAnimationFrame(animate);
    };

    const aim = (nextX: number, nextY: number) => {
      targetX = nextX;
      targetY = nextY;
      if (frame) return;

      previousTime = 0;
      frame = window.requestAnimationFrame(animate);
    };

    const resumeDrift = () => {
      window.clearTimeout(idleTimer);
      scene.style.removeProperty("--hero-drift-state");
    };

    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !motion.matches) return;
      scene.style.setProperty("--hero-drift-state", "paused");
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(resumeDrift, 1200);

      const bounds = hero.getBoundingClientRect();
      aim(
        (0.5 - (event.clientX - bounds.left) / bounds.width) * 24,
        (0.5 - (event.clientY - bounds.top) / bounds.height) * 24,
      );
    };

    const recenter = () => {
      resumeDrift();
      if (motion.matches) aim(0, 0);
    };

    const reset = () => {
      resumeDrift();
      window.cancelAnimationFrame(frame);
      frame = 0;
      x = 0;
      y = 0;
      scene.style.removeProperty("--hero-x");
      scene.style.removeProperty("--hero-y");
    };

    hero.addEventListener("pointermove", move);
    hero.addEventListener("pointerleave", recenter);
    motion.addEventListener("change", reset);

    return () => {
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", recenter);
      motion.removeEventListener("change", reset);
      reset();
    };
  }, [loading]);

  useEffect(() => {
    const minimum = window.setTimeout(() => setMinimumElapsed(true), minimumLoaderDuration);
    const timeout = window.setTimeout(() => setTimedOut(true), maximumLoaderDuration);

    return () => {
      window.clearTimeout(minimum);
      window.clearTimeout(timeout);
    };
  }, []);

  return (
    <>
      <div ref={sceneRef} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 motion-safe:-inset-5 motion-safe:[translate:var(--hero-x,0px)_var(--hero-y,0px)]">
          <FadeContent effect="mist" trigger="mount" duration={1.8} ready={heroReady && !loading} className="absolute inset-0">
            <Image
              src="/vonnue-misty-forest-hero.png"
              alt=""
              fill
              preload
              sizes="100vw"
              className="object-cover object-[51%_center] motion-safe:animate-[hero-idle-drift_12s_ease-in-out_infinite_alternate] motion-safe:[animation-play-state:var(--hero-drift-state,running)]"
              onLoad={() => setHeroReady(true)}
              onError={() => setHeroReady(true)}
            />
          </FadeContent>
        </div>
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#0b130b70,transparent_28%,#0b130b80_50%,transparent_78%,#0b130ba6)]" />
        {!loading && <CursorGrid
          className="cursor-grid--hero"
          cellSize={60}
          color="#d9e6ae"
          gridColor="#e6ebd4"
          radius={150}
          holdTime={200}
          fadeDuration={650}
          fillOpacity={0.035}
          gridOpacity={0.025}
          maxOpacity={0.22}
          spotlight={0.22}
          intro={false}
          dpr={1}
        />}
      </div>

      {loading && (
        <div className="fixed inset-0 z-50 isolate grid place-items-center overflow-hidden bg-[#10190f] p-6 [@media(scripting:none)]:hidden">
          <div aria-hidden="true" className="absolute inset-0 -z-10">
            <Image
              src="/vonnue-loader-poster.jpg"
              alt=""
              fill
              unoptimized
              loading="eager"
              className="object-cover"
            />
            <video
              autoPlay
              muted
              playsInline
              loop
              poster="/vonnue-loader-poster.jpg"
              src="/vonnue-loader.mp4"
              className="absolute inset-0 size-full object-cover motion-reduce:hidden"
            />
            <div className="absolute inset-0 bg-[#0b130b]/60" />
            <CursorGrid
              className="cursor-grid--hero"
              color="#d9e6ae"
              gridColor="#d9e6ae"
              gridOpacity={0.08}
              maxOpacity={0.3}
              spotlight={0.2}
              clickPulse={false}
              dpr={1}
            />
          </div>
          <div role="status" className="w-full max-w-xs text-center font-mono text-white">
            <p className="text-sm font-medium text-[#d9e6ae]">Wayanad, Kerala</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight">Air Quality Index</p>
            <div aria-hidden="true" className="mx-auto my-5 h-1.5 w-44 rounded-full bg-linear-to-r from-[#83b67a] via-[#e6c879] to-[#cc806c] motion-safe:animate-pulse" />
            <p className="text-sm text-white/85">Loading scene…</p>
          </div>
        </div>
      )}
    </>
  );
}
