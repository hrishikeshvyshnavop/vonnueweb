// How many pixels the scenes draw. On a large screen a full-size picture costs far more than it
// shows, as everything here is grain and bark, so it is drawn smaller and stretched to fit. On a
// computer that still cannot keep up it shrinks a little further, until scrolling is smooth.

const budget = 1.7e6;
const smallest = 0.7;

export function createPictureSize(cap) {
  let share = 1;
  let frames = 0;
  let time = 0;
  return {
    ratio: (width, height) => Math.min(window.devicePixelRatio || 1, cap, Math.sqrt(budget / Math.max(1, width * height))) * share,
    /** Takes each frame's length in milliseconds; true when the picture should be made smaller. */
    tooSlow(duration) {
      // A long gap is the page waiting, not drawing.
      if (duration > 250) return false;
      time += duration;
      if (++frames < 45) return false;
      const slow = time / frames > 21 && share > smallest;
      if (slow) share = Math.max(smallest, share - 0.1);
      frames = 0;
      time = 0;
      return slow;
    },
  };
}
