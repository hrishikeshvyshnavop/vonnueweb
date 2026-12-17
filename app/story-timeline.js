// The journey's scroll timeline, shared by the 3D scene and the story captions.
//
// The scene is driven by `progress` (0–1 through the whole journey; the walk on the ground
// starts at descentEnd) and `river` (0–1 through the drone's river flight). Scroll is laid out
// in screens of 100svh: the journey runs at 9.5 screens per unit of progress, with
// extra screens inserted for the river flight and to slow the seed's growth, where the story
// captions need time to be read. The journey opens part-way into the orbit, close to the Earth
// with the space station passing in front. The track in globals.css is 1943svh: one screen of
// viewport plus the 18.43 screens of scroll below.

export const descentEnd = 0.344;
export const bankStart = 0.29;

export function walkAt(progress) {
  return Math.max(0, (progress - descentEnd) / (1 - descentEnd));
}

function progressAtWalk(walk) {
  return descentEnd + walk * (1 - descentEnd);
}

const pace = 9.5;
export const startProgress = 0.06;
const riverAt = progressAtWalk(bankStart);
const growthFrom = progressAtWalk(0.57);
const growthTo = progressAtWalk(0.97);
const segments = [
  { from: startProgress, to: riverAt, screens: (riverAt - startProgress) * pace, river: 0 },
  { from: riverAt, to: riverAt, screens: 3.5, river: 0, flight: true },
  { from: riverAt, to: growthFrom, screens: (growthFrom - riverAt) * pace, river: 1 },
  { from: growthFrom, to: growthTo, screens: (growthTo - growthFrom) * pace + 6, river: 1 },
  { from: growthTo, to: 1, screens: (1 - growthTo) * pace, river: 1 },
];
export const totalScreens = segments.reduce((sum, { screens }) => sum + screens, 0);

/** Maps scroll (0–1 over the track) to the scene's `progress` and `river`. */
export function storyTime(scroll) {
  let screens = Math.min(1, Math.max(0, scroll)) * totalScreens;
  for (const segment of segments) {
    if (screens <= segment.screens || segment === segments[segments.length - 1]) {
      const t = Math.min(1, screens / segment.screens);
      if (segment.flight) return { progress: segment.from, river: t };
      return { progress: segment.from + (segment.to - segment.from) * t, river: segment.river };
    }
    screens -= segment.screens;
  }
  return { progress: 1, river: 1 };
}
