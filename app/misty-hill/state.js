/**
 * How far the hill has been passed, 0 to 1, set by misty-hill.tsx, and how far the walk after it has
 * come, set by the forest's scene.jsx. Both trail a little behind the scroll, so the walk starts
 * before the hill is quite done: the view takes both together, and never has to leap from one to the other.
 */
export const approach = { go: 0, walked: 0, built: false }; // `built`: the forest is there, or never will be
