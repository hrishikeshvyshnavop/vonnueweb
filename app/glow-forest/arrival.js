import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial } from "three";
import { valleyChains, valleySize } from "../valley-dots";
import { heightAt, pathAt, seeded } from "./valley";

// The way in from the preloader. Its dots, those of the valley and of the logo, are drawn again at
// the very same places on the screen; then they let go and fly: the valley's down onto the ground
// of the forest, the logo's up among the leaves.

const seconds = 3.8;
const copies = 5; // each dot breaks into this many

const vertexShader = `
  uniform float uFlight;
  uniform float uHeight;
  uniform float uPixel;
  uniform float uTime;
  attribute vec4 start; // where on the screen, how wide the dot is, and its seed
  attribute vec4 tint; // its colour, and whether it is the dot itself (1) or breaks off from it (0)
  varying vec3 vLight;
  void main() {
    // The dots nearest the middle let go first.
    float wait = 0.14 + 0.16 * min(1.0, length(start.xy)) + 0.12 * start.w;
    float t = clamp((uFlight - wait) / 0.5, 0.0, 1.0);
    float ease = t * t * (3.0 - 2.0 * t);
    vec4 place = projectionMatrix * viewMatrix * vec4(position, 1.0);
    vec2 end = place.xy / max(0.2, place.w);
    vec2 at = mix(start.xy, end, ease);
    // On the way they are caught in a slow, shared swirl.
    float adrift = sin(3.14159 * ease);
    float turn = start.x * 3.0 + start.y * 4.0 + uFlight * 5.0 + start.w * 2.2;
    at += vec2(cos(turn), sin(turn) * 1.4 + 0.5) * adrift * (0.05 + 0.09 * start.w);
    float landed = smoothstep(0.86, 1.0, t);
    float size = mix(start.z * uPixel, max(1.4, 0.016 * uHeight * projectionMatrix[1][1] * 0.5 / max(0.5, place.w)), ease);
    float shown = max(1.2, size);
    vLight = tint.rgb * mix(smoothstep(0.0, 0.25, t) * 0.8, 1.0, tint.w) * (1.0 - landed) * min(1.0, size / shown + 0.15 * ease);
    gl_PointSize = shown;
    gl_Position = vec4(at, 0.0, 1.0);
  }
`;
const fragmentShader = `
  varying vec3 vLight;
  void main() {
    // The colours are the page's own, so they go to the screen as they are.
    gl_FragColor = vec4(vLight * (1.0 - smoothstep(0.34, 0.5, length(gl_PointCoord - 0.5))), 1.0);
  }
`;

/** Where the logo's beads lie, as shares of its box: the same rows, 4px apart, the page cuts it into. */
function logoBeads(image, box) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(box.width);
  canvas.height = Math.round(box.height);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context || !canvas.width || !canvas.height) return [];
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const beads = [];
  for (let y = 2; y < canvas.height; y += 4) {
    for (let x = 2; x < canvas.width; x += 4) if (data[(y * canvas.width + x) * 4 + 3] > 110) beads.push([x, y]);
  }
  return beads;
}

/** Readies the logo ahead of time, so the flight need not wait for it. */
export function loadLogo() {
  const image = new Image(418, 68);
  image.src = "/vonnue-logo.svg";
  return image;
}

/**
 * Takes over the dots of the preloader that is on the page now. Returns nothing if there is none.
 * `ahead` is how far along the walk the visitor stands.
 */
export function createArrival({ viewport, logo, ahead, uTime, uHeight }) {
  const frame = viewport.getBoundingClientRect();
  const valley = viewport.querySelector(".preloader__valley")?.getBoundingClientRect();
  const mark = viewport.querySelector(".preloader__logo")?.getBoundingClientRect();
  if (!valley?.width || !frame.width) return undefined;
  const random = seeded(6151);
  const [position, start, tint] = [[], [], []];
  const add = (x, y, width, color, land) => {
    const px = (x - frame.left) / frame.width * 2 - 1;
    const py = 1 - (y - frame.top) / frame.height * 2;
    for (let copy = 0; copy < copies; copy++) {
      position.push(...land(px, copy));
      start.push(px, py, width, random());
      tint.push(...color.map((part) => part / 255), copy ? 0 : 1);
    }
  };

  const scale = Math.max(valley.width / valleySize.width, valley.height / valleySize.height);
  const left = valley.left + (valley.width - valleySize.width * scale) / 2;
  const top = valley.bottom - valleySize.height * scale;
  for (const { near, dots, color, width } of valleyChains) {
    for (const { x, y, bead } of dots) {
      // A chain low on the screen settles close by, a high one further into the valley.
      add(left + x * scale, top + y * scale, width * (bead ? 2.4 : 1) * scale, bead ? color : color.map((part) => part * 0.8), (px) => {
        const away = 2.6 + (1 - near) ** 1.6 * 30 + random() * 3;
        const across = pathAt(ahead + away) * 0.7 + (px + (random() - 0.5) * 0.3) * (1.5 + away * 0.85);
        return [across, heightAt(across, ahead + away) + 0.03, -(ahead + away)];
      });
    }
  }
  if (mark?.width && logo.complete && logo.naturalWidth) {
    for (const [x, y] of logoBeads(logo, mark)) {
      const share = x / mark.width;
      add(mark.left + x, mark.top + y, 3.4, [143 + share * 26, 230 - share * 34, 242 + share * 13], (px, copy) => {
        const away = 9 + random() * 17;
        const side = (copy % 2 ? 1 : -1) * (3 + random() * away * 0.55);
        const across = pathAt(ahead + away) + side;
        return [across, heightAt(across, ahead + away) + 5 + random() * 8, -(ahead + away)];
      });
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("start", new Float32BufferAttribute(start, 4));
  geometry.setAttribute("tint", new Float32BufferAttribute(tint, 4));
  const uFlight = { value: 0 };
  const uPixel = { value: 1 };
  const points = new Points(geometry, new ShaderMaterial({
    vertexShader, fragmentShader, uniforms: { uFlight, uPixel, uHeight, uTime },
    blending: AdditiveBlending, transparent: true, depthTest: false, depthWrite: false,
  }));
  points.frustumCulled = false;
  points.renderOrder = 10;
  return {
    points,
    /** Moves the flight on. True once every dot has landed. */
    update(step, pixel) {
      uFlight.value += step / seconds;
      uPixel.value = pixel;
      return uFlight.value >= 1;
    },
    dispose() {
      geometry.dispose();
      points.material.dispose();
    },
  };
}
