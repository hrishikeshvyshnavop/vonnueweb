// The lie of the land: a soft, mounded valley with a path winding along its floor. Everything in
// the forest stands on this one shape. Distances run forward from the start, along -z.

/** How far the walk goes, and how far the forest carries on beyond its end, in metres. */
export const walkLength = 92;
export const forestLength = 168;

export function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/** How far to the side the middle of the path lies. */
export const pathAt = (ahead) => 1.7 * Math.sin(ahead * 0.062) + 0.7 * Math.sin(ahead * 0.151 + 0.8);

export function heightAt(x, ahead) {
  const aside = Math.abs(x - pathAt(ahead));
  const open = 1 - Math.exp(-((aside / 4.2) ** 2));
  const mounds = 1.15 * Math.sin(x * 0.36 + ahead * 0.19) * Math.sin(ahead * 0.27 - x * 0.13 + 1.1)
    + 0.5 * Math.sin(x * 0.71 - ahead * 0.43 + 2.0) + 0.2 * Math.sin(x * 1.3 + ahead * 0.9);
  const roll = 0.3 * Math.sin(ahead * 0.21 + 0.6) + 0.12 * Math.sin(ahead * 0.62 + x * 0.35);
  return roll + open * (1.5 + mounds) + Math.min(5, aside * 0.075);
}

/** The slope of the ground: how fast it rises to the side and ahead. */
export function slopeAt(x, ahead, out) {
  const step = 0.06;
  out.x = (heightAt(x + step, ahead) - heightAt(x - step, ahead)) / (2 * step);
  out.ahead = (heightAt(x, ahead + step) - heightAt(x, ahead - step)) / (2 * step);
  return out;
}
