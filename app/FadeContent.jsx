"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/dist/ScrollTrigger";
import "./fade-content.css";

gsap.registerPlugin(ScrollTrigger);

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const noiseEffects = new Set(["dissolve", "mist", "pixel"]);
const levels = Array.from({ length: 33 }, (_, index) => 1 / (1 + Math.exp(-10.8 * (index / 32 - 0.5))));
const seconds = (value) => value > 10 ? value / 1000 : value;
const clamp = (value) => Math.min(1, Math.max(0, value));
let maskId = 0;

function noiseMask(target, effect, floor, extraBlur) {
  const { width, height } = target.getBoundingClientRect();
  const size = Math.sqrt(Math.max(width * height, 1));
  const mist = effect === "mist";
  const block = effect === "pixel" ? 2 * Math.round(Math.min(24, Math.max(6, size / 32)) / 2) : 0;
  const frequency = mist ? Math.min(0.02, Math.max(0.004, 4 / size)) : block ? 0.5 / block : 0.6;
  const edge = mist ? 0.35 : block ? 0.06 : 0.15;

  function node(name, attrs, parent) {
    const element = document.createElementNS("http://www.w3.org/2000/svg", name);
    Object.entries(attrs).forEach(([key, value]) => element.setAttribute(key, String(value)));
    parent.appendChild(element);
    return element;
  }

  const id = `fade-content-mask-${++maskId}`;
  const svg = node("svg", { width: 0, height: 0, "aria-hidden": "true", class: "fade-content__mask" }, document.body);
  const filter = node("filter", {
    id, x: "-10%", y: "-10%", width: "120%", height: "120%", "color-interpolation-filters": "sRGB",
  }, svg);
  node("feTurbulence", {
    type: "fractalNoise", baseFrequency: frequency, numOctaves: mist ? 3 : 1,
    seed: Math.floor(Math.random() * 1000), result: "noise",
  }, filter);

  let source = "noise";
  if (block) {
    const dot = block / 2 - 1;
    node("feColorMatrix", { in: source, type: "matrix", values: "1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 0 1", result: "gray" }, filter);
    node("feFlood", { x: dot, y: dot, width: 2, height: 2, "flood-color": "#000", result: "dot" }, filter);
    node("feComposite", { in: "dot", in2: "dot", width: block, height: block, result: "cell" }, filter);
    node("feTile", { in: "cell", result: "grid" }, filter);
    node("feComposite", { in: "gray", in2: "grid", operator: "in", result: "samples" }, filter);
    node("feMorphology", { in: "samples", operator: "dilate", radius: dot, result: "blocks" }, filter);
    source = "blocks";
  }
  node("feColorMatrix", {
    in: source, type: "matrix", values: "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.43 0 0 0 -0.21",
  }, filter);
  const transfer = node("feComponentTransfer", { result: "mask" }, filter);
  const curve = node("feFuncA", { type: "table" }, transfer);
  node("feComposite", { in: "SourceGraphic", in2: "mask", operator: "in" }, filter);

  const state = { progress: 0 };
  const previousFilter = target.style.filter;
  const previousVisibility = target.style.visibility;
  const blur = extraBlur + (mist ? 10 : 0);
  let lastProgress = -1;

  function render() {
    const { progress } = state;
    if (lastProgress === progress) return;
    lastProgress = progress;
    target.style.visibility = progress <= 0 && floor <= 0 ? "hidden" : "inherit";
    if (progress >= 1) {
      target.style.filter = previousFilter;
      return;
    }
    const front = progress * (1 + 2 * edge) - edge;
    curve.setAttribute("tableValues", levels.map((level) => {
      const t = clamp((level - front + edge) / (2 * edge));
      return (floor + (1 - floor) * (1 - t * t * (3 - 2 * t))).toFixed(3);
    }).join(" "));
    target.style.filter = `url(#${id}) blur(${(blur * (1 - progress)).toFixed(2)}px)`;
  }

  render();
  return {
    state, render,
    remove() {
      svg.remove();
      target.style.filter = previousFilter;
      target.style.visibility = previousVisibility;
    },
  };
}

function looks(effect, blur, opacity) {
  const fade = { from: { autoAlpha: opacity }, to: { autoAlpha: 1 }, share: 1 };
  if (effect === "focus") {
    return [
      { ...fade, share: 0.6 },
      { from: { filter: `blur(${12 + blur}px)`, scale: 0.97 }, to: { filter: "blur(0px)", scale: 1 }, share: 1 },
    ];
  }
  if (effect === "develop") {
    return [
      { ...fade, share: 0.5 },
      { from: { filter: `grayscale(1) contrast(0.55) brightness(1.3) blur(${blur}px)` },
        to: { filter: "grayscale(0) contrast(1) brightness(1) blur(0px)" }, share: 1 },
    ];
  }
  if (blur > 0) {
    fade.from.filter = `blur(${blur}px)`;
    fade.to.filter = "blur(0px)";
  }
  return [fade];
}

/**
 * @param {{
 *   children: import("react").ReactNode, ready?: boolean, container?: string | HTMLElement,
 *   effect?: "fade" | "focus" | "develop" | "dissolve" | "mist" | "pixel",
 *   blur?: boolean | number, duration?: number, ease?: string, delay?: number,
 *   threshold?: number, initialOpacity?: number, stagger?: number,
 *   staggerFrom?: "start" | "end" | "center" | "edges" | "random",
 *   trigger?: "scroll" | "mount", once?: boolean, exit?: boolean, scrub?: boolean | number,
 *   disappearAfter?: number, disappearDuration?: number, disappearEase?: string,
 *   onStart?: () => void, onComplete?: () => void, onDisappearanceComplete?: () => void,
 *   className?: string, style?: import("react").CSSProperties
 * }} props
 */
export default function FadeContent({
  children, ready = true, container, effect = "fade", blur = false,
  duration = 1, ease = "power2.out", delay = 0, threshold = 0.1, initialOpacity = 0,
  stagger = 0, staggerFrom = "start", trigger = "scroll", once = true, exit = false,
  scrub = false, disappearAfter = 0, disappearDuration = 0.5, disappearEase = "power2.in",
  onStart, onComplete, onDisappearanceComplete, className = "", style,
}) {
  const ref = useRef(null);
  const callbacks = useRef({});

  useBrowserLayoutEffect(() => {
    callbacks.current = { onStart, onComplete, onDisappearanceComplete };
  }, [onStart, onComplete, onDisappearanceComplete]);

  useBrowserLayoutEffect(() => {
    const element = ref.current;
    if (!element || !ready) return;
    const preference = gsap.matchMedia(element);

    preference.add({
      motion: "(prefers-reduced-motion: no-preference)",
      reduced: "(prefers-reduced-motion: reduce)",
    }, ({ conditions }) => {
      if (conditions.reduced) {
        callbacks.current.onComplete?.();
        return;
      }

      const targets = stagger > 0 && element.children.length ? Array.from(element.children) : [element];
      const opacity = clamp(initialOpacity);
      const blurAmount = blur === true ? 10 : Math.max(0, Number(blur) || 0);
      const noisy = noiseEffects.has(effect);
      const masks = noisy ? targets.map((target) => noiseMask(target, effect, opacity, blurAmount)) : [];
      const proxies = masks.map(({ state }) => state);
      const eye = noisy ? [] : looks(effect, blurAmount, opacity);
      const draw = () => masks.forEach((mask) => mask.render());
      const staggerVars = stagger > 0 ? { stagger: { each: seconds(stagger), from: staggerFrom } } : {};
      const revealDuration = Math.max(0.01, seconds(duration));
      const scrubbing = Boolean(scrub) && trigger !== "mount";
      const replay = !once || exit;
      const disappear = disappearAfter > 0 && !replay && !scrubbing;

      const timeline = gsap.timeline({
        paused: true,
        onStart: () => callbacks.current.onStart?.(),
        onComplete: () => callbacks.current.onComplete?.(),
      });
      const position = scrubbing ? 0 : Math.max(0, seconds(delay));

      if (noisy) {
        timeline.fromTo(proxies, { progress: 0 }, {
          progress: 1, duration: revealDuration, ease, ...staggerVars, onUpdate: draw,
        }, position);
      } else {
        eye.forEach(({ from, to, share }) => {
          timeline.fromTo(targets, from, { ...to, duration: revealDuration * share, ease, ...staggerVars }, position);
        });
      }

      if (disappear) {
        const out = {
          duration: Math.max(0.01, seconds(disappearDuration)), ease: disappearEase, ...staggerVars,
        };
        const conceal = gsap.timeline({ onComplete: () => callbacks.current.onDisappearanceComplete?.() });
        if (noisy) conceal.to(proxies, { ...out, progress: 0, onUpdate: draw });
        else eye.forEach(({ from }) => conceal.to(targets, { ...from, ...out }, 0));
        timeline.call(() => callbacks.current.onComplete?.()).add(conceal, `+=${seconds(disappearAfter)}`);
        timeline.eventCallback("onComplete", null);
      }

      if (trigger === "mount") timeline.play();
      else {
        const source = container || document.getElementById("snap-main-container");
        const scroller = typeof source === "string" ? document.querySelector(source) : source;
        const start = `top ${(1 - clamp(threshold)) * 100}%`;
        ScrollTrigger.create({
          trigger: element,
          scroller,
          animation: timeline,
          start: `clamp(${start})`,
          end: exit ? `bottom ${clamp(threshold) * 100}%` : "bottom top",
          scrub: scrubbing ? scrub : false,
          once: !replay && !scrubbing,
          toggleActions: exit ? "play reverse play reverse" : replay ? "play none none reverse" : "play none none none",
        });
      }

      return () => masks.forEach((mask) => mask.remove());
    });

    return () => preference.revert();
  }, [ready, container, effect, blur, duration, ease, delay, threshold, initialOpacity, stagger, staggerFrom, trigger, once, exit, scrub, disappearAfter, disappearDuration, disappearEase]);

  return (
    <div ref={ref} className={`fade-content ${className}`} data-waiting={!ready || undefined} style={style}>
      {children}
    </div>
  );
}
