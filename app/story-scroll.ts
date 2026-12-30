import { gsap } from "gsap";
import { screens } from "./glow-forest/journey";
import { spoken, walkWay } from "./glow-forest/story";
import { hillWay, lead, lines, parting, plain } from "./misty-hill/lines";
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

export const chapterStarts = /* @__PURE__ */ chapters.map(({ measure, value }) => fractionAt(measure, value));

function journey() {
  return document.querySelector<HTMLElement>(".forest-journey");
}

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * How much there is to scroll in all, and how much of it the misty hill takes before the walk, in pixels. Measured on the page
 * itself, not the window: on phones that grows and shrinks as the address bar comes and goes, and the walk would jump with it.
 */
function lengths(track: HTMLElement) {
  const reduced = still();
  const seen = reduced ? window.innerHeight : track.querySelector<HTMLElement>(".forest-journey__viewport")?.offsetHeight ?? window.innerHeight;
  const all = Math.max(1, track.offsetHeight - seen);
  return { all, hill: reduced ? 0 : all * lead / (lead + walkWay.long) };
}

/** How far the misty hill has been passed, 0–1. */
export function leadFraction() {
  const track = journey();
  const long = track ? lengths(track).hill : 0;
  if (!track || !long) return 1;
  return hillWay.wayAt(Math.min(1, Math.max(0, -track.getBoundingClientRect().top / long)));
}

/** How far through the journey track the page is scrolled, 0–1, once past the misty hill. */
export function journeyFraction() {
  const track = journey();
  if (!track) return 0;
  const { all, hill } = lengths(track);
  return walkWay.wayAt(Math.min(1, Math.max(0, (-track.getBoundingClientRect().top - hill) / Math.max(1, all - hill))));
}

// Places along the whole way are counted in screens of the story: first the `plain` ones of the misty hill, then those of the walk.

/** Where on the page such a place is, in pixels. */
function placeOnPage(track: HTMLElement, at: number) {
  const { all, hill } = lengths(track);
  return track.offsetTop + (at < plain ? hillWay.shareAt(at / plain) * hill : hill + walkWay.shareAt(Math.min(1, (at - plain) / screens)) * (all - hill));
}

/** Where the page is now, in the same measure. */
const placeNow = () => {
  const walked = journeyFraction();
  return walked > 0 ? plain + walked * screens : leadFraction() * plain;
};

/** Where the visitor comes to rest: once for every line there is to read. */
export const stops = [
  ...lines.map(({ from, to }, index) => (index === 0 ? 0 : (from + 0.45 * ((to ?? lines[index + 1]?.from ?? parting) - from)) * plain)),
  ...spoken.map(({ from, to, rest }) => plain + Math.min(screens, rest ?? (to === Infinity ? screens : from + 0.5 * (to - from)))),
];

/** Those of them a push goes to. What has no words is passed on the way. */
const rests = stops.filter((_, index) => index < lines.length || spoken[index - lines.length].title);

let travel: gsap.core.Tween | undefined;
/** Where the page is gliding to, and where it set out from. */
let bound: { from: number; to: number } | undefined;

/** When it last came to rest. */
let rested = 0;

/** How far the wheel has to be turned to go on, in pixels: one notch of a mouse, also where the screen is scaled up. */
const enough = 60;
/** How long a push waits for more of it, and how long the page rests at a stop before it takes the next one, in milliseconds. */
const patience = 650;
const calm = 500;
/** After how long without any turning it counts as a new push, not as the end of the last one, in milliseconds. */
const pause = 160;

function letGo() {
  travel?.kill();
  travel = undefined;
  bound = undefined;
}

/** Glides the page to a place in the walk, 0–1, for the links that jump there. */
export function glideTo(fraction: number) {
  const track = journey();
  if (track) glide(plain + fraction * screens);
}

/** Glides to where one of the story's moments is read (see glow-forest/story.ts). */
export function glideToMoment(id: string) {
  const index = spoken.findIndex((moment) => moment.id === id);
  if (index >= 0 && journey()) glide(stops[lines.length + index]);
}

/** Glides to a place on the misty hill, 0–1; at 1 the walk begins. */
export function glideThroughLead(fraction: number) {
  if (journey()) glide(fraction * plain);
}

function glide(goal: number, slowest = 5, quickest = 1.5) {
  letGo();
  const track = journey();
  if (!track) return;
  if (still()) {
    window.scrollTo(0, placeOnPage(track, goal));
    return;
  }
  const page = { at: placeNow() };
  bound = { from: page.at, to: goal };
  travel = gsap.to(page, {
    at: goal,
    duration: Math.min(slowest, quickest + Math.abs(goal - page.at) * 0.42),
    ease: "sine.inOut",
    onUpdate: () => window.scrollTo(0, placeOnPage(track, page.at)),
    onComplete: () => {
      letGo();
      rested = performance.now();
    },
  });
}

/** Goes to the next stop, or, with -1, back to the one before. */
export function goOn(way: 1 | -1) {
  // While it is still under way, on from where it is going.
  const at = bound && Math.sign(bound.to - bound.from) === way ? bound.to : placeNow();
  const next = way > 0 ? rests.find((stop) => stop > at + 0.05) : rests.findLast((stop) => stop < at - 0.05);
  if (next === undefined) return;
  // Where the camera has far to go, such as down to the roots of the giant tree, it takes its time, there and back.
  const later = way > 0 ? next : rests[rests.indexOf(next) + 1];
  const takes = spoken[stops.indexOf(later) - lines.length]?.takes;
  glide(next, takes ?? 4.8, takes ?? 1.9);
}

/**
 * Takes over the scrolling: a good turn of the wheel, a swipe or a key takes the camera to the next stop, where it rests.
 * It never passes one by: a new push on the way there only brings it there sooner.
 * The scroll bar still goes anywhere. With reduced motion the page scrolls as any other. Returns a function that ends it.
 */
export function restAtStops() {
  let pushed = 0;
  let last = 0;
  let leaning: { from: number; back?: number } | undefined;
  let finger: { y: number; done: boolean } | undefined;

  const step = (way: 1 | -1) => {
    // Under way already: it hurries.
    if (bound && Math.sign(bound.to - bound.from) === way) {
      if (travel) gsap.to(travel, { timeScale: 2.4, duration: 0.3, overwrite: true });
      return;
    }
    stopLeaning();
    goOn(way);
  };
  const stopLeaning = () => {
    window.clearTimeout(leaning?.back);
    leaning = undefined;
    pushed = 0;
  };
  /** Gives way a little under a push that is not enough yet, and settles back when no more follows. */
  const lean = () => {
    const track = journey();
    if (!track) return;
    if (!leaning) {
      letGo(); // it may still be settling
      leaning = { from: placeNow() };
    }
    const { from } = leaning;
    const at = { place: Math.min(plain + screens, Math.max(0, from + 0.045 * Math.max(-1, Math.min(1, pushed / enough)))) };
    window.scrollTo(0, placeOnPage(track, at.place));
    window.clearTimeout(leaning.back);
    leaning.back = window.setTimeout(() => {
      stopLeaning();
      travel = gsap.to(at, { place: from, duration: 0.7, ease: "sine.out", onUpdate: () => window.scrollTo(0, placeOnPage(track, at.place)), onComplete: letGo });
    }, patience);
  };
  const onWheel = (event: WheelEvent) => {
    // Zooming stays the browser's.
    if (event.ctrlKey || still()) return;
    event.preventDefault();
    // When it was turned, not when a busy page gets round to it.
    const now = event.timeStamp;
    const turned = event.deltaMode === 1 ? event.deltaY * 30 : event.deltaMode === 2 ? event.deltaY * 600 : event.deltaY;
    if (!turned) return;
    // On the way, and for a moment after coming to rest, more of the same push does nothing. (A touchpad keeps on sending for a while.)
    const anew = now - last > pause && Math.abs(turned) > 3; // the last of a swipe comes in crumbs
    const onward = bound && Math.sign(bound.to - bound.from) === Math.sign(turned);
    if (onward && anew) step(turned > 0 ? 1 : -1);
    const same = bound ? onward : now - rested < calm && !anew;
    if (same || now - last > patience || Math.sign(turned) !== Math.sign(pushed)) pushed = 0;
    last = now;
    if (same) return;
    pushed += turned;
    if (Math.abs(pushed) >= enough) step(pushed > 0 ? 1 : -1);
    else if (!bound) lean();
  };
  const onTouchStart = (event: TouchEvent) => {
    finger = event.touches.length === 1 ? { y: event.touches[0].clientY, done: false } : undefined;
  };
  const onTouchMove = (event: TouchEvent) => {
    if (!finger || event.touches.length > 1 || still()) return;
    const moved = finger.y - event.touches[0].clientY;
    // At the very top a pull down is left to the browser, which reloads the page.
    if (moved < 0 && window.scrollY <= 0) return;
    if (event.cancelable) event.preventDefault();
    if (finger.done || Math.abs(moved) < 56) return;
    finger.done = true;
    step(moved > 0 ? 1 : -1);
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented || still()) return;
    const pressed = event.target instanceof Element && event.target.closest("a, button, input, textarea, select");
    if (event.key === " " && pressed) return;
    if (event.key === "Home" || event.key === "End") glide(event.key === "Home" ? 0 : stops[stops.length - 1]);
    else if (event.key === "ArrowDown" || event.key === "PageDown" || (event.key === " " && !event.shiftKey)) step(1);
    else if (event.key === "ArrowUp" || event.key === "PageUp" || event.key === " ") step(-1);
    else return;
    event.preventDefault();
  };
  // Taking hold of the scroll bar ends a glide.
  const onPress = (event: PointerEvent) => { if (event.clientX >= document.documentElement.clientWidth) letGo(); };

  window.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("touchstart", onTouchStart, { passive: true });
  window.addEventListener("touchmove", onTouchMove, { passive: false });
  window.addEventListener("keydown", onKey);
  window.addEventListener("pointerdown", onPress);
  return () => {
    stopLeaning();
    letGo();
    window.removeEventListener("wheel", onWheel);
    window.removeEventListener("touchstart", onTouchStart);
    window.removeEventListener("touchmove", onTouchMove);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("pointerdown", onPress);
  };
}

export const goToChapter = (chapter: number) => glideTo(chapterStarts[chapter]);
