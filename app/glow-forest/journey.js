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
    form: ramp(2.9, 4.4, since) * (1 - ramp(16.5, 18.6, since)),
    // At the end of the climb all four of its parts are marked, and joined.
    nodes: ramp(13.5, 14.7, since) * (1 - ramp(15.1, 15.7, since)),
    /** The view goes slowly round it all the while. */
    round: 0.6 * ramp(2.9, 5.0, since) + 0.4 * ramp(5.0, 17.9, since),
  };
}

/**
 * The climb, the life of a piece of software on the tree: one route for the camera, with a rest for every step. It sinks once, from the
 * foot of the giant, where the clients are shown, to its roots, and from there it only rises: up the trunk, out along a bough and into the
 * crown. Then it draws back to the whole of it. Each leg is one sweep, with no halt and no turning back on the way.
 *
 * When it rests, in screens since the walk slowed down: at its foot, once in each of the acts, and at the whole giant.
 */
const rests = [2.75, ...acts.map(({ at, held }, act) => at + acts.slice(0, act).reduce((sum, other) => sum + other.held, 0) + 0.74 * held), 13.9 + acts.reduce((sum, { held }) => sum + held, 0)];
/** Where the eye rests in each act, from the middle of what it looks at (see `closeUps`): to the right, toward the visitor, and up. */
const eyes = [[0.35, 4.4, 0.7], [0.1, 3.85, -0.45], [-0.1, 4.8, 0.05], [2.3, 9.7, 2.9]];
/**
 * What the camera passes on each leg: how far along it, from 0 to 1, then where the eye is, and what it looks at, both
 * from the foot of the giant: to the right, toward the visitor, and up.
 */
const passes = [
  [[0.32, [-1.4, 11.6, -2.1], [-1.2, 0.4, -1.4]], [0.64, [-6.6, 11.6, -4.3], [-6.2, 2, -5]]],
  [[0.3, [-6.5, 11.5, -3], [-4.5, 1.5, -2.6]], [0.5, [-1.2, 10.5, 0.7], [-0.6, 0, 1.5]], [0.75, [0.6, 7, 2.6], [0.2, 0, 3.4]]],
  [[0.32, [2.4, 8.5, 6.2], [1.5, 0, 6.6]], [0.66, [8, 11, 9.8], [7, 1.8, 10]]],
  [[0.35, [7.5, 15, 16.5], [5, 1.5, 15.8]], [0.68, [-1.5, 16.5, 24], [-3.5, 2, 21.5]]],
  [[0.3, [-5.5, 23, 26], [-6, 1.5, 23.5]]],
];
/** Which leg a place is on, and how far along it, from 0 to 1. */
function legAt(past) {
  const leg = Math.min(rests.length - 2, Math.max(0, rests.findLastIndex((at) => past >= at)));
  return { leg, gone: ramp(rests[leg], rests[leg + 1], past) };
}
/** One smooth line through all that is passed on a leg, that never swings beyond any of it. */
function along(keys, gone) {
  const to = Math.min(keys.length - 1, Math.max(1, keys.findIndex(([at]) => gone <= at)));
  const long = (key) => keys[key][0] - keys[key - 1][0];
  const u = (gone - keys[to - 1][0]) / long(to);
  return keys[0][1].map((_, axis) => {
    const pace = (key) => (keys[key][1][axis] - keys[key - 1][1][axis]) / long(key);
    const slope = (key) => {
      if (key === 0 || key === keys.length - 1) return 0.5 * pace(Math.max(1, key));
      const [before, after] = [pace(key), pace(key + 1)];
      return before * after <= 0 ? 0 : 2 * before * after / (before + after);
    };
    const [from, end] = [keys[to - 1][1][axis], keys[to][1][axis]];
    return from * (1 + 2 * u) * (1 - u) ** 2 + end * u * u * (3 - 2 * u) + long(to) * (slope(to - 1) * u * (1 - u) ** 2 - slope(to) * u * u * (1 - u));
  });
}
/** Where the eye is on the climb, and what it looks at. `end` is the view it sets out from, or the one it comes to at last. */
function routeAt(past, end) {
  const { leg, gone } = legAt(past);
  const rest = (index) => {
    if (index === 0 || index === rests.length - 1) return end;
    const { side, near, high } = closeUps[index - 1];
    const [right, toward, up] = eyes[index - 1];
    return [[side + right, near + toward, high + up], [side, near, high]];
  };
  const keys = [[0, ...rest(leg)], ...passes[leg], [1, ...rest(leg + 1)]];
  return [1, 2].map((what) => along(keys.map((key) => [key[0], key[what]]), gone));
}
/** How high the light has risen in the giant at each rest (see giant.js). */
const risen = [-12, 2, 11, 25, 42, 46];
/** How far it is into the climb, and how much each of the four parts has its turn, each 0 to 1. All of it goes by the way of the camera. */
export function climbAt(fraction) {
  const past = fraction * screens - stop.at;
  const { leg, gone } = legAt(past);
  /** From 0 to 1 between two places on one leg: 0 on all before it, and 1 on all after. */
  const on = (which, from, to) => (leg < which ? 0 : leg > which ? 1 : ramp(from, to, gone));
  const played = acts.map((_, act) => {
    // It grows while the camera is on its way, and has taken hold by the time it rests. Once out of sight it lets go again.
    const stays = 1 - ease(on(act + 1, 0.14, 0.4));
    return { stays, grown: on(act, 0.42, 0.84) * stays, joined: ease(on(act, 0.74, 0.95)) * stays };
  });
  // Through the ground, on the way down and on the way up.
  const under = ease(on(0, 0.24, 0.4)) * (1 - ease(on(1, 0.38, 0.5)));
  // Once it is out of the picture the tree above the roots draws in to the point they hang from (see giant.js).
  const hidden = on(0, 0.4, 0.55) * (1 - on(1, 0.26, 0.44));
  const turns = acts.map((_, act) => ease(on(act, 0.45, 0.85)) * (1 - ease(on(act + 1, 0.15, 0.55))));
  const [eye, goal] = past > rests[0] && past < rests.at(-1) ? routeAt(past, leg ? farOff : atFoot) : farOff;
  return {
    past, under, hidden, turns, acts: played,
    into: ease(on(0, 0.05, 0.4)) * (1 - ease(on(4, 0.35, 0.85))),
    // The roots grow as the view sinks to them, and draw in again as it leaves.
    grown: on(0, 0.12, 0.62) * (1 - ease(on(1, 0.3, 0.55))),
    risen: risen[leg] + (risen[leg + 1] - risen[leg]) * ease(gone),
    /** How far the picture moves over for the words, from the first of them to the last. */
    aside: ease(on(0, 0.45, 0.9)) * (1 - ease(on(4, 0.1, 0.8))),
    /** How far back it stands on the way out to the boughs and the crown, and how far what it looks at is away. */
    back: leg === 2 || leg === 3 ? Math.sin(Math.PI * gone) : 0,
    away: Math.hypot(...eye.map((at, axis) => at - goal[axis])),
  };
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

/** How far the view has left the river for the seven places, and how far each of them has grown, all 0 to 1. */
export function worksAt(fraction) {
  const screen = walkedScreens(fraction);
  const last = works.at + (works.count - 1) * works.apart;
  return {
    near: ease(ramp(works.at - 0.9, works.at - 0.3, screen)) * (1 - ease(ramp(last + 0.35, last + 2.2, screen))),
    grown: stations.map((_, index) => ramp(works.at + index * works.apart - 0.6, works.at + index * works.apart + 0.05, screen)),
  };
}

/** From where the whole giant is seen, all of it, up to the tip: how far from its middle, how high, and what is looked at, across and up. */
const stand = { far: 45, high: 15, across: 1.7, up: 18.3 };
/** The same, as the climb counts it. */
const farOff = [[0, 45, 15], [1.7, 0, 18.3]];
/** And how its foot is seen, beside the clients. */
const atFoot = [[-0.5, 10.2, -0.8], [-0.3, 0.5, 2.7]];

/**
 * From the whole giant on, the camera goes from one stop to the next in single glides, and turns evenly all the way: down to the river,
 * where the services begin, to each of the seven places, and at last up to the crowns. `screen` is where it stops, and `place` which of
 * the seven it is. `by` is what is passed on the way there: how far along it, from 0 to 1, then where the eye is (across, up and along
 * the valley), and, unless it simply turns on, which way it looks (to the right and up, in radians).
 */
const landing = [[0.42, [-12, 10.5, 46], [0.8, -0.1]], [0.74, [-3.4, 4, 59.5], [0.24, -0.08]]];
/** A place over the middle of the river. */
const over = (ahead, high) => [pathAt(ahead), surfaceAt(pathAt(ahead), ahead) + high, ahead];
const glides = [
  { screen: stop.at + 14.95 + acts.reduce((sum, { held }) => sum + held, 0) },
  { screen: later(10.1), by: landing },
  // From one bank to the other, across the river.
  ...stations.map(({ ahead }, place) => ({ screen: later(works.at + place * works.apart), place, by: [[0.5, over(ahead - 4.4, 1.8)]] })),
  { screen: screens, by: [[0.45, over(stations.at(-1).ahead + 4, 2)]] },
];
/** Whether a tree at this place would stand in its way. Where it sets out it is still above them, and at the river none stand. */
export function hidesLanding(x, ahead) {
  const way = [[-24, 36], ...landing.map(([, [across, , on]]) => [across, on]), [-2.3, 68]];
  return way.slice(1).some(([toX, toOn], index) => {
    const [fromX, fromOn] = way[index];
    const [wide, long] = [toX - fromX, toOn - fromOn];
    const t = Math.min(1, Math.max(0, ((x - fromX) * wide + (ahead - fromOn) * long) / (wide * wide + long * long)));
    return Math.hypot(x - fromX - wide * t, ahead - fromOn - long * t) < 6;
  });
}

const [aside, up] = [new Vector3(), new Vector3(0, 1, 0)];

/** Sets where the view stands and what it looks at; `room` is how much further off it stands from what it sees close by, for a narrow picture. Returns how far along it is, how much of it lies over the river, and how far it has looked up at the end. */
export function placeView(fraction, time, position, look, room = 1) {
  const screen = fraction * screens;
  const at = standAt(fraction, time, position, look);
  const next = glides.findIndex((glide) => glide.screen > screen);
  if (next === 0) return at;
  const to = next < 0 ? glides.length - 1 : next;
  const [start, end] = [glides[to - 1], glides[to]].map(({ screen: rest, place }) => {
    if (place === undefined) standAt(rest / screens, time, position, look);
    else {
      stations[place].spot(stations[place].goal, look);
      // At rest it still drifts a little to and fro.
      stations[place].spot(stations[place].eye, position).sub(look).applyAxisAngle(up, 0.07 * Math.sin(time * 0.22)).multiplyScalar(room).add(look);
      position.y = Math.max(position.y, surfaceAt(position.x, -position.z) + 0.35) + Math.sin(time * 0.5) * 0.012;
    }
    const { x, y, z } = look.sub(position).normalize();
    return [[position.x, position.y, -position.z], [Math.atan2(x, -z), Math.asin(y)]];
  });
  const keys = [[0, ...start], ...glides[to].by, [1, ...end]];
  const gone = ramp(glides[to - 1].screen, glides[to].screen, screen);
  const [[across, high, on], [turn, tilt]] = [1, 2].map((what) => along(keys.filter((key) => key[what]).map((key) => [key[0], key[what]]), gone));
  position.set(across, Math.max(high, surfaceAt(across, on) + 0.35), -on);
  look.set(Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), -Math.cos(turn) * Math.cos(tilt)).multiplyScalar(11).add(position);
  return at;
}

/** The same on the walk, on the climb, and wherever the river leads. */
function standAt(fraction, time, position, look) {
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
    const { past, under } = climbAt(fraction);
    // The climb sets out from its foot; the whole of it is seen only after that.
    const back = past < rests[1] ? 0 : ease(form);
    const turn = toView + 0.5 * (round - 0.5);
    const { far, high, across, up } = stand;
    aside.set(lookout.x, 0, -lookout.ahead);
    aside.x += (giantAt.x + Math.cos(turn) * far - aside.x) * back;
    aside.z += (-giantAt.ahead + Math.sin(turn) * far - aside.z) * back;
    position.x += (aside.x - position.x) * near;
    position.z += (aside.z - position.z) * near;
    position.y += (surfaceAt(position.x, -position.z) + 1.55 + breath - position.y) * near;
    const foot = surfaceAt(giantAt.x, giantAt.ahead);
    const level = foot + high;
    position.y += (Math.max(level, surfaceAt(position.x, -position.z) + 1.2) + breath - position.y) * back;
    // It stands a little to the left, with room for words beside it.
    aside.set(giantAt.x - 0.6 * (1 - back) + Math.sin(turn) * across * back, foot + 2.7 + (up - 2.7) * back, -giantAt.ahead - Math.cos(turn) * across * back);
    look.lerp(aside, near);
    if (past > rests[0] && past < rests.at(-1)) {
      const [rightX, rightZ, towardX, towardZ] = [Math.sin(toView), -Math.cos(toView), Math.cos(toView), Math.sin(toView)];
      const fromFoot = ({ x, y: up, z }) => [(x - giantAt.x) * rightX + (z + giantAt.ahead) * rightZ, (x - giantAt.x) * towardX + (z + giantAt.ahead) * towardZ, up - foot];
      const [eye, goal] = routeAt(past, [fromFoot(position), fromFoot(look)]);
      const put = (to, [side, near, high]) => to.set(giantAt.x + rightX * side + towardX * near, foot + high, -giantAt.ahead + rightZ * side + towardZ * near);
      // At rest it still drifts a little.
      const held = Math.min(1, 6 * Math.min(...rests.map((at) => Math.abs(past - at))) + 0.35);
      eye[0] += 0.16 * held * Math.sin(time * 0.24);
      eye[2] += 0.08 * held * Math.sin(time * 0.31);
      put(position, eye);
      put(look, goal);
      position.y = Math.max(position.y, position.y + (surfaceAt(position.x, -position.z) + 0.7 - position.y) * (1 - under));
    }
  }
  return { ahead, afloat, rising };
}
