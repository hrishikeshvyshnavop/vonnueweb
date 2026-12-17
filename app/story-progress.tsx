"use client";

import { useEffect, useRef, useState } from "react";
import { chapterStarts, chapters, journeyFraction, scrollToFraction } from "./story-scroll";

const last = chapters.length - 1;

/**
 * Where the visitor is in the journey: a chapter rail on the right (a thin bar along the top
 * on small screens). The fill follows the scroll; each chapter jumps to its start.
 */
export default function StoryProgress({ fontClassName }: { fontClassName: string }) {
  const rail = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const fraction = journeyFraction();
      let index = 0;
      chapterStarts.forEach((start, chapter) => { if (fraction >= start - 0.001) index = chapter; });
      // Chapters sit evenly along the rail; the fill moves through each one in proportion.
      const next = chapterStarts[index + 1] ?? 1;
      const within = Math.min(1, Math.max(0, (fraction - chapterStarts[index]) / Math.max(1e-4, next - chapterStarts[index])));
      const fill = index === last ? 1 : (index + within) / last;
      rail.current?.style.setProperty("--story-fill", fill.toFixed(4));
      setCurrent(index);
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    // Hidden inline as well, so it stays out of sight even before the stylesheet loads.
    <nav ref={rail} aria-label="Story chapters" className={`site-chrome story-progress ${fontClassName}`} style={{ visibility: "hidden" }}>
      <div className="story-progress__track" aria-hidden="true">
        <div className="story-progress__fill" />
      </div>
      <ol className="story-progress__chapters">
        {chapters.map(({ label }, index) => (
          <li key={label} style={{ "--chapter-at": index / last } as React.CSSProperties}>
            <button
              type="button"
              className="story-progress__chapter"
              data-state={index === current ? "current" : index < current ? "past" : "ahead"}
              aria-current={index === current ? "step" : undefined}
              onClick={() => scrollToFraction(chapterStarts[index])}
            >
              <span className="story-progress__label">{label}</span>
              <span className="story-progress__dot" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
