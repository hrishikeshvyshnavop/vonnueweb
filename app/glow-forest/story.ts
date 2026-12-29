// Everything the walk says, in reading order, after VONNUE_SCRIPT_WAYANAD.md: the forest is Wayanad,
// and each true thing about it stands beside one about Vonnue. The sources are in that script.

import { showText } from "../story-text";
import { lingering } from "../linger";
import { acts, later, screens, works } from "./journey";

export const contactEmail = "hello@vonnue.com";

export type Moment = {
  id: string;
  /** Where its words come and go, in screens of scrolling from the top (see `screens` in journey.js). */
  from: number;
  to: number;
  title: string;
  /** The opening title, in the lines it stands in across the top of the first screen. */
  lines?: string[];
  /** The words of the title that carry the accent colour. */
  accent?: string;
  /** What the forest does meanwhile, in small letters above the title. */
  nature?: string;
  body?: string;
  items?: { title: string; body: string }[];
  /** The items take turns, one after another, as the page scrolls. */
  inTurn?: boolean;
  /** Comes straight at the visitor, not a little above or below the middle. */
  centred?: boolean;
  /** Clears out of a blur in its place, as the lines on the misty hill do, in place of flying past. */
  soft?: boolean;
  /** Stands at the right of the picture, beside what is in the middle of it; or at its left. */
  aside?: boolean | "step" | "left";
  contact?: boolean;
  /** Stands over a bright part of the picture, which darkens a little behind it. */
  over?: boolean;
  /** How many screens of scrolling it stays for, if not as long as the others. */
  stays?: number;
  /** Where the scrolling comes to rest for it, if not halfway. */
  rest?: number;
};

const script: Moment[] = [
  // The forest.
  {
    id: "wayanad",
    from: 0,
    to: 2,
    title: "This is Wayanad.",
    lines: ["This is", "Wayanad"],
    body: "High in the hills of Kerala. About two-fifths of it is forest. All of it is home.",
  },
  {
    id: "older",
    from: 2,
    to: 4,
    title: "Older than the Himalaya.",
    body: "These hills belong to the Western Ghats, which stood here first. It’s a good place to learn to build things that last.",
  },
  {
    id: "closer",
    from: 4,
    to: 6.2,
    title: "Look closer.",
    body: "In Kerala’s evergreen forests, when the monsoon comes, a tiny mushroom glows green in the dark. You might not expect a technology company here, either.",
  },
  // The river.
  {
    id: "west",
    from: 6.5,
    to: 7.5,
    title: "Almost every river in Kerala runs west.",
    body: "There are 44. For 41 of them, the sea is close and the way is short.",
  },
  {
    id: "kabini",
    from: 7.5,
    to: 8.5,
    title: "The Kabini turns east.",
    body: "It rises here in Wayanad, joins the Kaveri, and goes the long way, to the far side of India.",
  },
  {
    id: "further",
    from: 8.5,
    to: 9.5,
    title: "Our work goes further.",
    body: "To SES, Grab, The Economist, GIC, Eagle Eye Networks, Manulife and Bosch. With offices in Singapore, Luxembourg and the United States.",
  },
  // The roots.
  {
    id: "together",
    from: 14,
    to: 15.3,
    title: "Almost nothing here grows alone.",
    body: "In hills that share a biosphere reserve with Wayanad, scientists studied 147 kinds of plant. 141 had fungi living in their roots. The partnership is called mycorrhiza.",
  },
  {
    id: "exchange",
    from: 15.3,
    to: 16.5,
    title: "Both sides give.",
    body: "The fungi reach nutrients the roots can’t. The plant pays them in sugar. We work the same way: you know your business, and we bring advisory, design and engineering.",
  },
  {
    id: "bring",
    from: 16.5,
    to: 19.1,
    title: "What we bring.",
    inTurn: true,
    items: [
      { title: "Technology advisory", body: "Decide what to change and where to start." },
      { title: "Software engineering", body: "Build, connect and modernise the systems you rely on." },
      { title: "Data engineering", body: "Bring scattered data together, ready to use." },
      { title: "Applied AI", body: "Prove what works, then put it into operation." },
      { title: "Customer experience", body: "Find where journeys break down, and fix them." },
      { title: "Product development", body: "Take a product from idea to launch and beyond." },
      { title: "Managed services", body: "Run and improve live systems, with 24/7 monitoring for critical platforms." },
    ],
  },
  {
    id: "ours",
    from: 19.1,
    to: 20.3,
    title: "Our side.",
    items: [
      { title: "Care", body: "We learn what your system must withstand before we change it." },
      { title: "Own", body: "A named lead owns the work, and raises risks early." },
      { title: "Stay", body: "We plan for life after launch." },
    ],
  },
  {
    id: "yours",
    from: 20.3,
    to: 21.5,
    title: "Your side.",
    body: "You approve the plan. You approve every change to its scope. You decide when to go live. You accept the finished service.",
  },
  // The return.
  {
    id: "home",
    from: 22.8,
    to: 24.1,
    title: "Good work, close to home.",
    body: "We build demanding technology careers in rural Kerala, so talented people don’t have to leave to do them. 45% of our engineers are women.",
  },
  {
    id: "forest",
    from: 24.1,
    to: 25.3,
    title: "The forest stays a forest.",
    body: "Our headquarters runs entirely on solar power. In 2026, Wayanad was declared India’s first district free of electronic waste.",
  },
  {
    id: "contact",
    from: 25.3,
    to: Infinity,
    title: "Let’s build what lasts.",
    accent: "what lasts.",
    body: "Whether you’re a startup or an enterprise, tell us what you want to change. We’ll talk it through and suggest a first step.",
    centred: true,
    contact: true,
  },
];

/** The same, each where it falls once the walk has turned aside to the giant tree. */
export const moments = script.map((moment) => ({ ...moment, from: later(moment.from), to: later(moment.to) }));

/** Follows straight on from "Ours began here." on the misty hill. */
const stayed: Moment = {
  id: "stayed",
  from: 0, // shows soon after the last line of the hill (see `following` in misty-hill/lines.js)
  to: 2,
  title: "And here we stayed.",
  soft: true,
};

/** The gap before it lets the words before it clear first. */
const grew: Moment = {
  id: "grew",
  from: 2.25,
  to: 4.25,
  title: "The forest kept growing.",
  soft: true,
};

/** The climb up the giant (see climbAt in journey.js): how Vonnue builds, one part of the tree at a time. */
const climb: Moment[] = [
  { id: "roots", from: 9.8, to: 10.9, title: "First, the roots.", body: "We learn what your system must withstand before we change it.", over: true },
  { id: "trunk", from: 11.5, to: 12.6, title: "Then, the trunk.", body: "We build one strong core that everything else can rest on." },
  { id: "boughs", from: 13.2, to: 14.3, title: "Then, it branches.", body: "New products, data and AI grow from that core, not beside it." },
  { id: "crown", from: 14.9, to: 16, title: "And it keeps growing.", body: "We stay after launch, to run it and improve it." },
].map((moment, index) => {
  // Each is followed by an act of its own.
  const wait = acts.slice(0, index).reduce((sum, { held }) => sum + held, 0);
  return { ...moment, from: moment.from + wait, to: moment.to + wait, soft: true, aside: "step" };
});

/** The words that show now (see showText in story-text.ts). */
/** At the foot of the giant, while the forest still stands round it. */
const rooted: Moment = {
  id: "rooted",
  from: 5.6,
  to: 7.1,
  title: "Rooted in Wayanad.",
  body: "Our home is in these hills. Our work reaches around the world.",
  soft: true,
  aside: "left",
};

/** How long the acts of the climb take, all together. */
const played = acts.reduce((sum, { held }) => sum + held, 0);

/** At the end of the climb, beside the giant, once its nodes are joined (see asideAt in journey.js). */
const living: Moment = {
  id: "living",
  from: 18 + played,
  to: 19.9 + played,
  title: "One living system.",
  body: "Root, trunk and leaf, each doing its part. We build technology the same way.",
  soft: true,
  aside: true,
};

/** While each part of the giant is seen from close by, joined to its neighbours. */
const joined: Moment[] = [
  { id: "alone", title: "Nothing great grows alone.", body: "You know your business. We bring the engineering." },
  { id: "strands", title: "Many strands. One core.", body: "Your software and your data, working from the same place." },
  { id: "further", title: "Further, together.", body: "We connect your systems to the partners and platforms you work with." },
  { id: "room", title: "Room for what’s next.", body: "You choose what to add. We keep the rest running." },
].map((moment, index) => {
  const start = 4 + acts[index].at + acts.slice(0, index).reduce((sum, { held }) => sum + held, 0);
  const at = (share: number) => start + share * acts[index].held;
  return { ...moment, from: at(0.62), to: at(0.86), soft: true, aside: "step", over: true };
});

/** The forest at work: what it does, beside each of the services (works.js draws them, in this order). */
const services = [
  { id: "advisory", nature: "A root feels its way to water.", title: "Technology advisory", body: "Find where to start, before you build." },
  { id: "software", nature: "Branches grow from one trunk.", title: "Software engineering", body: "Build, connect and modernise the systems you rely on." },
  { id: "data", nature: "Raindrops gather into a stream.", title: "Data engineering", body: "Bring scattered data together, ready to use." },
  { id: "ai", nature: "Many seedlings, and one reaches the light.", title: "Applied AI", body: "Prove what works, then put it to work." },
  { id: "experience", nature: "A trail worn clear by many feet.", title: "Customer experience", body: "Find where journeys break down, and fix them." },
  { id: "product", nature: "A seed opens and becomes a tree.", title: "Product development", body: "Take a product from idea to launch and beyond." },
  { id: "managed", nature: "The forest glows through the night.", title: "Managed services", body: "Run and improve your live systems." },
].map((moment, index) => {
  const rest = works.at + index * works.apart;
  return { ...moment, from: rest - 0.2, to: rest + 0.2, rest, stays: 2.8, aside: "step" as const };
});

/** Along the river, and up into the crowns, where the walk ends. Counted as if it had never stopped at the giant (see `later`). */
const onward: Moment[] = ([
  ...services,
  { id: "kabini", from: 6.9, to: 7.9, title: "The Kabini turns east.", body: "Most of Kerala’s rivers run west to a nearby sea. This one rises in Wayanad and takes the long way, across India." },
  { id: "world", from: 8.3, to: 9.3, title: "Our work goes further.", body: "From these hills to clients around the world." },
  { id: "knows", from: 9.7, to: 10.5, title: "The forest already knows how." },
  { id: "decide", from: 18.6, to: 19.4, title: "You decide.", body: "You approve the plan, any change to its scope, and the day it goes live." },
  { id: "home", from: 20, to: 21, title: "Good work, close to home.", body: "We build technology careers in rural Kerala, so talented people don’t have to leave to have one." },
  { id: "hills", from: 21.4, to: 22.4, title: "The forest stays a forest.", body: "We work among these hills, and we want them to last." },
  { id: "contact", from: 22.8, to: Infinity, title: "Let’s build what lasts.", accent: "what lasts.", body: "Tell us what you want to change. We’ll talk it through and suggest a first step.", contact: true },
] satisfies Moment[]).map((moment: Moment) => ({ ...moment, from: later(moment.from), to: later(moment.to), rest: moment.rest === undefined ? undefined : later(moment.rest), soft: true, over: true }));

export const spoken = showText ? moments : [stayed, grew, rooted, ...climb, ...joined, living, ...onward].sort((a, b) => a.from - b.from);

/** How many screens of scrolling each of the soft titles stays for: the page scrolls more slowly while one is there. */
const staying = 3;
/** The whole walk as it is scrolled. ("And here we stayed." comes up on the hill already, and has long enough.) */
export const walkWay = lingering(screens, spoken.filter(({ soft, from, to }) => soft && from > 0 && to < screens).map(({ from, to, stays = staying }) => ({ from, to, more: Math.max(0, stays - (to - from)) })));

/** Which words show at a place in the scroll, as an index into `spoken`, or -1 for none. */
export const momentAt = (screen: number) => spoken.findIndex(({ from, to }) => screen >= from && screen < to);

/** Which of a moment's items has its turn. */
export function turnAt({ from, to, items = [] }: Moment, screen: number) {
  return Math.min(items.length - 1, Math.max(0, Math.floor((screen - from) / (to - from) * items.length)));
}

