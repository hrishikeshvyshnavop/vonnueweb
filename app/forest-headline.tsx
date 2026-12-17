"use client";

import { useEffect, useRef, useState } from "react";

const description = "Advisory, design and engineering for startups and enterprises.";

export default function ForestHeadline() {
  const heading = useRef<HTMLHeadingElement>(null);
  const [arrived, setArrived] = useState(false);

  useEffect(() => {
    const viewport = heading.current?.closest(".forest-journey__viewport");
    if (!viewport) return;
    const update = () => setArrived(
      viewport.hasAttribute("data-forest-arrived") && !viewport.querySelector(".forest-intro"),
    );
    const observer = new MutationObserver(update);
    observer.observe(viewport, { childList: true, attributes: true, attributeFilter: ["data-forest-arrived"] });
    const initial = window.requestAnimationFrame(update);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(initial);
    };
  }, []);

  // The text stays mounted; arriving in the forest only flips a data attribute, and CSS eases
  // each line in turn out of a soft blur. Scrolling back reverses it instead of replaying.
  return (
    <div className="forest-headline" data-arrived={arrived || undefined}>
      <h1
        ref={heading}
        id="hero-title"
        className="text-[clamp(2.75rem,7vw,7rem)] leading-[1.02] font-semibold tracking-[-0.055em]"
      >
        <span className="forest-headline__line block" style={{ "--line": 0 } as React.CSSProperties}>We build</span>
        <span className="forest-headline__line block" style={{ "--line": 1 } as React.CSSProperties}>what lasts</span>
      </h1>
      <p
        className="forest-headline__line mx-auto mt-5 max-w-md text-base leading-relaxed text-[#f1ebdc] sm:text-lg"
        style={{ "--line": 2 } as React.CSSProperties}
      >
        {description}
      </p>
    </div>
  );
}
