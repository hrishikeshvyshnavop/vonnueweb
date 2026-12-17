import { gsap } from "gsap";
import { storyTime, walkAt } from "./story-timeline";

type Measure = "progress" | "walk" | "river";

/** The journey's chapters, each starting where the scene reaches that part of the story. */
export const chapters: { label: string; measure: Measure; value: number }[] = [
  { label: "Space", measure: "progress", value: 0 },
  { label: "Wayanad", measure: "progress", value: 0.1 },
  { label: "Forest", measure: "walk", value: 0.005 },
  { label: "River", measure: "river", value: 0.05 },
  { label: "Seed", measure: "walk", value: 0.3 },
  { label: "Growth", measure: "walk", value: 0.585 },
  { label: "Canopy", measure: "walk", value: 0.9 },
];

/** The scroll fraction (0–1 over the journey track) where the scene first reaches a value. */
export function fractionAt(measure: Measure, value: number) {
  for (let fraction = 0; fraction <= 1; fraction += 0.0002) {
    const { progress, river } = storyTime(fraction);
    const reached = measure === "progress" ? progress : measure === "river" ? river : walkAt(progress);
    if (reached >= value) return fraction;
  }
  return 1;
}

export const chapterStarts = chapters.map(({ measure, value }) => fractionAt(measure, value));

function journey() {
  return document.querySelector<HTMLElement>(".forest-journey");
}

/** How far through the journey track the page is scrolled, 0–1. */
export function journeyFraction() {
  const track = journey();
  if (!track) return 0;
  const box = track.getBoundingClientRect();
  return Math.min(1, Math.max(0, -box.top / Math.max(1, box.height - window.innerHeight)));
}

let travel: gsap.core.Tween | undefined;

/** Glides the page to a point in the journey; the scene plays through on the way. */
export function scrollToFraction(fraction: number) {
  const track = journey();
  if (!track) return;
  const target = track.offsetTop + fraction * (track.offsetHeight - window.innerHeight);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  travel?.kill();
  if (reduced) {
    window.scrollTo(0, target);
    return;
  }
  const scroller = { y: window.scrollY };
  const screens = Math.abs(target - scroller.y) / window.innerHeight;
  travel = gsap.to(scroller, {
    y: target,
    duration: Math.min(3.2, 0.8 + screens * 0.35),
    ease: "power2.inOut",
    onUpdate: () => window.scrollTo(0, scroller.y),
  });
  // A wheel or touch from the visitor takes over from the glide.
  const stop = () => {
    travel?.kill();
    window.removeEventListener("wheel", stop);
    window.removeEventListener("touchstart", stop);
  };
  window.addEventListener("wheel", stop, { passive: true, once: true });
  window.addEventListener("touchstart", stop, { passive: true, once: true });
}
