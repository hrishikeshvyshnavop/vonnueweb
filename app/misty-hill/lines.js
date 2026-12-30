import { lingering } from "../linger";

// What the misty hill says before the walk begins: first who we are, then one line at a time, each held while the mist thins.
// The way through it is measured from 0 to 1; `from` is where a line takes over from the one before.

/**
 * @typedef {object} Line
 * @property {number} from
 * @property {number} [to] Where it goes, if there is a while without words after it.
 * @property {string} [eyebrow] A small line above the title.
 * @property {string[]} [title] In large letters, line by line.
 * @property {string[]} [say] In smaller ones, sentence by sentence.
 * @property {string} [text] The small text beneath.
 * @property {string} [ask] A button to the contact screen, in place of the one to scroll on.
 * @property {boolean} [leaves] There are leaves behind it, so on phones it stands under them.
 */

/**
 * How much real scrolling one of those screens takes, here and all along the walk: at 1 a whole screen of the page, at 0.5 half
 * of one. The lower it is, the less there is to scroll. Everything keeps its order and its share.
 */
export const pace = 0.5;

/** @type {Line[]} */
export const lines = [
  // Then the hill turns into the forest, with no words to draw the eye away from it.
  {
    from: 0,
    to: 0.2,
    eyebrow: "Technology partner for enterprises and startups",
    title: ["Architecting the", "AI-native enterprise"],
    text: "We help you decide what to build, engineer it, and keep it running.",
  },
  { from: 0.53, say: ["We embed. We build."], leaves: true },
  { from: 0.6, say: ["We don’t stop until", "it’s in production."], ask: "Start a conversation", leaves: true },
  { from: 0.67, say: ["We use artificial intelligence", "to help you reimagine your business", "through a digital lens."], leaves: true },
  // The root is alight by now, and leads into the forest (see trail.js).
  { from: 0.74, say: ["Our breadth of capabilities", "and the depth of our expertise"], leaves: true },
  { from: 0.81, say: ["will help you build more", "impactful products."], leaves: true },
];
/** Where the last line goes, and where the forest's own words take over. */
export const parting = 0.88;
/** Where the first words of the forest come, by the scroll itself: it does not wait for the picture to catch up. */
export const following = 0.92;
export const arrival = 0.95;

// The hill is 7.6 screens long, and the scrolling slows down for each line, so that it can be read in peace.
export const plain = 7.6;
const staying = 2.95; // screens of scrolling for each
export const hillWay = lingering(plain, lines.map((line, index) => {
  const [from, to] = [line.from * plain, (line.to ?? lines[index + 1]?.from ?? parting) * plain];
  return { from, to, more: Math.max(0, staying - (to - from)) };
}));
/** How long the hill lasts, in screens of scrolling, before the walk itself starts. */
export const lead = hillWay.long;
