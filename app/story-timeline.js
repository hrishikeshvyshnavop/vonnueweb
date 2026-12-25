// The journey's scroll timeline, shared by the 3D scene, the story captions and the chapter rail.
//
// The scene is driven by `progress` (0–1 through the scene: space up to orbitEnd, the descent
// to descentEnd, then the walk on the ground), `walk` (0–1 through the time on the ground),
// `river` (0–1 through the drone's river flight) and `outro` (0–1 through the closing flight
// back out to space).
//
// The journey opens on a lake at night (`lake`, 0–1): the camera skims the
// water to a shore of great trees and walks on between them into Vonnue's client forest, where
// every tree is a client.
// The drone crosses the river to the far bank, where three giant trees stand for enterprise
// accounts; the camera circles each in turn. The ground then opens onto the root network that
// feeds them all, the camera climbs the middle giant and pulls back over saplings (startups)
// and the canopy. The outro plays the space sequence in reverse: up out of the canopy, which
// dissolves into the map of Wayanad, out past India to the globe, back past the space station,
// and away from the Earth. During the outro `walk` holds at 1.
//
// Scroll is laid out in screens of 100svh, set per stretch below so each part of the story
// gets the time it needs. These are set for the pictures alone: the captions, once shown again
// (see story-text.ts), will need more. The track height in globals.css is one screen of viewport
// plus totalScreens of scroll: keep the two in step.

export const descentEnd = 0.344;
// The canopy has fully formed out of the Wayanad map by this point of the scene.
export const morphEnd = 0.264;
// The frame the space sequence was composed around: the Earth with the station passing in front.
export const startProgress = 0.06;
// Share of the outro spent flying from the canopy back to that frame; the rest pulls away.
export const outroFlight = 0.62;

/** The stretches of the walk, in walk units (0–1). */
export const stages = {
  trail: [0, 0.29],
  bank: [0.29, 0.36],
  giants: [[0.36, 0.46], [0.46, 0.56], [0.56, 0.66]],
  roots: [0.66, 0.79],
  climb: [0.79, 0.9],
  clearing: [0.9, 1],
};
export const bankStart = stages.trail[1];

export function walkAt(progress) {
  return Math.max(0, (progress - descentEnd) / (1 - descentEnd));
}

function progressAtWalk(walk) {
  return descentEnd + walk * (1 - descentEnd);
}

const segments = [
  { from: 0, to: 0, screens: 2.6, lake: true },
  { from: 0, to: stages.trail[1], screens: 3 },
  { from: stages.trail[1], to: stages.trail[1], screens: 0.8, flight: true },
  { from: stages.bank[0], to: stages.bank[1], screens: 0.4 },
  ...stages.giants.map(([from, to]) => ({ from, to, screens: 0.8 })),
  { from: stages.roots[0], to: stages.roots[1], screens: 1.6 },
  { from: stages.climb[0], to: stages.climb[1], screens: 1 },
  { from: stages.clearing[0], to: stages.clearing[1], screens: 0.8 },
  { from: 1, to: 1, screens: 2.4, outro: true },
];
export const totalScreens = segments.reduce((sum, { screens }) => sum + screens, 0);

/** The scene's progress at a point of the outro (0–1). */
export function outroProgress(outro) {
  const flight = Math.min(1, outro / outroFlight);
  return morphEnd + (startProgress - morphEnd) * flight;
}

/** Maps scroll (0–1 over the track) to the scene's `progress`, `lake`, `river`, `walk` and `outro`. */
export function storyTime(scroll) {
  let screens = Math.min(1, Math.max(0, scroll)) * totalScreens;
  let river = 0;
  for (const segment of segments) {
    const last = segment === segments[segments.length - 1];
    if (screens <= segment.screens || last) {
      const t = Math.min(1, screens / segment.screens);
      if (segment.lake) return { progress: progressAtWalk(0), lake: t, river: 0, walk: 0, outro: 0 };
      if (segment.outro) return { progress: outroProgress(t), lake: 1, river: 1, walk: 1, outro: t };
      if (segment.flight) return { progress: progressAtWalk(segment.from), lake: 1, river: t, walk: segment.from, outro: 0 };
      const walk = segment.from + (segment.to - segment.from) * t;
      return { progress: progressAtWalk(walk), lake: 1, river, walk, outro: 0 };
    }
    if (segment.flight) river = 1;
    screens -= segment.screens;
  }
  return { progress: 1, lake: 1, river: 1, walk: 1, outro: 0 };
}
