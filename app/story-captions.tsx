"use client";

import { useEffect, useRef } from "react";
import { storyTime, walkAt } from "./story-timeline";

type Measure = "progress" | "walk" | "river";

type Beat = {
  measure: Measure;
  range: [number, number];
  eyebrow?: string;
  title: string;
  body?: string;
};

// Each caption is tied to a stretch of the journey, measured the way the scene measures it:
// `progress` for space and the descent, `walk` on the ground, `river` for the drone flight.
// The growth stages follow the story in VONNUE_FROM_SEED_TO_CANOPY.md.
const beats: Beat[] = [
  {
    measure: "progress",
    range: [0.03, 0.1],
    eyebrow: "Vonnue",
    title: "A technology partner for startups and enterprises.",
    body: "Advisory, design and engineering, from the first idea to the systems people rely on every day.",
  },
  {
    measure: "progress",
    range: [0.1, 0.17],
    eyebrow: "11.61° N, 76.08° E",
    title: "Rooted in Wayanad, Kerala.",
    body: "Our headquarters sits in the forests of the Western Ghats and runs entirely on solar power.",
  },
  {
    measure: "progress",
    range: [0.2, 0.34],
    eyebrow: "From Wayanad to the world",
    title: "Building for clients across Europe, Asia and the Americas.",
    body: "With offices in Singapore, Luxembourg and the United States.",
  },
  {
    measure: "river",
    range: [0.06, 0.94],
    eyebrow: "How we work",
    title: "Care. Own. Stay.",
    body: "We learn how people use a system, put a named lead behind the work, and stay to keep it running and improving.",
  },
  {
    measure: "walk",
    range: [0.3, 0.565],
    title: "Every lasting product starts as a seed.",
    body: "Follow one from the soil to the canopy.",
  },
  {
    measure: "walk",
    range: [0.585, 0.645],
    eyebrow: "01 · Discovery",
    title: "The seed settles.",
    body: "Understand what people need, what already exists, and where the product can make a difference.",
  },
  {
    measure: "walk",
    range: [0.645, 0.7],
    eyebrow: "02 · Design",
    title: "The first roots branch.",
    body: "Map how people will use the product and decide how the system should fit together.",
  },
  {
    measure: "walk",
    range: [0.7, 0.77],
    eyebrow: "03 · Engineering",
    title: "The shoot breaks through.",
    body: "Build the core features and connect the systems that make them work.",
  },
  {
    measure: "walk",
    range: [0.77, 0.83],
    eyebrow: "04 · Testing",
    title: "The trunk grows strong.",
    body: "Try real user journeys, test what happens under load, and fix what fails.",
  },
  {
    measure: "walk",
    range: [0.83, 0.895],
    eyebrow: "05 · Launch",
    title: "New leaves open to the light.",
    body: "Release the product to users and see how it performs in the real world.",
  },
  {
    measure: "walk",
    range: [0.9, 0.962],
    eyebrow: "06 · Ongoing improvement",
    title: "The canopy keeps growing.",
    body: "Monitor the product, learn from users, and keep improving it as their needs change.",
  },
  {
    measure: "walk",
    range: [0.962, 1.08],
    title: "Let’s grow something that lasts.",
    body: "Tell us what you want to build, change or improve.",
  },
];

function smoothstep(edge0: number, edge1: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export default function StoryCaptions({ fontClassName }: { fontClassName: string }) {
  const container = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const viewport = container.current?.closest(".forest-journey__viewport");
    const journey = viewport?.closest(".forest-journey");
    if (!viewport || !journey) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const show = (detail: Record<Measure, number>) => {
      beats.forEach(({ measure, range: [start, end] }, index) => {
        const element = items.current[index];
        if (!element) return;
        const value = detail[measure];
        const fade = (end - start) * 0.22;
        // A caption eases in as its stretch begins and out as it ends, so only one shows at a time.
        const shown = smoothstep(start, start + fade, value) * (1 - smoothstep(end - fade, end, value));
        const still = reduced.matches;
        element.style.opacity = String(shown);
        element.style.transform = still ? "" : `translate3d(0, ${(1 - shown) * 14}px, 0)`;
        element.style.filter = still || shown > 0.99 ? "" : `blur(${(1 - shown) * 6}px)`;
        element.style.visibility = shown > 0.001 ? "visible" : "hidden";
      });
    };
    // Read the story position straight from the scroll: used on load, before the scene's first
    // update, and with reduced motion, where the scene holds still and sends no updates.
    const fromScroll = () => {
      const box = journey.getBoundingClientRect();
      const { progress, river } = storyTime(-box.top / Math.max(1, box.height - window.innerHeight));
      show({ progress, river, walk: walkAt(progress) });
    };
    const onScroll = () => { if (reduced.matches) fromScroll(); };
    const onStory = (event: Event) => {
      if (!reduced.matches) show((event as CustomEvent<Record<Measure, number>>).detail);
    };
    fromScroll();
    viewport.addEventListener("forest-story", onStory);
    window.addEventListener("scroll", onScroll, { passive: true });
    reduced.addEventListener("change", fromScroll);
    return () => {
      viewport.removeEventListener("forest-story", onStory);
      window.removeEventListener("scroll", onScroll);
      reduced.removeEventListener("change", fromScroll);
    };
  }, []);

  return (
    <div ref={container} className={`${fontClassName} story-captions pointer-events-none absolute inset-0 z-10`}>
      {beats.map(({ eyebrow, title, body }, index) => (
        <section
          key={title}
          ref={(element) => { items.current[index] = element; }}
          className="story-caption invisible opacity-0 absolute inset-x-0 bottom-[8svh] mx-auto max-w-[44rem] px-5 text-center text-[#faf5e8]"
        >
          {eyebrow && (
            <p className="mb-3 font-mono text-xs tracking-[0.18em] text-[#cfd8b4] uppercase sm:text-sm">{eyebrow}</p>
          )}
          <h2 className="mx-auto max-w-[38rem] text-balance text-[clamp(2rem,4.4vw,3.6rem)] leading-[1.04] font-semibold tracking-[-0.04em]">{title}</h2>
          {body && <p className="mx-auto mt-4 max-w-md text-balance text-base leading-relaxed text-[#ebe5d3] sm:text-lg">{body}</p>}
        </section>
      ))}
    </div>
  );
}
