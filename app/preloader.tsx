"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { endOpening, openSound } from "./sound";
import "./forest-intro.css";
import "./preloader.css";

const sentence = "Long before us, there was a forest. It grew slowly, held together, and lasted.";

// In milliseconds.
const typingFrom = 500;
const buildFrom = 1300;
const restAtEnd = 1100;

/** The sentence word by word, each letter with the moment it is typed: at an uneven pace, as by hand, with a rest after each comma and stop. */
const typed = (() => {
  let at = typingFrom;
  let count = 0;
  const words = sentence.split(" ").map((word) => [...word].map((letter, index, letters) => {
    const own = { letter, at: Math.round(at) };
    const chance = Math.abs(Math.sin(++count * 12.9898) * 43758.5453) % 1;
    at += 26 + 34 * chance + (index === letters.length - 1 ? 24 : 0);
    if (letter === ",") at += 190;
    if (letter === ".") at += 420;
    return own;
  }));
  const letters = words.flat();
  return {
    // Each letter holds the cursor until the next one comes; the last keeps it.
    words: words.map((word) => word.map((own) => ({ ...own, holds: letters[letters.indexOf(own) + 1] ? letters[letters.indexOf(own) + 1].at - own.at : 0 }))),
    letters,
    end: letters.at(-1)!.at,
  };
})();

/** Whether the sentence has already been read on this visit: it is shown on the first load only. */
const openedBefore = () => {
  try { return sessionStorage.getItem("vonnue-opened") !== null; } catch { return false; }
};

/**
 * The preloader: one sentence that types itself while the forest is built, after thebrain.aquest.it. When
 * all has loaded it clears on the misty hill. The typing is all opacity animations in the stylesheet, so it
 * keeps its pace while building holds the page up. It is part of the server's page, so it is up before any
 * script runs.
 */
export default function Preloader({
  ready,
  leaving,
  onTextShown,
  onEnter,
  onFinish,
}: {
  ready: boolean;
  leaving: boolean;
  /** The typing is under way, so the heavy work can start. */
  onTextShown: () => void;
  onEnter: () => void;
  onFinish: () => void;
}) {
  const [read, setRead] = useState(false);
  const done = ready && read;
  const lastLetter = useRef<HTMLSpanElement>(null);

  useEffect(() => (openedBefore() ? undefined : openSound({
    letters: typed.letters,
    // From the typing's own clock, which started before any script did. The browser drops an animation once
    // it is over, so it is the last letter's; after that there is nothing left to hear.
    elapsed: async () => {
      const typing = lastLetter.current?.getAnimations()[0];
      await typing?.ready;
      const start = typing?.startTime;
      return typeof start === "number" ? performance.now() - start : undefined;
    },
  })), []);

  useEffect(() => {
    if (!leaving) return;
    endOpening();
    try { sessionStorage.setItem("vonnue-opened", "1"); } catch { /* It is only shown again. */ }
  }, [leaving]);

  useEffect(() => {
    // Later on there is only the dark, until the hill is there.
    const before = openedBefore();
    if (before) document.body.dataset.returning = "";
    const timers = [
      window.setTimeout(onTextShown, before ? 0 : buildFrom),
      // With reduced motion nothing is typed, and there is only the sentence to read.
      window.setTimeout(() => setRead(true), before ? 0 : window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 2500 : typed.end + restAtEnd),
    ];
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [onTextShown]);

  useEffect(() => {
    if (done) onEnter();
  }, [done, onEnter]);

  return (
    <div className="forest-intro preloader" data-active="" data-leaving={leaving || undefined}>
      <div className="preloader__panel" onAnimationEnd={(event) => {
        if (leaving && event.target === event.currentTarget && event.animationName === "preloader-open") onFinish();
      }}>
        <p role="status" className="sr-only">Loading</p>
        {/* eslint-disable-next-line @next/next/no-img-element -- a small inline SVG logo */}
        <img className="preloader__logo" src="/vonnue-logo.svg" alt="" width={418} height={68} />
        <p className="preloader__text" aria-hidden="true">
          {typed.words.map((word, index) => (
            <span key={index}>
              <span className="preloader__word">
                {word.map(({ letter, at, holds }) => (
                  <span key={at} ref={holds ? undefined : lastLetter} data-last={!holds || undefined} style={{ "--at": `${at}ms`, "--holds": `${holds}ms` } as CSSProperties}>{letter}</span>
                ))}
              </span>{" "}
              {word.at(-1)!.letter === "." && <br />}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}
