// The preloader's valley: chains of dots flowing over low mounds, lilac far off and teal near. The
// page draws them while it loads, and the forest scene takes the same dots over and lets them fly.

/** The size of the drawing the dots are placed on; it covers its box, resting on the lower edge. */
export const valleySize = { width: 1600, height: 360 };

export const valleyChains = Array.from({ length: 26 }, (_, chain) => {
  const near = chain / 25;
  const gap = 7 + near * 7;
  const dots = Array.from({ length: Math.ceil(1640 / gap) }, (_, dot) => {
    const x = -20 + (dot + (chain % 2) / 2) * gap;
    const swell = Math.sin(x * 0.0052 + near * 2.4) * 30 + Math.sin(x * 0.0121 - near * 3.1) * 13;
    const y = 74 + near ** 1.35 * 250 + swell * (0.55 + near * 0.7);
    return { x, y, bead: Math.sin(dot * 12.9898 + chain * 78.233) > 0.965 };
  });
  const color = [150 - near * 85, 150 + near * 55, 245 - near * 20].map(Math.round) as [number, number, number];
  return { near, dots, color, width: 1.3 + near * 0.9 };
});
