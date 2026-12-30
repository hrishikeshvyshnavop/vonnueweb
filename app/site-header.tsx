"use client";

import { useEffect } from "react";
import { glideThroughLead } from "./story-scroll";
import { setSoundStory } from "./sound";

/**
 * The Vonnue logo in the forest, exactly where the misty hill has it; the menu is in site-menu.tsx.
 * It also passes the walk on to the sound, which follows it.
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
        glideThroughLead(0);
      }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a small inline SVG logo */}
        <img src="/vonnue-logo.svg" alt="" width={418} height={68} />
      </a>
    </header>
  );
}
