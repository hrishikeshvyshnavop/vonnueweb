"use client";

import { useEffect, useSyncExternalStore } from "react";
import { glideTo } from "./story-scroll";
import { onSoundChange, setSound, setSoundStory, soundEnabled } from "./sound";

/**
 * The page chrome along the top: the Vonnue logo on the left and the sound switch on the
 * right. It also passes the story position to the sound, so the river swells over the water.
 */
export default function SiteHeader() {
  const on = useSyncExternalStore(onSoundChange, soundEnabled, () => false);

  useEffect(() => {
    const viewport = document.querySelector(".forest-journey__viewport");
    const onStory = (event: Event) => {
      const { river, outro, lake } = (event as CustomEvent<{ river: number; outro: number; lake: number }>).detail;
      setSoundStory(river, outro, lake);
    };
    viewport?.addEventListener("forest-story", onStory);
    return () => {
      viewport?.removeEventListener("forest-story", onStory);
    };
  }, []);

  return (
    <header className="site-chrome site-header" style={{ visibility: "hidden" }}>
      <a href="#hero-title" className="site-header__logo" aria-label="Vonnue, back to the start" onClick={(event) => {
        event.preventDefault();
        glideTo(0);
      }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a small inline SVG logo */}
        <img src="/vonnue-logo.svg" alt="" width={418} height={68} />
      </a>
      <button
        type="button"
        className="site-header__sound"
        aria-pressed={on}
        onClick={() => setSound(!on)}
      >
        <span>Sound {on ? "on" : "off"}</span>
        <svg viewBox="0 0 32 10" aria-hidden="true" data-on={on || undefined}>
          <path d="M0 5 Q 4 0 8 5 T 16 5 T 24 5 T 32 5" />
        </svg>
      </button>
    </header>
  );
}
