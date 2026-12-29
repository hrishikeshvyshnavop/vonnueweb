import type { Moment } from "./story";

// How words fly at the visitor, after bonanza-studios.com: they come out of the distance small and
// blurred, are sharp while there is time to read them, and blur again as they pass. The scroll
// drives it all, so it runs backwards too.

/** Screens of scrolling before its place that a moment starts to come, and after which it is sharp. */
const early = 0.35;
const sharp = 0.1;
/** Screens before its end that it starts to pass, and after it that it is gone. */
const passing = 0.25;
const gone = 0.05;

type Frame = [at: number, scale: number, opacity: number, blur: number];

const arriving: Frame[] = [
  [0, 0.42, 0, 11.5], [0.2, 0.46, 0.12, 9.5], [0.4, 0.51, 0.16, 7], [0.6, 0.6, 0.34, 4.5], [0.8, 0.7, 0.8, 2], [1, 0.84, 1, 0],
];
const holding: Frame[] = [[0, 0.84, 1, 0], [0.45, 0.97, 1, 0], [1, 1.08, 1, 0]];
const leaving: Frame[] = [[0, 1.08, 1, 0], [0.5, 1.36, 0.6, 3.5], [1, 1.75, 0, 8]];

function between(frames: Frame[], at: number) {
  const next = Math.max(1, frames.findIndex(([start]) => start >= at));
  const [from, to] = [frames[next - 1], frames[next]];
  const share = (at - from[0]) / (to[0] - from[0]);
  const mix = (index: 1 | 2 | 3) => from[index] + (to[index] - from[index]) * share;
  return { scale: mix(1), opacity: mix(2), blur: mix(3) };
}

/** Where a moment is on its flight at a place in the scroll, or null while it is out of sight. */
export function flightAt({ from, to, items, contact }: Moment, screen: number) {
  if (screen < from - early || screen >= to + gone) return null;
  // The first words are there from the start; their arrival is timed instead (see story-words.css).
  if (from > 0 && screen < from + sharp) return between(arriving, (screen - from + early) / (early + sharp));
  if (screen > to - passing) return between(leaving, (screen - to + passing) / (passing + gone));
  // The closing words come up to full size and stay.
  if (contact) return { scale: Math.min(1, 0.84 + (screen - from - sharp) * 0.4), opacity: 1, blur: 0 };
  const start = from > 0 ? from + sharp : from;
  const held = between(holding, (screen - start) / (to - passing - start));
  // Long lists hardly grow while they are read.
  return items ? { ...held, scale: 0.84 + (held.scale - 0.84) * 0.7 } : held;
}
