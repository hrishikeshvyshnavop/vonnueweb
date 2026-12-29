# Vonnue website

One long page: a walk through the forest of Wayanad at night, drawn in particles, which tells what Vonnue does.
Built with Next.js, React, three.js and GSAP.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

Before publishing:

```bash
npx eslint app
npx tsc --noEmit
npm run build
```

`npm start` serves what was built.

## Publish it

Set `NEXT_PUBLIC_SITE_URL` to the address of the site, such as `https://vonnue.com`, before building. Shared links, the
sitemap and search results are made from it. Without it the address comes from Vercel, or else is `https://vonnue.com`.

## Where things are

- `app/misty-hill/` the opening on the hill; its words are in `lines.js`.
- `app/glow-forest/` the forest; its words are in `story.ts`, the way of the camera in `journey.js`, and the seven
  places for the services in `stations.js` (where they are) and `works.js` (what is drawn there).
- `app/story-scroll.ts` the scrolling: each turn of the wheel, swipe or key goes on to the next stop.
- `app/site.ts` the title, the description and the address.
- `VONNUE_SITE_COPY.md` every word on the site. `VONNUE_SCRIPT_WAYANAD.md` the script, with sources for its facts.
