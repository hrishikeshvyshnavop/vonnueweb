"use client";

import { useEffect, useRef } from "react";

/** A light starfield for the preloader: twinkling stars drifting slowly, drawn on a canvas. */
export default function IntroStarfield() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tints = ["#f4f1e6", "#dfe8f0", "#c9d9e3", "#e9e3c8", "#bcd0c4"];
    let stars: { x: number; y: number; size: number; depth: number; phase: number; speed: number; tint: string }[] = [];
    let width = 0;
    let height = 0;
    let frame = 0;

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = Math.round(Math.min(420, (width * height) / 3600));
      stars = Array.from({ length: count }, () => {
        const depth = Math.random() ** 2.2;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          size: 0.35 + depth * 1.35,
          depth,
          phase: Math.random() * Math.PI * 2,
          speed: 0.6 + Math.random() * 1.8,
          tint: tints[Math.floor(Math.random() * tints.length)],
        };
      });
    };

    const draw = (time: number) => {
      const seconds = time / 1000;
      context.clearRect(0, 0, width, height);
      for (const star of stars) {
        // Nearer stars drift a little faster, so the field has depth.
        const x = (star.x - seconds * (1.5 + star.depth * 7) + width) % width;
        const twinkle = still ? 0.8 : 0.55 + 0.45 * Math.sin(seconds * star.speed + star.phase);
        context.globalAlpha = (0.25 + star.depth * 0.65) * twinkle;
        context.fillStyle = star.tint;
        context.beginPath();
        context.arc(x, star.y, star.size, 0, Math.PI * 2);
        context.fill();
        if (star.depth > 0.75) {
          // The brightest stars get a soft halo.
          context.globalAlpha *= 0.18;
          context.beginPath();
          context.arc(x, star.y, star.size * 3.2, 0, Math.PI * 2);
          context.fill();
        }
      }
      context.globalAlpha = 1;
      if (!still) frame = window.requestAnimationFrame(draw);
    };

    // The preloader starts hidden, so size the field whenever the canvas gets (or changes) size.
    const onResize = () => {
      resize();
      if (still) draw(0);
    };
    const observer = new ResizeObserver(onResize);
    observer.observe(canvas);
    frame = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="forest-intro__stars" />;
}
