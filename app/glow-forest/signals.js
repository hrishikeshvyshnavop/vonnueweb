import { Vector4 } from "three";

// The signals that pass through the roots. None comes by itself: each starts where the visitor clicks, and
// spreads from there along everything that lies in its way, fainter as it goes.

const count = 5;
/** Where each of the last few started (in the forest's metres), and when. */
const sent = Array.from({ length: count }, () => new Vector4(0, 0, 0, -1000));
let next = 0;

/** For every material that shows them. One clock and one list, so they agree everywhere. */
export const signalUniforms = { uNow: { value: 0 }, uSent: { value: sent } };

export function sendSignal({ x, y, z }) {
  sent[next].set(x, y, z, signalUniforms.uNow.value);
  next = (next + 1) % count;
}

export const signalShader = `
  uniform float uNow;
  uniform vec4 uSent[${count}];
  // How strongly a signal shows at a place: a bright front with a short tail. (Metres a second, metres.)
  float signalAt(vec3 place, float speed, float reach) {
    float sum = 0.0;
    for (int index = 0; index < ${count}; index++) {
      float off = distance(place, uSent[index].xyz);
      float behind = (uNow - uSent[index].w) * speed - off;
      sum += step(0.0, behind) * exp(-behind * 1.3) * (1.0 - smoothstep(reach * 0.35, reach, off));
    }
    return min(1.0, sum);
  }
`;
