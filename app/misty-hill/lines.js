import { lingering } from "../linger";

// What the misty hill says before the walk begins: first who we are, then one line at a time, each held while the mist thins.
// The way through it is measured from 0 to 1; `from` is where a line takes over from the one before.

/**
 * @typedef {object} Line
 * @property {number} from
 * @property {number} [to] Where it goes, if there is a while without words after it.
 * @property {string[]} [title] In large letters, line by line.
 * @property {string[]} [say] In smaller ones, sentence by sentence.
 * @property {string} [text] The small text beneath.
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
    title: ["We build", "what lasts"],
    text: "Turning early momentum into durable adoption, revenue, and long-term ecosystem value.",
  },
  { from: 0.53, say: ["Something old is standing out there, and still growing."], leaves: true },
  { from: 0.61, say: ["Every system has roots.", "Come and see ours."], leaves: true },
  // The root is alight by now, and leads into the forest (see trail.js).
  { from: 0.7, say: ["Ours began here."], text: "In the hills of Wayanad, Kerala.", leaves: true },
];
/** Where the last line goes, and where the forest's own words take over. */
export const parting = 0.88;
/** Where "And here we stayed." comes, by the scroll itself: it does not wait for the picture to catch up. */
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
