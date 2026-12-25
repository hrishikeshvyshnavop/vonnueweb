/** Shader code by which the forest gathers out of the dark on arrival, as `uOpen` goes from 0 to 1. */
export const gathering = `
  uniform float uOpen;
  // How far a grain has come (0-1): near before far, and low before high.
  float gathered(float away, float height, float seed) {
    return smoothstep(0.0, 0.3, uOpen * 1.9 - min(1.0, away / 60.0) - 0.3 * height - 0.3 * seed);
  }
`;
