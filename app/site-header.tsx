"use client";

import { useEffect } from "react";
import { glideTo } from "./story-scroll";
import { setSoundStory } from "./sound";

/**
 * The page chrome along the top: the Vonnue logo on the left and Contact on the
 * right, beside the sound switch (sound-button.tsx). It also passes the walk on to the sound, which follows it.
 */
export default function SiteHeader() {
  useEffect(() => {
    const viewport = document.querySelector(".forest-journey__viewport");
    const onStory = (event: Event) => {
      const { walk = 0, pace = 0, river = 0, below = 0 } = (event as CustomEvent<{ walk?: number; pace?: number; river?: number; below?: number }>).detail;
      setSoundStory(walk, pace, river, below);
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
      <div className="site-header__links">
        <a href="#contact" className="site-header__contact" onClick={(event) => {
          event.preventDefault();
          glideTo(1);
        }}>
          Contact
        </a>
      </div>
    </header>
  );
}
