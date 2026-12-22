// The journey's scroll timeline, shared by the 3D scene, the story captions and the chapter rail.
//
// The scene is driven by `progress` (0–1 through the scene: space up to orbitEnd, the descent
// to descentEnd, then the walk on the ground), `river` (0–1 through the drone's river flight)
// and `outro` (0–1 through the closing flight back out to space).
//
// The journey opens on the ground in the forest and walks to the grown canopy. The outro then
// plays the space sequence in reverse: up out of the canopy, which dissolves into the map of
// Wayanad, out past India to the globe, back past the space station, and finally pulls away
// from the Earth. During the outro the forest stays fully grown, so `walk` holds at 1.
//
// Scroll is laid out in screens of 100svh: the walk runs at 9.5 screens per unit of progress,
// with extra screens for the river flight and to slow the seed's growth, where the captions
// need time to be read. The track height in globals.css is one screen of viewport plus
// totalScreens of scroll: keep the two in step.

export const descentEnd = 0.344;
export const bankStart = 0.29;
// The canopy has fully formed out of the Wayanad map by this point of the scene.
export const morphEnd = 0.264;
// The frame the space sequence was composed around: the Earth with the station passing in front.
export const startProgress = 0.06;
// Share of the outro spent flying from the canopy back to that frame; the rest pulls away.
export const outroFlight = 0.62;

export function walkAt(progress) {
  return Math.max(0, (progress - descentEnd) / (1 - descentEnd));
}

function progressAtWalk(walk) {
  return descentEnd + walk * (1 - descentEnd);
}

const pace = 9.5;
const riverAt = progressAtWalk(bankStart);
const growthFrom = progressAtWalk(0.57);
const growthTo = progressAtWalk(0.97);
const segments = [
  { from: descentEnd, to: riverAt, screens: (riverAt - descentEnd) * pace, river: 0 },
  { from: riverAt, to: riverAt, screens: 3.5, river: 0, flight: true },
  { from: riverAt, to: growthFrom, screens: (growthFrom - riverAt) * pace, river: 1 },
  { from: growthFrom, to: growthTo, screens: (growthTo - growthFrom) * pace + 6, river: 1 },
  { from: growthTo, to: 1, screens: (1 - growthTo) * pace, river: 1 },
  { from: morphEnd, to: startProgress, screens: 5.5, river: 1, outro: true },
];
export const totalScreens = segments.reduce((sum, { screens }) => sum + screens, 0);

/** The scene's progress at a point of the outro (0–1). */
export function outroProgress(outro) {
  const flight = Math.min(1, outro / outroFlight);
  return morphEnd + (startProgress - morphEnd) * flight;
}

/** Maps scroll (0–1 over the track) to the scene's `progress`, `river`, `walk` and `outro`. */
export function storyTime(scroll) {
  let screens = Math.min(1, Math.max(0, scroll)) * totalScreens;
  for (const segment of segments) {
    if (screens <= segment.screens || segment === segments[segments.length - 1]) {
      const t = Math.min(1, screens / segment.screens);
      if (segment.outro) return { progress: outroProgress(t), river: 1, walk: 1, outro: t };
      if (segment.flight) return { progress: segment.from, river: t, walk: walkAt(segment.from), outro: 0 };
      const progress = segment.from + (segment.to - segment.from) * t;
      return { progress, river: segment.river, walk: walkAt(progress), outro: 0 };
    }
    screens -= segment.screens;
  }
  return { progress: 1, river: 1, walk: 1, outro: 0 };
}
