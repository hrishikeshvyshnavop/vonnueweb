// Scrolling that slows down while there is something to read, and goes on at its usual pace in between.

/**
 * @typedef {object} Stretch
 * @property {number} from In screens of the story, as `to`.
 * @property {number} to
 * @property {number} more How many screens of scrolling it takes on top of its own.
 */

/**
 * Lays out a part of the story that is `plain` screens long, with these stretches in it, in order and apart.
 * @param {number} plain
 * @param {Stretch[]} stretches
 */
export function lingering(plain, stretches) {
  /** How many screens of scrolling the whole part takes. */
  const long = stretches.reduce((sum, { more }) => sum + more, plain);
  return {
    long,
    /** How far through the story one is after a share of the scrolling, both 0 to 1. */
    wayAt(share) {
      let at = share * long;
      for (const { from, to, more } of stretches) {
        if (at <= from) break;
        const slowed = to - from + more;
        if (at < from + slowed) return (from + (at - from) / slowed * (to - from)) / plain;
        at -= more;
      }
      return at / plain;
    },
    /** The other way round. */
    shareAt(way) {
      const at = way * plain;
      return stretches.reduce((sum, { from, to, more }) => sum + Math.min(1, Math.max(0, (at - from) / (to - from))) * more, at) / long;
    },
  };
}
