import { Vector3 } from "three";
import { stages } from "./story";

// What is written over the giant tree (giant.js) at the end of the climb: four marks, from the roots up to the
// crown, joined by a line, and from the last a dashed one back to the first. Each has a close view of that part in
// a small window, and the step of the life cycle (see `stages` in story.ts) it stands for. Drawn on a canvas of its own.

/** Where each window lies from its place, in widths of a window. */
const windows = [[-0.75, -0.1], [0.72, 0], [0.72, 0.68], [-0.75, 0.05]];
const white = (light) => `rgb(236 246 250 / ${light})`;
const clamp = (value) => Math.min(1, Math.max(0, value));
const ease = (t) => t * t * (3 - 2 * t);

/** The close views: how large they are kept, and taken, in pixels; and how wide an angle each takes in. */
export const views = { size: 320, taken: 780, wide: [30, 48, 30, 17] };

/** A close view, taken from a square of the picture, and a little lighter, so that it stays clear when small. */
export function develop(source, x, y, size) {
  const print = document.createElement("canvas");
  print.width = print.height = views.size;
  const context = print.getContext("2d");
  context.filter = "brightness(1.7)";
  context.imageSmoothingQuality = "high";
  context.drawImage(source, x, y, size, size, 0, 0, views.size, views.size);
  return print;
}

export function createNodes(canvas, { group, spots }) {
  const context = canvas.getContext("2d");
  const font = getComputedStyle(canvas).fontFamily;
  const place = new Vector3();
  let [prints, blank, ratio, width, height] = [[], true, 1, 0, 0];

  return {
    prints(list) { prints = list; },
    resize(wide, high) {
      [width, height, ratio] = [wide, high, Math.min(2, window.devicePixelRatio || 1)];
      [canvas.width, canvas.height] = [Math.round(width * ratio), Math.round(height * ratio)];
      blank = true;
    },
    /** `shown`, 0 to 1, is how much of it has been drawn. On the climb (see climbAt) only the part that has its turn keeps its mark, without the window. */
    draw(camera, shown, { into, turns }) {
      if (shown <= 0) {
        if (!blank) context.clearRect(0, 0, canvas.width, canvas.height);
        blank = true;
        return;
      }
      blank = false;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      const small = width < 760;
      const size = Math.min(height * 0.145, width * 0.16);
      const print = Math.max(12, Math.min(18, height * 0.0185));
      context.textBaseline = "middle";
      const at = spots.map((spot) => {
        place.copy(spot.at);
        // Down among the roots it is one of them that is marked.
        if (spot.under) place.lerp(spot.under, turns[0]);
        place.add(group.position).project(camera);
        return [(place.x * 0.5 + 0.5) * width, (0.5 - place.y * 0.5) * height];
      });
      /** How far one thing has come, of many that follow one another. */
      const come = (index, all) => ease(clamp((shown * 1.35 - index / all) / 0.35));

      const seenAt = (index) => 1 - into * (1 - turns[index]);

      // The windows first, under the lines.
      windows.forEach((off, index) => {
        const open = come(index, spots.length);
        const picture = prints[index];
        if (!open) return;
        const [x, y] = at[index];
        const own = size * (1 - into);
        const seen = seenAt(index);
        if (seen < 0.01) return;
        const [left, top] = [x + off[0] * own - own / 2, Math.min(height - own - 12, y + off[1] * own - own / 2)];
        if (picture && own > 1) {
          // It opens from the middle, like a shutter.
          const high = own * open;
          context.globalAlpha = open * (1 - into);
          context.drawImage(picture, 0, views.size * (1 - open) / 2, views.size, views.size * open, left, top + (own - high) / 2, own, high);
          context.globalAlpha = 1;
        }
        context.strokeStyle = white(0.55 * open * seen);
        context.lineWidth = 0.75;
        if (own > 1) context.strokeRect(left, top + own * (1 - open) / 2, own, own * open);

        // The part of the tree, and the step it stands for.
        const lines = [`0${index + 1}`, stages[index].stage].map((line) => line.toUpperCase());
        context.font = `600 ${print}px ${font}`;
        const wide = Math.max(...lines.map((line) => context.measureText(line).width)) + print * 1.4;
        const high = print * 3.1;
        const x0 = Math.min(width - wide - 8, Math.max(8, left));
        // Under its window, or over it at the foot of the picture.
        const under = top + own + print * (0.6 + 0.5 * into);
        const y0 = under + high > height - 8 ? top - high - print * 0.6 : under;
        context.globalAlpha = open * seen;
        context.fillStyle = "rgb(0 0 0 / 0.78)";
        context.fillRect(x0, y0, wide, high);
        context.strokeRect(x0, y0, wide, high);
        lines.forEach((line, row) => {
          context.fillStyle = row ? "#fff" : "#6fe4f5";
          context.fillText(line.slice(0, Math.ceil(line.length * open)), x0 + print * 0.7, y0 + print * (0.95 + 1.25 * row));
        });
        context.globalAlpha = 1;
      });

      context.strokeStyle = white(0.92 * (1 - into));
      context.lineWidth = small ? 1 : 1.4;
      at.slice(1).forEach((_, index) => {
        const drawn = come(index + 0.8, at.length - 0.2);
        if (!drawn) return;
        const [[x0, y0], [x1, y1]] = [at[index], at[index + 1]];
        context.beginPath();
        context.moveTo(x0, y0);
        context.lineTo(x0 + (x1 - x0) * drawn, y0 + (y1 - y0) * drawn);
        context.stroke();
      });
      // From the last step it goes round to the first again.
      const again = come(1, 1) * (1 - into);
      if (again) {
        const [[x0, y0], [x1, y1]] = [at.at(-1), at[0]];
        const out = Math.min(x0, x1) - height * 0.42;
        const steps = 60;
        context.beginPath();
        context.moveTo(x0, y0);
        for (let step = 1; step <= steps * again; step++) {
          const t = step / steps;
          const [a, b, c, d] = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
          context.lineTo((a * x0 + (b + c) * out + d * x1), a * y0 + b * y0 + c * y1 + d * y1);
        }
        context.setLineDash([3, 7]);
        context.strokeStyle = "rgb(111 228 245 / 0.8)";
        context.stroke();
        context.setLineDash([]);
      }
      at.forEach(([x, y], index) => {
        context.fillStyle = white(seenAt(index));
        context.beginPath();
        context.arc(x, y, (small ? 3.5 : 5) * come(index, spots.length), 0, Math.PI * 2);
        context.fill();
      });
    },
  };
}
