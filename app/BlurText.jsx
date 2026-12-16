"use client";

import { motion, MotionConfig } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import "./blur-text.css";

const axes = { top: ["y", -1], bottom: ["y", 1], left: ["x", -1], right: ["x", 1] };
const easeOut = [0.33, 1, 0.68, 1];
const easeInOut = [0.65, 0, 0.35, 1];
const easeIn = [0.55, 0, 0.9, 0.45];
const movementKeys = ["x", "y", "scale", "rotateX", "rotateY", "skewX"];
const blurTo = (value) => `blur(${Math.max(0, value)}px)`;

function buildEffect(effect, direction, blur, distance) {
  const [axis, sign] = axes[direction] ?? axes.top;
  const translation = sign * distance;
  const frame = (softness, opacity, movement) => ({
    filter: blurTo(blur * softness), opacity, ...movement,
  });
  const finish = (movement) => frame(0, 1, movement);

  switch (effect) {
    case "zoom":
      return {
        from: frame(1.2, 0, { scale: 1.4, [axis]: translation * 0.35 }),
        steps: [frame(0.2, 0.9, { scale: 0.97, [axis]: -translation * 0.03 }), finish({ scale: 1, [axis]: 0 })],
        exit: frame(1, 0, { scale: 0.82, [axis]: -translation * 0.2 }),
        times: [0, 0.6, 1], fade: easeOut, bounce: 0.25, settle: 0.5, exitEase: easeIn,
      };
    case "tilt": {
      const rotate = axis === "y" ? "rotateX" : "rotateY";
      const lean = axis === "y" ? -sign : sign;
      const tilt = (angle, offset) => ({
        [rotate]: lean * angle, [axis]: translation * offset, transformPerspective: 600,
      });
      return {
        from: frame(1, 0, tilt(55, 0.5)),
        steps: [frame(0.15, 0.95, tilt(-8, -0.04)), finish(tilt(0, 0))],
        exit: frame(1, 0, tilt(-40, -0.3)),
        origin: { originX: axis === "x" && sign < 0 ? 0 : 0.5, originY: axis === "y" && sign < 0 ? 0 : 0.5 },
        times: [0, 0.6, 1], fade: easeOut, bounce: 0.3, settle: 0.8, exitEase: easeIn,
      };
    }
    case "focus": {
      const soft = frame(1.4, 0.32, { scale: 1.12 });
      return {
        from: soft,
        steps: [frame(0.1, 0.95, { scale: 0.995 }), finish({ scale: 1 })],
        exit: soft,
        times: [0, 0.72, 1], fade: easeInOut, bounce: null, settle: 1, exitEase: easeInOut,
      };
    }
    case "drift": {
      const horizontal = (direction === "right" ? 1 : -1) * distance;
      return {
        from: frame(1, 0, { x: horizontal * 1.6, y: axis === "y" ? translation * 0.3 : 0, skewX: 28 * Math.sign(horizontal) }),
        steps: [frame(0.15, 0.95, { x: -horizontal * 0.06, y: 0, skewX: -7 * Math.sign(horizontal) }), finish({ x: 0, y: 0, skewX: 0 })],
        exit: frame(1, 0, { x: -horizontal * 1.2, y: 0, skewX: 20 * Math.sign(horizontal) }),
        times: [0, 0.62, 1], fade: easeOut, bounce: 0.3, settle: 0.55, exitEase: easeIn,
      };
    }
    default:
      return {
        from: frame(1, 0, { [axis]: translation }),
        steps: [frame(0.5, 0.5, { [axis]: -translation / 10 }), finish({ [axis]: 0 })],
        exit: frame(1, 0, { [axis]: -translation * 0.6 }),
        times: [0, 0.5, 1], fade: "linear", bounce: 0.35, settle: 0.5, exitEase: easeIn,
      };
  }
}

function buildRanks(count, order, text) {
  const ranks = Array.from({ length: count }, (_, index) => index);
  if (order === "end") return ranks.reverse();
  if (order === "center") {
    const center = (count - 1) / 2;
    return ranks.map((index) => Math.abs(index - center) - (count % 2 === 0 ? 0.5 : 0));
  }
  if (order === "random") {
    let seed = 2166136261;
    for (let index = 0; index < text.length; index++) {
      seed = Math.imul(seed ^ text.charCodeAt(index), 16777619) >>> 0;
    }
    const shuffled = [...ranks];
    for (let index = count - 1; index > 0; index--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const swap = Math.floor((seed / 4294967296) * (index + 1));
      [shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]];
    }
    shuffled.forEach((piece, rank) => { ranks[piece] = rank; });
  }
  return ranks;
}

/**
 * @param {{
 *   as?: import("react").ElementType, id?: string, text?: string,
 *   effect?: "blur" | "zoom" | "tilt" | "focus" | "drift",
 *   animateBy?: "words" | "letters", direction?: "top" | "bottom" | "left" | "right",
 *   staggerFrom?: "start" | "center" | "end" | "random",
 *   trigger?: "view" | "load" | "hover" | "click",
 *   delay?: number, stepDuration?: number, loop?: boolean, loopDelay?: number,
 *   blur?: number, distance?: number, color?: string, fromColor?: string,
 *   focusOnHover?: boolean, threshold?: number, rootMargin?: string,
 *   animationFrom?: Record<string, string | number>,
 *   animationTo?: Record<string, string | number>[],
 *   easing?: import("motion/react").Transition["ease"], className?: string,
 *   onAnimationComplete?: () => void
 * }} props
 */
export default function BlurText({
  as: Tag = "p",
  id,
  text = "",
  effect = "blur",
  animateBy = "words",
  direction = "top",
  staggerFrom = "start",
  trigger = "view",
  delay = 200,
  stepDuration = 0.35,
  loop = false,
  loopDelay = 2,
  blur = 10,
  distance = 50,
  color,
  fromColor,
  focusOnHover = false,
  threshold = 0.1,
  rootMargin = "0px",
  animationFrom,
  animationTo,
  easing,
  className = "",
  onAnimationComplete,
}) {
  const ref = useRef(null);
  const interactive = trigger === "hover" || trigger === "click";
  const [phase, setPhase] = useState(() => interactive ? "rest" : trigger === "load" ? "in" : "from");
  const [focusWord, setFocusWord] = useState(-1);
  const settledRef = useRef(interactive);
  const completeRef = useRef(onAnimationComplete);

  useEffect(() => {
    completeRef.current = onAnimationComplete;
  }, [onAnimationComplete]);

  const fx = useMemo(() => buildEffect(effect, direction, blur, distance), [effect, direction, blur, distance]);
  const from = animationFrom ?? fx.from;
  const steps = animationTo ?? fx.steps;
  const rest = steps.at(-1) ?? from;
  const custom = Boolean(animationFrom || animationTo || easing);
  const keyframes = useMemo(() => {
    const snapshots = [from, ...(custom ? steps : [rest])];
    const keys = new Set(snapshots.flatMap(Object.keys));
    return Object.fromEntries([...keys].map((key) => [key, snapshots.map((snapshot) => snapshot[key] ?? null)]));
  }, [from, steps, rest, custom]);

  const groups = useMemo(() => {
    let index = 0;
    const words = text.split(" ");
    return words.map((word, wordIndex) => {
      const pieces = animateBy === "words" ? [word] : Array.from(word);
      if (wordIndex < words.length - 1) {
        if (animateBy === "words") pieces[0] += "\u00a0";
        else pieces.push("\u00a0");
      }
      return pieces.map((content) => ({ content, index: index++ }));
    });
  }, [text, animateBy]);
  const count = groups.reduce((total, group) => total + group.length, 0);
  const ranks = useMemo(() => buildRanks(count, staggerFrom, text), [count, staggerFrom, text]);
  const maxRank = Math.max(0, ...ranks);
  const stagger = Math.max(0, delay) / 1000;
  const duration = stepDuration * steps.length;
  const exitDuration = stepDuration * 1.3;
  const exitStagger = stagger * 0.4;
  const inTime = (duration * (custom ? 1 : Math.max(1, fx.settle * 2.2)) + maxRank * stagger) * 1000;
  const outTime = (exitDuration + maxRank * exitStagger) * 1000;

  useEffect(() => {
    if (phase !== "from" || !ref.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setPhase("in");
        observer.disconnect();
      }
    }, { threshold, rootMargin });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [phase, threshold, rootMargin]);

  useEffect(() => {
    let timer;
    if (phase === "in") {
      settledRef.current = false;
      timer = window.setTimeout(() => {
        settledRef.current = true;
        completeRef.current?.();
        if (loop) timer = window.setTimeout(() => setPhase("out"), Math.max(0, loopDelay) * 1000);
      }, inTime);
    } else if (phase === "rest" && loop) {
      timer = window.setTimeout(() => setPhase("out"), Math.max(0, loopDelay) * 1000);
    } else if (phase === "out") {
      settledRef.current = false;
      timer = window.setTimeout(() => setPhase("in"), outTime);
    }
    return () => window.clearTimeout(timer);
  }, [phase, loop, loopDelay, inTime, outTime]);

  const replay = () => {
    if (phase !== "out" && phase !== "from") setPhase("out");
  };
  const targets = { in: keyframes, out: animationFrom ?? fx.exit, rest, from };
  const times = animationTo ? Array.from({ length: steps.length + 1 }, (_, index) => index / Math.max(1, steps.length)) : fx.times;
  const tint = fromColor && (phase === "from" || phase === "out");

  function transitionFor(rank) {
    if (phase === "out") return { duration: exitDuration, ease: fx.exitEase, delay: rank * exitStagger };
    if (phase !== "in") return { duration: 0 };
    const delay = rank * stagger;
    if (custom) return { duration, times, delay, ease: easing ?? "linear" };
    const transition = { duration, delay, ease: fx.fade };
    if (fx.bounce !== null) {
      const spring = { type: "spring", visualDuration: duration * fx.settle, bounce: fx.bounce, delay };
      movementKeys.forEach((key) => {
        if (key in from) transition[key] = spring;
      });
    }
    return transition;
  }

  return (
    <MotionConfig reducedMotion="user">
      <Tag
        id={id}
        ref={ref}
        className={`blur-text ${className}`}
        style={{ color, cursor: trigger === "click" ? "pointer" : undefined }}
        onPointerEnter={trigger === "hover" ? () => { if (settledRef.current) replay(); } : undefined}
        onClick={trigger === "click" ? replay : undefined}
      >
        <span className="sr-only">{text}</span>
        {groups.map((group, word) => (
          <span
            aria-hidden="true"
            key={word}
            className="blur-text__word"
            style={focusOnHover && focusWord !== -1 && focusWord !== word ? {
              filter: blurTo(Math.min(6, Math.max(2, blur * 0.3))), opacity: 0.3,
            } : undefined}
            onPointerEnter={focusOnHover ? () => setFocusWord(word) : undefined}
            onPointerLeave={focusOnHover ? () => setFocusWord(-1) : undefined}
          >
            {group.map(({ content, index }) => (
              <motion.span
                key={index}
                className="blur-text__piece"
                style={{
                  ...(!custom ? fx.origin : undefined),
                  color: tint ? fromColor : undefined,
                  transition: fromColor ? `color ${duration * 0.9}s ease-out ${ranks[index] * stagger}s` : undefined,
                }}
                initial={interactive ? false : from}
                animate={targets[phase]}
                transition={transitionFor(ranks[index])}
              >
                {content}
              </motion.span>
            ))}
          </span>
        ))}
      </Tag>
    </MotionConfig>
  );
}
