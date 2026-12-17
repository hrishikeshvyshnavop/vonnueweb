"use client";

import { useEffect, useRef, useState } from "react";
import FadeContent from "./FadeContent";
import IntroStarfield from "./intro-starfield";
import "./forest-intro.css";

const phrase = "It starts with a seed.";

/**
 * The preloader. The phrase clears out of mist while the scene loads; once it has loaded, an
 * Enter button appears, and the site opens only when the visitor chooses to go in.
 */
export default function ForestIntro({
  fontClassName,
  ready,
  leaving,
  showText,
  onEnter,
  onFinish,
}: {
  fontClassName: string;
  ready: boolean;
  leaving: boolean;
  showText: boolean;
  onEnter: () => void;
  onFinish: () => void;
}) {
  const introRef = useRef<HTMLDivElement>(null);
  const [textShown, setTextShown] = useState(false);
  const canEnter = ready && textShown;

  useEffect(() => {
    const intro = introRef.current;
    if (!intro) return;
    intro.setAttribute("data-active", "");
    return () => intro.removeAttribute("data-active");
  }, []);

  useEffect(() => {
    // The mist normally reports when the phrase is clear; this covers it if it never does.
    const fallback = window.setTimeout(() => setTextShown(true), 2600);
    return () => window.clearTimeout(fallback);
  }, []);

  useEffect(() => {
    if (!canEnter || leaving) return;
    // Any key opens the site, except Tab and lone modifier keys, which keyboard users need.
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || ["Tab", "Shift", "Control", "Alt", "Meta", "CapsLock"].includes(event.key)) return;
      event.preventDefault();
      onEnter();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canEnter, leaving, onEnter]);

  return (
    <div ref={introRef} className={`forest-intro ${fontClassName}`} data-leaving={leaving || undefined}>
      <div className="forest-intro__panel" data-enterable={canEnter || undefined} onClick={() => {
        // A click or tap anywhere opens the site once it has loaded.
        if (canEnter && !leaving) onEnter();
      }} onAnimationEnd={(event) => {
        if (leaving && event.target === event.currentTarget && event.animationName === "forest-intro-open") {
          onFinish();
        }
      }}>
        <IntroStarfield />
        <div className="forest-intro__content">
          {showText && <div role="status">
            <span className="sr-only">{phrase}</span>
            {/* The phrase clears out of drifting mist, the same effect the forest scene opens with. */}
            <FadeContent
              effect="mist"
              trigger="mount"
              duration={1.7}
              delay={0.15}
              blur={6}
              ease="power2.out"
              onComplete={() => setTextShown(true)}
              className="forest-intro__caption"
            >
              <p aria-hidden="true">{phrase}</p>
            </FadeContent>
          </div>}
        </div>
        <div className="forest-intro__action" data-state={canEnter ? "ready" : "loading"}>
          <p className="forest-intro__loading" aria-live="polite">{canEnter ? "" : "Loading"}</p>
          <button
            type="button"
            className="forest-intro__enter"
            disabled={!canEnter || leaving}
            tabIndex={canEnter ? 0 : -1}
          >
            <span className="forest-intro__prompt--keys">Press any key to enter</span>
            <span className="forest-intro__prompt--touch">Tap to enter</span>
          </button>
        </div>
      </div>
    </div>
  );
}
