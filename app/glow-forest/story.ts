// Everything the walk says, in reading order, after VONNUE_SCRIPT_WAYANAD.md: the forest is Wayanad,
// and each true thing about it stands beside one about Vonnue. The sources are in that script.

import { showText, showWalkText } from "../story-text";
import { lingering } from "../linger";
import { acts, later, screens, works } from "./journey";

export const contactEmail = "hello@vonnue.com";

export type Moment = {
  id: string;
  /** Where its words come and go, in screens of scrolling from the top (see `screens` in journey.js). */
  from: number;
  to: number;
  /** Without one there are no words: the scrolling only rests there. */
  title: string;
  /** The opening title, in the lines it stands in across the top of the first screen. */
  lines?: string[];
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
  /** Shows although the other words of the walk are off (see showWalkText in story-text.ts). */
  kept?: boolean;
  /** Its name in the list of the stages (see stages.tsx). */
  stage?: string;
  /** How long the glide on to it takes, in seconds, if not as long as its way asks for. */
  takes?: number;
  /** With more to read, in a wider column. */
  long?: boolean;
  /** With a button to the contact screen. */
  ask?: boolean;
  /** With the logos of the clients (see clients.tsx). */
  clients?: boolean;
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
    body: "Whether you’re a startup or an enterprise, tell us what you want to change. We’ll talk it through and suggest a first step.",
    centred: true,
    contact: true,
  },
];

/** The same, each where it falls once the walk has turned aside to the giant tree. */
export const moments = script.map((moment) => ({ ...moment, from: later(moment.from), to: later(moment.to) }));

/** Follows straight on from the misty hill. */
const stayed: Moment = {
  id: "stayed",
  from: 0, // shows soon after the last line of the hill (see `following` in misty-hill/lines.js)
  to: 2,
  title: "Every product starts small.",
  kept: true,
  soft: true,
};

/** The gap before it lets the words before it clear first. */
const grew: Moment = {
  id: "grew",
  from: 2.25,
  to: 4.25,
  title: "The ones that last grow in good company.", // which the clients then are
  kept: true,
  soft: true,
};

/** The words that show now (see showText in story-text.ts). */
/** At the foot of the giant, while the forest still stands round it. */
const rooted: Moment = {
  id: "rooted",
  // Once the view has turned to the giant, and until the forest behind it goes (see asideAt in journey.js).
  from: 6.25,
  to: 7.3,
  rest: 6.75,
  title: "Deep partnerships with the frontier.",
  body: "We work directly with the labs building today’s best models — and engineer the systems that make them work at enterprise scale.",
  clients: true,
  ask: true,
  soft: true,
};

/** How long the acts of the climb take, all together. */
const played = acts.reduce((sum, { held }) => sum + held, 0);

/** At the end of the climb, beside the giant, once its nodes are joined (see asideAt in journey.js). */
const living: Moment = {
  id: "living",
  from: 18 + played,
  to: 19.9 + played,
  nature: "The full cycle",
  title: "One partner, start to finish.",
  body: "Advice, software, data and AI, from your first idea to the everyday running of it.",
  soft: true,
  kept: true,
  ask: true,
  aside: true,
};

/**
 * The climb up the giant (see climbAt in journey.js) is the life of a piece of software, from its roots to its crown. It rests four times,
 * where a part of the tree is seen from close by, joined to its neighbours; what lies between is passed on the way there.
 */
const joined: Moment[] = [
  { id: "plan", stage: "Plan and design", takes: 5, title: "Know what to build first.", body: "We study how your business works, agree a clear plan with you, and design prototypes you can try." },
  { id: "build", stage: "Build and test", takes: 4.8, title: "Software made for your business.", body: "Our engineers build in short stages alongside your team, and test every part before your customers rely on it." },
  { id: "launch", stage: "Launch and connect", takes: 4.4, title: "Live, one step at a time.", body: "We launch in stages, link it to the tools and data you already use, and help your teams get started." },
  { id: "run", stage: "Run and improve", takes: 5.2, title: "Better with every version.", body: "We look after your live systems, learn from how people use them, and add AI where it helps." },
].map((moment, index) => {
  const start = 4 + acts[index].at + acts.slice(0, index).reduce((sum, { held }) => sum + held, 0);
  const at = (share: number) => start + share * acts[index].held;
  return { ...moment, nature: `0${index + 1} ${moment.stage}`, from: at(0.62), to: at(0.86), soft: true, kept: true, aside: "step", over: true };
});

/** The forest at work: what it does, beside each of the services (works.js draws them, in this order). */
const services = [
  { id: "advisory", title: "Technology advisory", body: "We help you decide what to change, where to start, and what can wait. We review your systems, talk to the people who use them, and weigh up the costs. You get a clear recommendation and a first step you can act on." },
  { id: "software", title: "Software engineering", body: "We design and build new products, internal platforms, cloud systems and APIs. We also modernise the software you already have, while your daily work keeps running. Your team gets the documentation to take it further." },
  { id: "data", title: "Data engineering", body: "We connect data that is scattered across your business, check its quality, and control who can see it. Your teams get reliable, up-to-date information for reports, decisions and AI, and spend less time fixing records by hand." },
  { id: "ai", title: "Applied AI", body: "We start with one real task and agree what a good result looks like. We test it in a small pilot, then connect what works to the systems you already use. Your people stay in charge of the decisions that matter." },
  { id: "experience", title: "Customer experience", body: "We find out where customers, staff and partners get stuck, using research and your own data. Then we design a better way, test it with the people who will use it, and build it. Where the data allows, we measure what changed." },
  { id: "product", title: "Product development", body: "We help you take a product from first idea to launch, and improve the ones people already rely on. We test prototypes with real users, release working software early, and let what we learn decide what to build next." },
  { id: "managed", title: "Managed services", body: "We run your live systems for you, so your team doesn’t have to. We watch over your applications, cloud and data platforms, step in when something goes wrong, and keep costs under control. You agree with us what we watch and how we respond." },
].map((moment, index) => {
  const rest = works.at + index * works.apart;
  return { ...moment, nature: `Services 0${index + 1} / 0${works.count}`, from: rest - 0.2, to: rest + 0.1, rest, stays: 2.8, takes: 3.8, kept: true, ask: true, long: true, aside: "step" as const };
});

/** Along the river, and up into the crowns, where the walk ends. Counted as if it had never stopped at the giant (see `later`). */
const onward: Moment[] = ([
  ...services,
  { id: "kabini", from: 6.9, to: 7.9, title: "The Kabini turns east.", body: "Most of Kerala’s rivers run west to a nearby sea. This one rises in Wayanad and takes the long way, across India." },
  { id: "world", from: 8.3, to: 9.3, title: "Our work goes further.", body: "From these hills to clients around the world." },
  // The river lies open here, which leads from the life cycle to the services.
  { id: "offer", from: 9.7, to: 10.5, takes: 5, nature: "Our services", title: "Seven ways we can help.", body: "From the first piece of advice to the everyday running of your systems. Start with one, or bring them together.", kept: true },
  { id: "decide", from: 18.6, to: 19.4, title: "You decide.", body: "You approve the plan, any change to its scope, and the day it goes live." },
  { id: "home", from: 20, to: 21, title: "Good work, close to home.", body: "We build technology careers in rural Kerala, so talented people don’t have to leave to have one." },
  { id: "hills", from: 21.4, to: 22.4, title: "The forest stays a forest.", body: "We work among these hills, and we want them to last." },
  { id: "contact", from: 22.8, to: Infinity, title: "Let’s build what lasts.", body: "Tell us what you want to change. We’ll talk it through and suggest a first step.", contact: true, takes: 5 },
] satisfies Moment[]).map((moment: Moment) => ({ ...moment, from: later(moment.from), to: later(moment.to), rest: moment.rest === undefined ? undefined : later(moment.rest), soft: true, over: true }));

const walk: Moment[] = [stayed, grew, rooted, ...joined, living, ...onward].sort((a, b) => a.from - b.from);
export const spoken = showText ? moments : walk.map((moment) => (showWalkText || moment.kept || moment.contact || moment.clients ? moment : { ...moment, title: "" }));

/** How many screens of scrolling each of the soft titles stays for: the page scrolls more slowly while one is there. */
const staying = 3;
/** The whole walk as it is scrolled. (The first of them comes up on the hill already, and has long enough.) */
export const walkWay = lingering(screens, spoken.filter(({ soft, title, from, to }) => soft && title && from > 0 && to < screens).map(({ from, to, stays = staying }) => ({ from, to, more: Math.max(0, stays - (to - from)) })));

/** Which words show at a place in the scroll, as an index into `spoken`, or -1 for none. */
export const momentAt = (screen: number) => spoken.findIndex(({ from, to }) => screen >= from && screen < to);

/** The stages of the life of a piece of software, on the climb up the giant. */
export const stages = joined;
/** Which of them the walk is at, or on its way to; -1 before the first and after the last, once the nodes on the tree (nodes.js) take over. */
export function stageAt(screen: number) {
  if (screen < rooted.to + 0.6 || screen >= living.from - 1.15) return -1;
  const next = joined.findIndex(({ to }) => screen < to);
  return next < 0 ? joined.length - 1 : next;
}

/** Which of a moment's items has its turn. */
export function turnAt({ from, to, items = [] }: Moment, screen: number) {
  return Math.min(items.length - 1, Math.max(0, Math.floor((screen - from) / (to - from) * items.length)));
}

