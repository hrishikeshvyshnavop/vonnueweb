import { Vector3 } from "three";
import { stations, stationsFrom, stationsTo } from "./stations";
import { pathAt, surfaceAt, fromRiver } from "./valley";

// The whole way, as the page scrolls: a walk through the trees, up a giant one and back, a glide down the
// river, and at last a look up into the crowns.

/** How long the way is, in screens of scrolling. The page is one screen longer (see page.tsx). */
export const screens = 60.4;

/**
 * Once, on the way to the river, the walk turns aside to a giant tree (giant.js): it slows down over `slow`
 * screens from `at` on, stays for `held`, and gathers pace again. All that comes later is laid out as if it never stopped.
 */
const stop = { at: 4, slow: 1.4, held: 35.4 };
const stopped = stop.slow * 2 + stop.held;
/**
 * Four times on the climb all else waits while something grows, and is then seen from close by (giant-roots.js): the
 * giant's roots take hold of those of the trees nearby, strands wind into one core in its trunk, its boughs reach
 * those of the others, and so does its crown. In screens since the walk slowed down, each as if there were none before it.
 */
export const acts = [{ at: 6.9, held: 6 }, { at: 8.6, held: 4.5 }, { at: 10.3, held: 4.5 }, { at: 12.0, held: 4.5 }];
/** The time everything else goes by, which stands still during these. */
const besides = (past) => acts.reduce((since, { at, held }) => since - Math.min(held, Math.max(0, since - at)), past);
/** What is seen from close by in each: how far to the right of the giant's foot, toward the visitor, and up. */
export const closeUps = [
  { side: -11.8, near: 4.2, high: -6 }, { side: 0.1, near: -0.3, high: 4.4 }, { side: 12.4, near: 3.6, high: 12.2 }, { side: -11, near: 3.2, high: 26.5 },
];
/** How the view goes round each of them: from which side to which, how far off, and from how high above it, all from first to last. */
const rounds = [
  { swing: [0.75, -0.65], off: [4.9, 3.9], rise: [1.3, 0.1] }, { swing: [-0.7, 0.8], off: [4.0, 3.7], rise: [-1.2, 0.4] },
  { swing: [-0.6, 0.6], off: [5.4, 4.2], rise: [-0.7, 0.8] }, { swing: [0.6, -0.6], off: [5.4, 4.2], rise: [-0.5, 1.0] },
];
/** By how many screens this puts off what comes after it. */
const delay = stopped - stop.slow;
/** Where something stands in the scroll that would be `screen` screens in without the stop. */
export const later = (screen) => (screen > stop.at + stop.slow / 2 ? screen + delay : screen);
/** The other way round: how many screens of walking have been done. */
function walkedScreens(fraction) {
  const screen = fraction * screens;
  const since = screen - stop.at;
  if (since <= 0) return screen;
  if (since >= stopped) return screen - delay;
  const slowing = Math.min(stop.slow, since);
  const starting = Math.max(0, since - stop.slow - stop.held);
  return stop.at + slowing - slowing * slowing / (2 * stop.slow) + starting * starting / (2 * stop.slow);
}

// Where each part begins and ends: screens of scrolling, and metres along the valley. After the
// last the view holds still, for the closing words. (story.ts sets the words along the same way.)
const part = (from, to, start, end) => ({ from, to, start, end });
const walk = part(0, 6.5, 0, 6.5 / 9.5 * 90);
// Along the river there is much to read, so it goes more slowly there. Then it passes the seven places where the forest is at work.
const river = part(6.5, 10.6, walk.end, stationsFrom - 4);
const slow = part(10.6, 19.4, stationsFrom - 4, stationsTo + 4);
const crowns = part(19.4, 22.4, stationsTo + 4, stationsTo + 14);
const speed = ({ from, to, start, end }) => (end - start) / (to - from);
/** The seven things the forest does (works.js): when the view comes to rest at the first, and how long it takes from one to the next. */
export const works = { count: stations.length, at: 11.7, apart: 1 };
/** Where the walk waits on the path, where the giant stands, and from where it is looked at. */
const waiting = (stop.at + stop.slow / 2) / walk.to * walk.end;
export const giantAt = { x: pathAt(waiting + 6) + 13, ahead: waiting + 6 };
/** From which side it is looked at. */
export const toView = 2.54;
const lookout = { x: pathAt(waiting) + 3.6, ahead: waiting + 0.6 };
/** Whether a tree at this place would stand in the way of seeing it. */
export function hidesGiant(x, ahead) {
  if (Math.hypot(x - giantAt.x, ahead - giantAt.ahead) < 8.5) return true;
  const [long, deep] = [giantAt.x - lookout.x, giantAt.ahead - lookout.ahead];
  const t = Math.min(1, Math.max(-0.4, ((x - lookout.x) * long + (ahead - lookout.ahead) * deep) / (long * long + deep * deep)));
  return Math.hypot(x - lookout.x - long * t, ahead - lookout.ahead - deep * t) < 4.2;
}

/** How far behind the giant a place lies, as the visitor sees it, in metres. */
export const behindGiant = (x, ahead) => -(x - giantAt.x) * Math.cos(toView) + (ahead - giantAt.ahead) * Math.sin(toView);

const ease = (t) => t * t * (3 - 2 * t);
const ramp = (from, to, value) => Math.min(1, Math.max(0, (value - from) / (to - from)));
/**
 * How far the walk has turned aside to the giant, how far the giant has lit up in
 * its colours with the forest gone, and how much has been written over that (nodes.js), each 0 to 1. The change comes half a screen, three or
 * four turns of the wheel, after the walk has come to rest.
 */
export function asideAt(fraction) {
  const past = fraction * screens - stop.at;
  const since = besides(past);
  return {
    near: ease(ramp(0.2, 2.5, past)) * (1 - ease(ramp(stopped - 1.9, stopped + 0.4, past))),
    form: ramp(2.9, 4.4, since) * (1 - ramp(16.5, 17.9, since)),
    // On the climb only the part that has its turn is marked; at the end all four of them are, and joined.
    nodes: Math.max(ramp(5.75, 5.85, since) * (1 - ramp(12.15, 12.25, since)), ramp(12.9, 14.4, since)) * (1 - ramp(16.2, 16.7, since)),
    /** The view goes slowly round it all the while. */
    round: 0.6 * ramp(2.9, 5.0, since) + 0.4 * ramp(5.0, 17.9, since),
  };
}

// The climb: from the whole giant down through the ground, to where its roots hang (giant-roots.js), up the trunk, out along a bough and into the crown, and
// back again. When, in screens since the walk slowed down; then how far from its middle the view stands, how
// high, and what it looks at, across and up; and how high the light has risen in it (see giant.js).
const climb = [
  [5.0, 28, 8.5, 1.7, 10.7, -12],
  [6.0, 20, -0.6, 4.2, -6.4, -3], [7.05, 17.5, -3.2, 4.2, -8.4, 2],
  [7.7, 9.5, 5.2, 2.0, 6.0, 7], [8.6, 9.5, 7.4, 2.0, 8.2, 11],
  [9.4, 13, 11.2, 6.6, 12.0, 18], [10.3, 12.5, 11.6, 8.0, 12.6, 25],
  [11.1, 13.5, 16.0, -0.4, 19.4, 32], [12.0, 13.5, 17.4, -0.4, 20.6, 42],
  [13.0, 28, 8.5, 1.7, 10.7, 46],
];
/** Where the view draws back to in each act, in the same order: until the trees on both sides are in view, or the trunk from the foot up. */
const wide = [[29.5, -4.4, -0.2, -5.8], [16, 4.4, 0, 6.2], [25, 10, 0, 12.5], [26, 23.5, 0, 25.5]];
/** How far it is into the climb, and how much each of the four parts has its turn, each 0 to 1. */
export function climbAt(fraction) {
  const past = fraction * screens - stop.at;
  const since = besides(past);
  const last = climb.length - 1;
  const next = since >= climb[last][0] ? last : Math.max(1, climb.findIndex(([at]) => since < at));
  const [from, to] = [climb[next - 1], climb[next]];
  const t = ease(ramp(from[0], to[0], since));
  const [, ...stand] = from.map((value, index) => value + (to[index] - value) * t);
  let before = 0;
  const played = acts.map(({ at, held }) => {
    const go = ramp(0, held, past - before - at);
    before += held;
    const stays = 1 - ease(ramp(0.88, 1, go));
    return {
      /** How far the view has drawn back, how far things have grown, how firmly they hold, how close the view has come, and how far round. */
      back: ease(ramp(0, 0.24, go)) * stays, grown: ramp(0.07, 0.42, go), joined: ease(ramp(0.38, 0.5, go)), close: ease(ramp(0.5, 0.65, go)) * stays, circling: ramp(0.5, 1, go), stays,
    };
  });
  const [far, high, across, up, risen] = stand.map((value, index) => played.reduce((sum, { back }, act) => sum + ((wide[act][index] ?? value) - value) * back, value));
  const rooted = ease(ramp(5.85, 6.15, since)) * (1 - ease(ramp(6.9, 7.15, since)));
  const turns = [3, 5, 7].map((index) => ease(ramp(climb[index][0] - 0.5, climb[index][0], since)) * (1 - ease(ramp(climb[index + 1][0], climb[index + 1][0] + 0.4, since))));
  const into = ease(ramp(5.0, 5.8, since)) * (1 - ease(ramp(12.2, 13.0, since)));
  const under = ease(ramp(5.0, 5.55, since)) * (1 - ease(ramp(7.3, 7.8, since)));
  // The roots grow as the view sinks to them, and draw in again as it leaves.
  const drawn = 1 - ease(ramp(7.15, 7.8, since));
  const grown = ramp(5.25, 6.6, since) * drawn;
  // Meanwhile the tree above them draws in to the point they hang from (see giant.js).
  const hidden = ramp(5.0, 6.15, since) * (1 - ramp(7.05, 7.8, since));
  played[0].stays = drawn;
  for (const act of played) {
    act.grown *= act.stays;
    act.joined *= act.stays;
  }
  return { far, high, across, up, risen, turns: [rooted, ...turns], into, under, grown, hidden, acts: played, away: far + (5 - far) * Math.max(...played.map(({ close }) => close)) };
}
const through = ({ from, to }, fraction) => Math.min(1, Math.max(0, (fraction - from) / (to - from)));

/** How far along the valley the visitor is, in metres. */
export function aheadAt(fraction) {
  const screen = walkedScreens(fraction);
  for (const [now, before, after] of [[river, walk, slow], [slow, slow, crowns]]) {
    if (screen < now.from || screen >= now.to) continue;
    // Each goes over from the pace of the one before into that of the next, with no jolt.
    const t = through(now, screen);
    const [first, last] = [before, after].map((other) => speed(other) * (now.to - now.from));
    return now.start + (now.end - now.start) * t * t * (3 - 2 * t) + first * t * (1 - t) ** 2 - last * t * t * (1 - t);
  }
  const part = screen < walk.to ? walk : crowns;
  return part.start + (part.end - part.start) * through(part, screen);
}

// The way past the seven places: between two of them the view swings out over the river, then comes in close. Each with when it is there.
const passing = stations.flatMap((station, index) => {
  const rest = works.at + index * works.apart;
  const back = station.ahead - 4.6;
  const over = new Vector3(pathAt(back), surfaceAt(pathAt(back), back) + 1.75, -back);
  const [eye, goal] = [station.spot(station.eye, new Vector3()), station.spot(station.goal, new Vector3())];
  const toward = station.spot([0, station.goal[1] * 0.6 + 0.4, 0], new Vector3());
  return [{ at: rest - 0.52, eye: over, goal: toward }, { at: rest, eye, goal }];
});
const slopes = passing.map((key, index) => {
  const [before, after] = [passing[Math.max(0, index - 1)], passing[Math.min(passing.length - 1, index + 1)]];
  const long = after.at - before.at;
  return Object.fromEntries(["eye", "goal"].map((what) => [what, after[what].clone().sub(before[what]).divideScalar(long).multiplyScalar(0.8)]));
});
/** One smooth curve through all of them. */
function pass(what, screen, to) {
  const next = Math.min(passing.length - 1, Math.max(1, passing.findIndex(({ at }) => at > screen)));
  const index = screen >= passing.at(-1).at ? passing.length - 1 : next;
  const [from, end] = [passing[index - 1], passing[index]];
  const long = end.at - from.at;
  const t = ramp(from.at, end.at, screen);
  const [t2, t3] = [t * t, t * t * t];
  return to.set(0, 0, 0)
    .addScaledVector(from[what], 2 * t3 - 3 * t2 + 1).addScaledVector(slopes[index - 1][what], (t3 - 2 * t2 + t) * long)
    .addScaledVector(end[what], 3 * t2 - 2 * t3).addScaledVector(slopes[index][what], (t3 - t2) * long);
}

/** How far the view has left the river for the seven places, how far it has come to the last, and how far each of them has grown, all 0 to 1. */
export function worksAt(fraction) {
  const screen = walkedScreens(fraction);
  const last = works.at + (works.count - 1) * works.apart;
  return {
    near: ease(ramp(works.at - 0.9, works.at - 0.3, screen)) * (1 - ease(ramp(last + 0.35, last + 1.3, screen))),
    last: ease(ramp(last - 0.7, last, screen)),
    grown: stations.map((_, index) => ramp(works.at + index * works.apart - 0.6, works.at + index * works.apart + 0.05, screen)),
  };
}

const [aside, there, up] = [new Vector3(), new Vector3(), new Vector3(0, 1, 0)];

/** Sets where the view stands and what it looks at; `room` is how much further off it stands from what it sees close by, for a narrow picture. Returns how far along it is, how much of it lies over the river, and how far it has looked up at the end. */
export function placeView(fraction, time, position, look, room = 1) {
  const ahead = aheadAt(fraction);
  const rising = ease(through(crowns, walkedScreens(fraction)));
  // A little rise and fall and sway, in step with the walk.
  const x = pathAt(ahead) + Math.sin(ahead * 0.9) * 0.03;
  const y = surfaceAt(x, ahead);
  // Over the river the walk becomes a glide, lower and steadier, looking more along the water.
  let afloat = Math.min(1, Math.max(0, (1.5 - fromRiver(x, ahead + 1)) / 4));
  afloat = ease(afloat);
  const breath = Math.sin(time * 0.5) * 0.012;
  const above = y + 1.62 - 0.3 * afloat + Math.sin(ahead * 1.8) * 0.018 * (1 - afloat) + breath;
  position.set(x, above, -ahead);
  const on = ahead + 11;
  const lookAbove = surfaceAt(pathAt(on), on) * 0.5 + y * 0.5 + 3.1 - 1.7 * afloat;
  // At last up to the light and the crowns.
  look.set(pathAt(on) * 0.8 + x * 0.2, lookAbove + 7.5 * rising, -on);
  // Off the path, through the trees, up to the giant, and then back from it, until all of it is in view.
  const { near, form, round } = asideAt(fraction);
  if (near > 0) {
    const back = ease(form);
    const turn = toView + 0.5 * (round - 0.5);
    const { far, high, across, up, under, acts: played } = climbAt(fraction);
    aside.set(lookout.x, 0, -lookout.ahead);
    aside.x += (giantAt.x + Math.cos(turn) * far - aside.x) * back;
    aside.z += (-giantAt.ahead + Math.sin(turn) * far - aside.z) * back;
    position.x += (aside.x - position.x) * near;
    position.z += (aside.z - position.z) * near;
    position.y += (surfaceAt(position.x, -position.z) + 1.55 + breath - position.y) * near;
    const foot = surfaceAt(giantAt.x, giantAt.ahead);
    const level = foot + high;
    const clear = Math.max(level, surfaceAt(position.x, -position.z) + 1.2);
    position.y += (clear + (level - clear) * under + breath - position.y) * back;
    // It stands a little to the left, with room for words beside it.
    aside.set(giantAt.x - 0.6 * (1 - back) + Math.sin(turn) * across * back, foot + 2.7 + (up - 2.7) * back, -giantAt.ahead - Math.cos(turn) * across * back);
    look.lerp(aside, near);
    played.forEach(({ close, circling }, act) => {
      if (!close) return;
      const [rightX, rightZ, towardX, towardZ] = [Math.sin(toView), -Math.cos(toView), Math.cos(toView), Math.sin(toView)];
      const spot = (side, near, high) => aside.set(giantAt.x + rightX * side + towardX * near, foot + high, -giantAt.ahead + rightZ * side + towardZ * near);
      const [swing, off, rise] = ["swing", "off", "rise"].map((way) => rounds[act][way][0] + (rounds[act][way][1] - rounds[act][way][0]) * circling);
      const { side, near, high } = closeUps[act];
      position.lerp(spot(side + Math.sin(swing) * off, near + Math.cos(swing) * off, high + rise + breath * 2), close);
      look.lerp(spot(side, near, high), close);
    });
  }
  const { near: visiting } = worksAt(fraction);
  if (visiting > 0) {
    const screen = walkedScreens(fraction);
    pass("eye", screen, aside);
    pass("goal", screen, there);
    aside.sub(there);
    // At rest it still drifts a little to and fro.
    aside.applyAxisAngle(up, 0.07 * Math.sin(time * 0.22)).multiplyScalar(room).add(there);
    aside.y = Math.max(aside.y, surfaceAt(aside.x, -aside.z) + 0.35) + breath;
    position.lerp(aside, visiting);
    look.lerp(there, visiting);
  }
  return { ahead, afloat, rising };
}
