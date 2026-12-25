import { BackSide, Color, Mesh, PerspectiveCamera, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, Vector3, WebGLRenderTarget } from "three";
import { showText } from "./story-text";

// The survey drawn over the hero tree: white nodes pinned to its wood and roots, joined by
// straight lines, with small daylight pictures of the tree and hairline data labels. The nodes
// are places on the tree itself, so the drawing turns with it.

// Places in the tree's own space (see hero-tree.js). `picture` is where the picture's top left
// corner sits from the node, as a share of its size; `label` places a data label the same way.
const nodes = [
  { at: [-1.5, 3.72, 0], picture: [-0.5, -0.55], view: 0 },
  { at: [0.2, 4.3, -0.1], picture: [-0.5, -0.52], view: 1, label: [-0.62, 1.55], name: "Limb 03" },
  { at: [1.5, 3.55, 0.1], picture: [-0.45, -0.45], view: 2, frame: 1.2, label: [-1.25, 1.35], name: "Limb 05" },
  { at: [0.64, 3.2, 0.15], picture: [-0.5, -0.5], view: 3, small: true },
  { at: [0.36, 2.88, 0.1], outline: 0.45 },
  { at: [0.28, 1.42, 0.5], picture: [-0.55, -0.5], view: 4, label: [-0.95, -1.3], name: "Trunk" },
  { at: [-1.95, 0.08, 0.5], picture: [-0.62, -0.42], view: 5, label: [-0.5, 0.85], name: "Root 07" },
  { at: [0, 0.05, 1.05], picture: [-0.62, -0.55], view: 6, label: [-0.85, 0.75], name: "Root 01" },
  { at: [-1.75, -0.1, 1.25] },
  { at: [1.75, -0.1, 1.45], picture: [-0.7, -0.45], view: 7 },
];
const links = [[0, 1], [0, 2], [1, 3], [3, 9], [2, 4], [4, 5], [5, 6], [6, 7], [7, 8]];
// Where each picture was taken from, and what it looks at.
const views = [
  [[-1.2, 1.6, 4.2], [-0.4, 1.7, 0]], [[0.6, 1.5, 3.4], [0.3, 2.1, 0]], [[1.8, 1.4, 3.8], [0.4, 0.9, 0]], [[0.8, 1.2, 2.8], [0.5, 1.9, 0]],
  [[0.2, 1.9, 4.6], [0.1, 1.5, 0]], [[-2.6, 1.2, 3.4], [-0.2, 0.9, 0]], [[0.9, 1.3, 4], [0, 0.8, 0]], [[-0.4, 1.8, 5], [0, 1.6, 0]],
];
const pictureSize = 160;

// A soft daylight glade behind the tree: lawn, bluebells, blurred trunks and pale sky.
const gladeMaterial = () => new ShaderMaterial({
  side: BackSide,
  vertexShader: "varying vec3 vWay; void main() { vWay = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `
    varying vec3 vWay;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    void main() {
      vec2 at = vec2(atan(vWay.x, vWay.z), vWay.y);
      float ground = smoothstep(0.03, -0.06, at.y);
      vec3 leaves = mix(vec3(0.05, 0.12, 0.04), vec3(0.42, 0.52, 0.42), noise(at * vec2(9.0, 11.0)) * 0.6 + noise(at * 26.0) * 0.4);
      leaves *= 1.0 - 0.55 * smoothstep(0.62, 0.75, noise(vec2(at.x * 16.0, at.y * 0.8)));
      vec3 lawn = mix(vec3(0.07, 0.15, 0.03), vec3(0.24, 0.36, 0.10), noise(at * vec2(20.0, 60.0)));
      lawn = mix(lawn, vec3(0.26, 0.20, 0.55), smoothstep(0.6, 0.8, noise(at * vec2(14.0, 46.0) + 5.0)) * 0.8);
      gl_FragColor = vec4(mix(leaves, lawn, ground), 1.0);
      #include <colorspace_fragment>
    }
  `,
});

/** Takes the daylight pictures once, from the real tree, into small canvases. */
function takePictures(renderer, { wood, roots }) {
  const scene = new Scene();
  const glade = new Mesh(new SphereGeometry(30, 24, 16), gladeMaterial());
  scene.add(glade);
  const parts = [wood, roots].map((mesh) => {
    const material = mesh.material.clone();
    material.uniforms.uPhoto.value = 1;
    material.uniforms.uShow.value = 1;
    const part = new Mesh(mesh.geometry, material);
    scene.add(part);
    return part;
  });
  const camera = new PerspectiveCamera(33, 1, 0.1, 80);
  const target = new WebGLRenderTarget(pictureSize, pictureSize);
  target.texture.colorSpace = SRGBColorSpace;
  const pixels = new Uint8Array(pictureSize * pictureSize * 4);
  const clear = renderer.getClearColor(new Color());
  const alpha = renderer.getClearAlpha();
  const pictures = views.map(([from, to]) => {
    camera.position.set(...from);
    camera.lookAt(new Vector3(...to));
    glade.position.copy(camera.position);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, pictureSize, pictureSize, pixels);
    const picture = document.createElement("canvas");
    picture.width = pictureSize;
    picture.height = pictureSize;
    const context = picture.getContext("2d");
    const image = context.createImageData(pictureSize, pictureSize);
    // WebGL counts rows from the bottom.
    for (let row = 0; row < pictureSize; row++) {
      const start = (pictureSize - 1 - row) * pictureSize * 4;
      image.data.set(pixels.subarray(start, start + pictureSize * 4), row * pictureSize * 4);
    }
    context.putImageData(image, 0, 0);
    return picture;
  });
  renderer.setRenderTarget(null);
  renderer.setClearColor(clear, alpha);
  target.dispose();
  glade.geometry.dispose();
  glade.material.dispose();
  parts.forEach((part) => part.material.dispose());
  return pictures;
}

const ease = (value) => {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
};

/** Draws the survey on its own canvas laid over the forest. */
export function createTreeSurvey(canvas, renderer, giant, hero) {
  const context = canvas.getContext("2d");
  const pictures = takePictures(renderer, hero);
  const world = nodes.map(({ at }) => new Vector3(...at).multiplyScalar(giant.scale).add(giant.base));
  const top = new Vector3(0, 4.75, 0).multiplyScalar(giant.scale).add(giant.base);
  const foot = new Vector3(0, 0, 0).add(giant.base);
  const place = new Vector3();
  let width = 0;
  let height = 0;
  let ratio = 1;
  let drawn = false;

  const project = (point, camera) => {
    place.copy(point).project(camera);
    return [(place.x * 0.5 + 0.5) * width, (0.5 - place.y * 0.5) * height];
  };
  const text = (value, x, y, size, alpha, weight = 500) => {
    context.font = `${weight} ${size}px ui-monospace, "Cascadia Mono", Consolas, monospace`;
    context.fillStyle = `rgb(232 238 246 / ${alpha})`;
    context.fillText(value, x, y);
  };
  const box = (x, y, w, h, alpha) => {
    context.strokeStyle = `rgb(222 232 244 / ${alpha})`;
    context.lineWidth = 0.75;
    context.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w), Math.round(h));
  };

  return {
    resize(nextWidth, nextHeight) {
      width = nextWidth;
      height = nextHeight;
      ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      drawn = false;
    },
    /** `amount` (0–1) draws the survey on, line by line, and takes it off again. */
    draw(camera, amount) {
      if (amount <= 0) {
        if (drawn) context.clearRect(0, 0, canvas.width, canvas.height);
        drawn = false;
        return;
      }
      drawn = true;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      const points = world.map((point) => project(point, camera));
      const [topX, topY] = project(top, camera);
      const [, footY] = project(foot, camera);
      const unit = (footY - topY) / 4.75;
      // On a phone the words sit under the tree, so only the nodes, lines and pictures show.
      const roomy = width >= 640;
      const size = unit * (roomy ? 0.58 : 0.5);
      const small = Math.max(8, Math.min(11, unit * 0.075));
      // Each part arrives in turn, following the lines from node to node.
      const at = (index) => ease((amount - index * 0.06) / 0.3);

      nodes.forEach(({ picture, view, frame, outline, small: little }, index) => {
        const shown = at(index);
        const [x, y] = points[index];
        if (outline) box(x - size * outline * 0.7, y - size * 0.1, size * outline, size * outline * 1.3, 0.5 * shown);
        if (!picture || shown <= 0) return;
        const side = size * (little ? 0.82 : 1);
        const left = x + picture[0] * side;
        const upper = y + picture[1] * side;
        context.globalAlpha = shown * 0.94;
        // Pictures open from the middle, like a shutter.
        context.drawImage(pictures[view], 0, pictureSize * (0.5 - shown / 2), pictureSize, pictureSize * shown, left, upper + side * (0.5 - shown / 2), side, side * shown);
        context.globalAlpha = 1;
        box(left, upper, side, side, 0.35 * shown);
        if (frame) box(left - side * 0.12, upper - side * 0.1, side * frame, side * frame, 0.45 * shown);
        // Cross hairs over the picture.
        context.strokeStyle = `rgb(222 232 244 / ${0.28 * shown})`;
        context.beginPath();
        context.moveTo(left, upper + side * 0.36);
        context.lineTo(left + side, upper + side * 0.36);
        context.moveTo(left + side * 0.3, upper);
        context.lineTo(left + side * 0.3, upper + side);
        context.stroke();
      });

      context.strokeStyle = "rgb(255 255 255 / 0.92)";
      context.lineWidth = roomy ? 1.4 : 1;
      links.forEach(([from, to], index) => {
        const reach = at(index + 1);
        if (reach <= 0) return;
        const [x0, y0] = points[from];
        const [x1, y1] = points[to];
        context.beginPath();
        context.moveTo(x0, y0);
        context.lineTo(x0 + (x1 - x0) * reach, y0 + (y1 - y0) * reach);
        context.stroke();
      });
      context.fillStyle = "#ffffff";
      points.forEach(([x, y], index) => {
        context.beginPath();
        context.arc(x, y, Math.max(2.4, unit * 0.034) * at(index), 0, Math.PI * 2);
        context.fill();
      });
      if (!roomy || !showText) return;

      // Data labels give each node's true place on the tree.
      nodes.forEach(({ label, name, at: spot }, index) => {
        const shown = at(index + 1.5);
        if (!label || shown <= 0) return;
        const x = points[index][0] + label[0] * size;
        const y = points[index][1] + label[1] * size;
        const w = small * 20;
        const h = small * 2.9;
        context.fillStyle = `rgb(0 0 0 / ${0.72 * shown})`;
        context.fillRect(x, y, w, h);
        box(x, y, w * shown, h, 0.85 * shown);
        text(`NODE ${String(index + 1).padStart(2, "0")}  ${name.toUpperCase()}`, x + small * 0.6, y + small * 1.15, small, 0.95 * shown);
        text(`X ${spot[0].toFixed(2)}  Y ${spot[1].toFixed(2)}  Z ${spot[2].toFixed(2)}`, x + small * 0.6, y + small * 2.35, small, 0.7 * shown);
      });

      // The title block and its hairlines, above and beside the crown.
      const shown = at(1);
      const titleX = topX - unit * 1.9;
      const titleY = Math.max(height * 0.13, topY + unit * 0.05);
      const right = Math.min(width * 0.93, topX + unit * 3.1);
      text("VONNUE-02 NODE STRUCTURE", titleX, titleY, Math.max(10, unit * 0.088), 0.92 * shown, 400);
      context.strokeStyle = `rgb(222 232 244 / ${0.6 * shown})`;
      context.lineWidth = 0.75;
      context.beginPath();
      context.moveTo(titleX, titleY + small);
      context.lineTo(titleX + (right - titleX) * shown, titleY + small);
      context.lineTo(titleX + (right - titleX) * shown, titleY + small + unit * 0.75 * shown);
      context.stroke();
      const notes = ["EMBEDDED SPECIALISTS", "DEDICATED TEAM", "ONGOING IMPROVEMENT"];
      notes.forEach((note, index) => {
        context.textAlign = "right";
        text(`${note}  R${index + 1}`, right - small, titleY + small * (3 + index * 1.7), small, 0.7 * shown);
        context.textAlign = "left";
      });
    },
  };
}
