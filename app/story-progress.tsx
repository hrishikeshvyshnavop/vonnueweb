"use client";

import { useEffect, useRef, useState } from "react";
import { chapterStarts, chapters, goToChapter, journeyFraction } from "./story-scroll";
import { showText } from "./story-text";

const last = chapters.length - 1;

/**
 * Where the visitor is in the journey, as Hashgraph shows it: a hairline on the right edge with
 * a short bright marker that travels down it, and the chapter's number and name at the bottom
 * left. Hovering the line shows the chapters; each jumps to its start.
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
    <>
    {showText && <p className="site-chrome story-index" aria-hidden="true" data-last={current === last || undefined} style={{ visibility: "hidden" }}>
      /{String(current + 1).padStart(2, "0")}<br />
      <span>{chapters[current].label}</span>
    </p>}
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
              onClick={() => goToChapter(index)}
            >
              <span className={showText ? "story-progress__label" : "sr-only"}>{label}</span>
              <span className="story-progress__dot" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>
    </nav>
    </>
  );
}
