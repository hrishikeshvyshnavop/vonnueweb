// The master switch for the words over the scenes: the story in glow-forest/story.ts, and the scroll
// and weather notes at its start. Set to false, only the newer words show (`spoken` in glow-forest/story.ts).
export const showText: boolean = false;

// The words of the walk, from "And here we stayed." on. Off for now: after the misty hill there is only the forest, and the
// scrolling passes the places without words. What is marked `kept` in glow-forest/story.ts shows all the same, and so do the clients and the contact screen.
export const showWalkText: boolean = false;

// What is written over the giant tree at the end of the climb: its four parts marked, joined by a line, with small windows
// (glow-forest/nodes.js): the four steps of the life cycle, once each has been seen.
export const showMarks: boolean = true;

// The opening screen with the wordmark and the two Enter buttons, with and without audio. Off for
// now: the preloader's single line stands in for it, and any key, click or tap goes in, silent
// until the visitor turns the sound on in the header.
export const showEnterScreen: boolean = false;

// The diagram over the glowing tree: white nodes joined by lines, with small pictures of its wood.
// Off for now.
export const showDiagram: boolean = false;
