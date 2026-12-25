import { gsap } from "gsap";
import type { Measure } from "./story-content";
import { stages, storyTime } from "./story-timeline";

/** The journey's chapters, each starting where the scene reaches that part of the story. */
export const chapters: { label: string; measure: Measure; value: number }[] = [
  { label: "Lake", measure: "lake", value: 0 },
  { label: "Forest", measure: "walk", value: 0.001 },
  { label: "Principles", measure: "river", value: 0.03 },
  { label: "Clients", measure: "walk", value: stages.bank[0] + 0.005 },
  { label: "Roots", measure: "walk", value: stages.roots[0] },
  { label: "How we work", measure: "walk", value: stages.climb[0] },
  { label: "Ways to work", measure: "walk", value: stages.clearing[0] },
  { label: "Wayanad", measure: "outro", value: 0.02 },
  { label: "World", measure: "outro", value: 0.29 },
  { label: "Contact", measure: "outro", value: 0.8 },
];

/** The scroll fraction (0–1 over the journey track) where the scene first reaches a value. */
export function fractionAt(measure: Measure, value: number) {
  for (let fraction = 0; fraction <= 1; fraction += 0.0002) {
    const reached = storyTime(fraction)[measure];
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

function letGo() {
  travel?.kill();
  travel = undefined;
  for (const push of ["wheel", "touchstart", "keydown"]) window.removeEventListener(push, letGo);
}

/**
 * Glides the page to a place in the journey, for the links that jump there. Otherwise the page
 * scrolls freely, just as the browser does it, and the camera trails softly behind; any push of
 * the visitor's own ends a glide at once.
 */
export function glideTo(fraction: number) {
  const track = journey();
  if (!track) return;
  letGo();
  const goal = track.offsetTop + fraction * (track.offsetHeight - window.innerHeight);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.scrollTo(0, goal);
    return;
  }
  const page = { at: window.scrollY };
  for (const push of ["wheel", "touchstart", "keydown"]) window.addEventListener(push, letGo, { passive: true });
  travel = gsap.to(page, {
    at: goal,
    duration: Math.min(5, 1.2 + Math.abs(goal - page.at) / window.innerHeight * 0.45),
    ease: "sine.inOut",
    onUpdate: () => window.scrollTo(0, page.at),
    onComplete: letGo,
  });
}

export const goToChapter = (chapter: number) => glideTo(chapterStarts[chapter]);
