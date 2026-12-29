/**
 * Shader code by which the forest gathers on arrival, as `uOpen` goes from 0 to 1. Nothing fades in:
 * every grain comes flying from the hill, over the hollow, and settles in its place.
 */
export const gathering = `
  uniform float uOpen;
  // How far a grain has come (0-1): near before far, and low before high.
  float gatheredBy(float open, float away, float height, float seed) {
    return smoothstep(0.0, 0.7, open * 2.35 - min(1.0, away / 60.0) - 0.3 * height - 0.3 * seed);
  }
  float gathered(float away, float height, float seed) { return gatheredBy(uOpen, away, height, seed); }
  vec3 scatter(vec3 at) {
    return fract(sin(vec3(dot(at, vec3(127.1, 311.7, 74.7)), dot(at, vec3(269.5, 183.3, 246.1)), dot(at, vec3(113.5, 271.9, 124.6)))) * 43758.5453);
  }
  // Where it is on its way there: out of the low drift before the trees, round and up.
  vec3 flown(vec3 home, float here, vec3 chance) {
    float back = min(17.0, 0.5 * distance(home, cameraPosition)) * (0.35 + 0.65 * chance.x);
    vec3 from = vec3(home.x + (chance.y - 0.5) * 13.0, min(home.y, 0.0) + 0.6 + 5.0 * chance.z * chance.z, home.z + back);
    float turn = 6.283 * (chance.y + 0.8 * here);
    return mix(from, home, here) + sin(3.14159 * here) * (0.5 + 1.3 * chance.z) * vec3(cos(turn), 0.7 * sin(turn), 0.0);
  }
  // It glows faintly in flight, and fully once it has settled.
  float kindled(float here) { return smoothstep(0.0, 0.15, here) * mix(0.4, 1.0, smoothstep(0.55, 1.0, here)); }
`;
