"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import "./decrypted-text.css";

const defaultCharacters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!@#$%^&*()_+";
const isSpace = (character) => /\s/.test(character);

function orderLetters(indices, direction, length) {
  const order = [...indices];
  if (direction === "end") return order.reverse();
  if (direction === "center") {
    const middle = (length - 1) / 2;
    return order.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle));
  }
  if (direction === "random") {
    for (let index = order.length - 1; index > 0; index--) {
      const swap = Math.floor(Math.random() * (index + 1));
      [order[index], order[swap]] = [order[swap], order[index]];
    }
  }
  return order;
}

function getPool(letters, characters, originalOnly) {
  const original = letters.filter((letter) => !isSpace(letter));
  return originalOnly || !characters ? [...new Set(original)] : Array.from(characters);
}

/**
 * @param {{
 *   text: string, speed?: number, maxIterations?: number, sequential?: boolean,
 *   revealDirection?: "start" | "end" | "center" | "random",
 *   useOriginalCharsOnly?: boolean, characters?: string, className?: string,
 *   parentClassName?: string, encryptedClassName?: string,
 *   animateOn?: "view" | "hover" | "inViewHover" | "click",
 *   clickMode?: "once" | "toggle", effect?: "scramble" | "flip" | "fade",
 *   scrambleColor?: string, loop?: boolean, loopDelay?: number, hoverRadius?: number
 * }} props
 */
export default function DecryptedText(props) {
  return <DecryptedTextRun key={JSON.stringify(props)} {...props} />;
}

function DecryptedTextRun({
  text,
  speed = 50,
  maxIterations = 10,
  sequential = false,
  revealDirection = "start",
  useOriginalCharsOnly = false,
  characters = defaultCharacters,
  className = "",
  parentClassName = "",
  encryptedClassName = "",
  animateOn = "hover",
  clickMode = "once",
  effect = "scramble",
  scrambleColor = "",
  loop = false,
  loopDelay = 2000,
  hoverRadius = 0,
}) {
  const root = useRef(null);
  const cells = useRef([]);
  const controls = useRef(null);
  const reduced = useReducedMotion();
  const hoverable = animateOn === "hover" || animateOn === "inViewHover";
  const startsHidden = animateOn !== "hover";
  const local = hoverable && hoverRadius > 0;
  const [frame, setFrame] = useState(() => {
    const letters = Array.from(text);
    const pool = getPool(letters, characters, useOriginalCharsOnly);
    return letters.map((letter, index) => startsHidden && !isSpace(letter)
      ? pool[(letter.codePointAt(0) + index * 7) % pool.length]
      : null);
  });

  useEffect(() => {
    const letters = Array.from(text);
    const pool = getPool(letters, characters, useOriginalCharsOnly);
    const indices = letters.flatMap((letter, index) => isSpace(letter) ? [] : [index]);
    if (!indices.length || reduced) return;

    const step = Math.max(16, speed);
    const iterations = Math.max(1, maxIterations);
    const heat = new Map();
    const mask = letters.map((letter) => !startsHidden || isSpace(letter));
    let visible = !loop;
    let played = false;
    let forward = !startsHidden;
    let run;
    let ticker;
    let hold;
    let pending;

    function paint() {
      setFrame(letters.map((letter, index) => isSpace(letter) || (mask[index] && !heat.has(index))
        ? null
        : pool[Math.floor(Math.random() * pool.length)]));
    }

    function tick() {
      if (!visible) return;
      heat.forEach((remaining, index) => {
        if (remaining <= 1) heat.delete(index);
        else heat.set(index, remaining - 1);
      });
      if (run) {
        const { queue } = run;
        if (sequential || !forward) {
          const count = sequential ? 1 : Math.ceil(indices.length / iterations);
          queue.splice(0, count).forEach((index) => { mask[index] = forward; });
        } else if (++run.iteration >= iterations) {
          queue.splice(0).forEach((index) => { mask[index] = true; });
        }
        if (!queue.length) {
          run = undefined;
          if (loop) {
            hold = window.setTimeout(() => {
              if (visible) start(!forward);
              else pending = !forward;
            }, forward ? Math.max(0, loopDelay) : step);
          }
        }
      }
      paint();
      if (!run && !heat.size) {
        window.clearInterval(ticker);
        ticker = undefined;
      }
    }

    function ensureTicker() {
      if (ticker === undefined) ticker = window.setInterval(tick, step);
    }

    function start(reveal, hideFirst = false) {
      window.clearTimeout(hold);
      pending = undefined;
      forward = reveal;
      if (hideFirst) indices.forEach((index) => { mask[index] = false; });
      const order = orderLetters(indices, revealDirection, letters.length);
      const queue = (reveal ? order : order.reverse()).filter((index) => mask[index] !== reveal);
      run = queue.length ? { queue, iteration: 0 } : undefined;
      paint();
      if (run) ensureTicker();
    }

    controls.current = {
      enter() {
        if (!run && !local) start(true, true);
      },
      move(event) {
        if (!local) return;
        indices.forEach((index) => {
          const rect = cells.current[index]?.getBoundingClientRect();
          if (!rect) return;
          const distance = Math.hypot(event.clientX - rect.x - rect.width / 2, event.clientY - rect.y - rect.height / 2);
          if (distance < hoverRadius) heat.set(index, 1 + Math.ceil(iterations * (1 - distance / hoverRadius)));
        });
        if (heat.size) ensureTicker();
      },
      click() {
        if (clickMode === "toggle") start(!forward);
        else if (!forward) start(true);
      },
    };

    const viewTrigger = animateOn === "view" || animateOn === "inViewHover";
    let observer;
    if ((viewTrigger || loop) && typeof IntersectionObserver !== "undefined" && root.current) {
      observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (!visible) return;
        if (viewTrigger && !played) {
          played = true;
          start(true);
        } else if (pending !== undefined) start(pending);
        if (!loop) observer.disconnect();
      }, { threshold: 0.1 });
      observer.observe(root.current);
    } else {
      visible = true;
      if (viewTrigger) hold = window.setTimeout(() => start(true), 0);
    }

    return () => {
      controls.current = null;
      observer?.disconnect();
      window.clearInterval(ticker);
      window.clearTimeout(hold);
    };
  }, [animateOn, characters, clickMode, hoverRadius, local, loop, loopDelay, maxIterations, reduced, revealDirection, sequential, speed, startsHidden, text, useOriginalCharsOnly]);

  const words = [];
  let index = 0;
  for (const token of text.split(/(\s+)/)) {
    if (!token) continue;
    const letters = Array.from(token).map((character) => ({ character, index: index++ }));
    words.push({ token, letters });
  }
  const clickable = animateOn === "click";

  return (
    <motion.span
      ref={root}
      className={`decrypted-text ${parentClassName}`}
      role={clickable ? "button" : undefined}
      tabIndex={clickable ? 0 : undefined}
      onClick={clickable ? () => controls.current?.click() : undefined}
      onKeyDown={clickable ? (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          controls.current?.click();
        }
      } : undefined}
      onPointerEnter={hoverable ? () => controls.current?.enter() : undefined}
      onPointerMove={local ? (event) => controls.current?.move(event) : undefined}
    >
      <span className="sr-only">{text}</span>
      <span className="decrypted-text__still" aria-hidden="true">{text}</span>
      <span className="decrypted-text__animation" aria-hidden="true">
        {words.map(({ token, letters }) => isSpace(token) ? token : (
          <span key={letters[0].index} className="decrypted-text__word">
            {letters.map(({ character, index }) => {
              const glyph = frame[index];
              const scrambled = glyph != null;
              return (
                <span key={index} ref={(node) => { cells.current[index] = node; }} className="decrypted-text__cell">
                  <span className="decrypted-text__ghost">{character}</span>
                  <motion.span
                    key={effect === "flip" ? glyph ?? "revealed" : "glyph"}
                    className={`decrypted-text__glyph ${scrambled ? encryptedClassName : className}`}
                    style={{ color: scrambled ? scrambleColor || undefined : undefined }}
                    initial={effect === "flip" && !reduced ? { rotateX: scrambled ? 65 : 90, opacity: 0 } : false}
                    animate={{ rotateX: 0, opacity: effect === "fade" && scrambled ? 0.38 : 1 }}
                    transition={effect === "flip" ? { type: "spring", duration: 0.38, bounce: 0.25 } : { duration: 0.22 }}
                  >
                    {glyph ?? character}
                  </motion.span>
                </span>
              );
            })}
          </span>
        ))}
      </span>
    </motion.span>
  );
}
