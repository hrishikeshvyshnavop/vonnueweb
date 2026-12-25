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

  // Two uppercase lines centred at the foot of the screen.
  // Arriving in the forest flips a data attribute, and CSS eases each line in turn.
  return (
    <div className="forest-headline" data-arrived={arrived || undefined}>
      <h1 ref={heading} id="hero-title" className="story-title text-display">
        <span className="forest-headline__line story-title__line" style={{ "--line": 0 } as React.CSSProperties}>We build</span>
        <span className="forest-headline__line story-title__line story-title__line--in" style={{ "--line": 1 } as React.CSSProperties}>what lasts</span>
      </h1>
      <p className="forest-headline__line story-body mx-auto mt-6 max-w-sm" style={{ "--line": 2 } as React.CSSProperties}>
        {description}
      </p>
    </div>
  );
}
