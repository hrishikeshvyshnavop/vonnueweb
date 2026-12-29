// The lie of the land: a soft, mounded valley with a path winding along its floor. Everything in
// the forest stands on this one shape. Distances run forward from the start, along -z.

/** How far the forest goes, in metres. */
export const forestLength = 168;

export function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/** How far to the side the middle of the path lies. */
export const pathAt = (ahead) => 1.7 * Math.sin(ahead * 0.062) + 0.7 * Math.sin(ahead * 0.151 + 0.8);

// Well into the forest, out of sight from its edge, a river comes in from the left in a wide bend and takes over the valley floor.
export const waterLevel = -0.3;
/** Where the bend starts and ends, and how far to the side the river lies at its start. */
export const riverBend = { start: 52, end: 70, aside: 17 };

/** The middle of the river. (river.js holds the same course in its shader.) */
export function riverAt(ahead) {
  const bend = Math.min(4, Math.max(0, (riverBend.end - ahead) / (riverBend.end - riverBend.start)));
  return pathAt(ahead) - riverBend.aside * bend * bend;
}

/** How fast the river turns aside at a place. */
function riverSlant(ahead) {
  const long = riverBend.end - riverBend.start;
  const bend = (riverBend.end - ahead) / long;
  return 0.1054 * Math.cos(ahead * 0.062) + 0.1057 * Math.cos(ahead * 0.151 + 0.8) + (bend > 0 && bend < 4 ? 2 * riverBend.aside * bend / long : 0);
}

/** How far a place lies from the river's edge, in metres; less than nothing in the water. */
export function fromRiver(x, ahead) {
  const slant = riverSlant(ahead);
  return Math.abs(x - riverAt(ahead)) / Math.sqrt(1 + slant * slant) - (2.7 + 0.45 * Math.sin(ahead * 0.23));
}

/** The land, with the river's bed cut into it. */
export function heightAt(x, ahead) {
  const land = landAt(x, ahead);
  // Before the bend the river is far off to the side.
  if (ahead < 38 && x > -16) return land;
  const edge = fromRiver(x, ahead);
  if (edge > 4) return land;
  const bank = Math.max(0, Math.min(1, (edge + 0.5) / 4.5));
  const rise = bank * bank * (3 - 2 * bank);
  // The banks always stand a little out of the water, the bed well under it.
  return (waterLevel - 0.35) * (1 - rise) + Math.max(land, waterLevel + 0.15) * rise + (edge > 0 ? 0.33 * Math.min(1, edge / 0.5) * (1 - rise) : 0);
}

/** What one would stand on: the land, or the water where there is any. */
export const surfaceAt = (x, ahead) => Math.max(heightAt(x, ahead), fromRiver(x, ahead) < 1 ? waterLevel : -Infinity);

function landAt(x, ahead) {
  const path = pathAt(ahead);
  const aside = Math.abs(x - path);
  const open = 1 - Math.exp(-aside * aside / 17.64);
  const mounds = 1.15 * Math.sin(x * 0.36 + ahead * 0.19) * Math.sin(ahead * 0.27 - x * 0.13 + 1.1)
    + 0.5 * Math.sin(x * 0.71 - ahead * 0.43 + 2.0) + 0.2 * Math.sin(x * 1.3 + ahead * 0.9);
  const roll = 0.3 * Math.sin(ahead * 0.21 + 0.6) + 0.12 * Math.sin(ahead * 0.62 + x * 0.35);
  return roll + open * (1.5 + mounds) + Math.min(5, aside * 0.075);
}
