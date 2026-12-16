"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import CursorGrid from "./CursorGrid";
import FadeContent from "./FadeContent";
import Noise from "./Noise";

const maxParallaxSpeed = 40; // CSS pixels per second
const showLoader = false;
const minimumLoaderDuration = 2000;
const maximumLoaderDuration = 5000;
const loaderCompletionDuration = 160;

function LoaderCount({ complete, fontClassName }: { complete: boolean; fontClassName: string }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (complete) return;
    const start = performance.now();
    const timer = window.setInterval(() => {
      const elapsed = performance.now() - start;
      setProgress(Math.min(99, Math.floor(elapsed / minimumLoaderDuration * 100)));
      if (elapsed >= minimumLoaderDuration) window.clearInterval(timer);
    }, 32);
    return () => window.clearInterval(timer);
  }, [complete]);

  return (
    <div
      aria-hidden="true"
      className={`${fontClassName} absolute bottom-4 left-4 text-[clamp(3.5rem,12vw,11rem)] leading-none font-semibold tracking-[-0.055em] text-white tabular-nums sm:bottom-6 sm:left-6`}
    >
      {complete ? 100 : progress}%
    </div>
  );
}

export default function HeroScene({ titleFontClassName }: { titleFontClassName: string }) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const [heroReady, setHeroReady] = useState(false);
  const [minimumElapsed, setMinimumElapsed] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [loaderDismissed, setLoaderDismissed] = useState(false);
  const loading = showLoader && !loaderDismissed;
  const loaderComplete = showLoader && (timedOut || (heroReady && minimumElapsed));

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
    if (!showLoader) return;

    const minimum = window.setTimeout(() => setMinimumElapsed(true), minimumLoaderDuration);
    const timeout = window.setTimeout(() => setTimedOut(true), maximumLoaderDuration - loaderCompletionDuration);

    return () => {
      window.clearTimeout(minimum);
      window.clearTimeout(timeout);
    };
  }, []);

  useEffect(() => {
    if (!loaderComplete) return;
    const timer = window.setTimeout(() => setLoaderDismissed(true), loaderCompletionDuration);
    return () => window.clearTimeout(timer);
  }, [loaderComplete]);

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
            <Noise opacity={0.16} size={1} fps={12} blendMode="overlay" contrast={0.6} />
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
        <div className="fixed inset-0 z-50 isolate overflow-hidden bg-[#10190f] [@media(scripting:none)]:hidden">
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
          <p role="status" className="sr-only">Loading Air Quality Index scene…</p>
          <LoaderCount complete={loaderComplete} fontClassName={titleFontClassName} />
        </div>
      )}
    </>
  );
}
