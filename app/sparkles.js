// The coloured light scattered through the whole story: violet, teal, emerald, gold, ember and
// magenta grains that twinkle on the bark, the roots, the forest, the lake and the stars. One
// palette and one spark shape, shared by every shader, so it reads as the same light throughout.

// jewel(h) runs through the palette as h goes 0–1; hueField(p) picks a hue that drifts slowly
// across space, so neighbouring grains share a colour and gather in clouds of it.
export const jewelChunk = `
  vec3 jewel(float h) {
    h = fract(h) * 6.0;
    vec3 violet = vec3(0.40, 0.30, 1.0);
    vec3 teal = vec3(0.12, 0.78, 0.95);
    vec3 emerald = vec3(0.22, 0.88, 0.48);
    vec3 gold = vec3(1.0, 0.72, 0.24);
    vec3 ember = vec3(1.0, 0.32, 0.18);
    vec3 magenta = vec3(0.92, 0.26, 0.86);
    vec3 color = mix(violet, teal, smoothstep(0.2, 1.0, h));
    color = mix(color, emerald, smoothstep(1.2, 2.0, h));
    color = mix(color, gold, smoothstep(2.2, 3.0, h));
    color = mix(color, ember, smoothstep(3.2, 4.0, h));
    color = mix(color, magenta, smoothstep(4.2, 5.0, h));
    return mix(color, violet, smoothstep(5.2, 6.0, h));
  }
  float hueField(vec3 p) {
    return 0.5 + 0.28 * sin(p.x * 1.7 + 1.3 * sin(p.y * 1.1 + p.z * 0.6))
      + 0.24 * sin(p.y * 2.3 - p.z * 1.4 + 1.1 * sin(p.x * 0.9));
  }
  // A grain's own twinkle: mostly a low glow, with a sharp flash now and then.
  float twinkle(float seed, float time) {
    float wave = 0.5 + 0.5 * sin(time * (0.7 + fract(seed * 31.7) * 1.9) + seed * 211.0);
    return 0.35 + 0.65 * wave * wave * wave;
  }
`;

// A spark's shape inside its point: a white-hot core, a coloured halo and four fine rays.
// Returns colour in rgb and coverage in a.
export const sparkChunk = `
  vec4 spark(vec2 local, vec3 hue, float light) {
    float radius = length(local);
    float core = 1.0 - smoothstep(0.03, 0.13, radius);
    float halo = exp(-radius * radius * 38.0);
    vec2 thin = abs(local);
    float rays = (exp(-thin.x * 46.0) * (1.0 - smoothstep(0.05, 0.48, thin.y))
      + exp(-thin.y * 46.0) * (1.0 - smoothstep(0.05, 0.48, thin.x)));
    float shape = clamp(core + halo * 0.6 + rays * 0.55, 0.0, 1.0) * light;
    return vec4(mix(hue, vec3(1.0), core * 0.7) * (0.8 + 0.5 * light), shape);
  }
`;
