"use client";

import { useEffect, useRef } from "react";
import { journeyFraction } from "../story-scroll";

/** How far along the walk the visitor is: a short bright marker on a hairline at the right edge. */
export default function WalkProgress() {
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const update = () => rail.current?.style.setProperty("--story-fill", journeyFraction().toFixed(4));
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  return (
    <div ref={rail} aria-hidden="true" className="site-chrome story-progress" style={{ visibility: "hidden" }}>
      <div className="story-progress__track"><div className="story-progress__fill" /></div>
    </div>
  );
}
