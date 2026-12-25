"use client";

import { useEffect, useRef, useState } from "react";
import FadeContent from "./FadeContent";
import { setSound } from "./sound";
import "./forest-intro.css";

const phrase = "Lasting partnerships grow like forests.";

/**
 * The gate. The wordmark and phrase clear out of mist while the scene loads; once it has
 * loaded, the visitor chooses to enter with sound or without it.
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
    // The mist normally reports when the words are clear; this covers it if it never does.
    const fallback = window.setTimeout(() => setTextShown(true), 2600);
    return () => window.clearTimeout(fallback);
  }, []);

  const enter = (withSound: boolean) => {
    if (!canEnter || leaving) return;
    setSound(withSound);
    onEnter();
  };

  return (
    <div ref={introRef} className={`forest-intro ${fontClassName}`} data-leaving={leaving || undefined}>
      <div className="forest-intro__panel" onAnimationEnd={(event) => {
        if (leaving && event.target === event.currentTarget && event.animationName === "forest-intro-open") {
          onFinish();
        }
      }}>
        {/* Two faint outlines of a tree crown behind the wordmark, as Hashgraph sets its mark. */}
        <svg className="forest-intro__outline" viewBox="0 0 400 400" aria-hidden="true">
          <path d="M200 40 L330 290 Q336 302 322 302 L78 302 Q64 302 70 290 Z" />
          <path d="M200 110 L300 330 Q305 341 293 341 L107 341 Q95 341 100 330 Z" />
        </svg>
        <div className="forest-intro__content">
          {showText && <div role="status">
            <span className="sr-only">Vonnue. {phrase}</span>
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
              <div aria-hidden="true">
                <p className="forest-intro__wordmark">Vonnue</p>
                <p className="forest-intro__phrase">{phrase}</p>
              </div>
            </FadeContent>
          </div>}
          <div className="forest-intro__action" data-state={canEnter ? "ready" : "loading"}>
            <p className="forest-intro__loading" aria-live="polite">{canEnter ? "" : "Loading"}</p>
            <button
              type="button"
              className="forest-intro__enter"
              disabled={!canEnter || leaving}
              tabIndex={canEnter ? 0 : -1}
              onClick={() => enter(true)}
            >
              Enter with audio
            </button>
          </div>
        </div>
        <div className="forest-intro__quiet" data-state={canEnter ? "ready" : "loading"}>
          <button
            type="button"
            className="forest-intro__silent"
            disabled={!canEnter || leaving}
            tabIndex={canEnter ? 0 : -1}
            onClick={() => enter(false)}
          >
            Enter without audio
          </button>
          <p className="forest-intro__note">
            This experience includes sound.<br />
            For the intended atmosphere, enable audio.
          </p>
        </div>
      </div>
    </div>
  );
}
