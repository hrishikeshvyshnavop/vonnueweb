// The master switch for the words over the scenes: the story in glow-forest/story.ts, and the scroll
// and weather notes at its start. Set to false, only the newer words show (`spoken` in glow-forest/story.ts).
export const showText: boolean = false;

// The opening screen with the wordmark and the two Enter buttons, with and without audio. Off for
// now: the preloader's single line stands in for it, and any key, click or tap goes in, silent
// until the visitor turns the sound on in the header.
export const showEnterScreen: boolean = false;

// The diagram over the glowing tree: white nodes joined by lines, with small pictures of its wood.
// Off for now.
export const showDiagram: boolean = false;
