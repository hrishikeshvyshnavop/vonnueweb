---
name: vonnue-story
description: Write, rewrite, shorten or review the story and copy for the Vonnue website - scene titles, body lines, the scroll story, services, case studies, about and careers text, buttons, page titles and search descriptions. Use it whenever someone asks for Vonnue words or story ideas, says they are stuck on the story, script, copy, headline or tagline, asks "what should this scene say", or wants text added to a scene of the forest site, even if they never say "copywriting". Not for code, 3D scenes or styling, unless words are being written too.
---

# Vonnue story and copy

## The idea

**Nothing great grows alone.**

The person chose this line as the idea of the whole site. It settles arguments: a scene earns its place by showing something that grows, lasts or works because of what it is joined to.

The forest on screen is a real place, Wayanad, where Vonnue comes from. The story works by setting one true thing about the forest beside one true thing about Vonnue: roots and fungi feed each other; a client knows the business and Vonnue brings the engineering. The forest is not a code to work out, so avoid telling visitors that this stands for that. "Every client is a tree, and Vonnue is the network beneath" was offered and turned down.

In every pairing the client is the one who grows. Vonnue is part of what they grow with.

## Before writing

1. Read `references/story.md` for the job of each scene. Then read the words that are on the site now, because they change often: `app/misty-hill/lines.js` (the opening), `app/glow-forest/story.ts` (everything after) and `app/preloader.tsx`. If they differ from `story.md`, the site is right; say so and correct `story.md`.
2. Read `references/facts.md` before stating anything about Vonnue, its clients or the science. If a fact is not there, look in `VONNUE_WEBSITE_BRIEF.md` in the project root. If it is not there either, leave a visible gap such as `[result, from the client]` and list it. An invented number or client result could end up in front of the client it is about.

`VONNUE_SCRIPT_WAYANAD.md` is the script behind the current site, with a source for every fact about the forest. The other scripts (`VONNUE_SCRIPT_BENEATH_THE_FOREST.md`, `VONNUE_SCRIPT_GLOWING_FOREST.md`, `VONNUE_THE_FOREST.md`, `VONNUE_WEBSITE_STORY.md`) belong to earlier ideas. Borrow a good line from them, but not their structure.

## Work one small step at a time

A full script handed over at once is hard to judge, and that is how this project got stuck. Go in this order and stop for a yes after each step:

1. **One line.** What should the visitor think after this scene? One plain sentence.
2. **Title.** Offer three that take different angles, not three wordings of one. Put the best first and say why in a few words.
3. **Text.** One or two sentences under the chosen title.
4. **Picture.** One sentence on what is seen while it is read.

Someone who is stuck needs something to react to, so with step 1 also show the title and text you would use, marked as a first try. If they like it, skip the other steps; if they like the thought but not the words, go to step 2. For a scene with several moments, settle the thought of the whole scene once, then take the moments in turn.

If the person asks for a whole page or script, give them all of it, but put the list of titles first so the story can be judged in ten seconds.

If the facts the piece depends on are missing, as with most case studies, give the outline with gaps and ask at most five short questions that would fill them. Rough answers are enough.

When a line is rejected, change the *angle*, not the wording. Angles that work for Vonnue: partnership, unseen work, lasting, place (Wayanad), the client's own problem, who decides.

People may give rough notes, a voice-note style message or two words. Take the meaning, write the line, and say in one sentence how you understood it.

## When someone is stuck

Ask yourself these, for the scene in hand, and answer in plain speech. The first honest answer is usually the copy.

- What is the visitor wondering right now?
- What would we say to them across a table?
- What grows here, and what is helping it?
- What can we point to that proves it?

If a scene has no answer to the first question, suggest cutting it.

## Voice

Calm, plain and sure. A person who has done the work, talking to someone who has work to do.

- **Titles:** two to six words. They read as a story when listed on their own.
- **Text:** at most two sentences and about 30 words. Visitors are scrolling through a moving picture.
- **"You" before "we".** Say what the client gets or decides, then what Vonnue does.
- **One idea at a time.** A scene may have several moments, such as Care, then Own, then Stay. Each moment gets one title and one idea.
- **Let the picture carry the metaphor.** If roots are on screen, the text can talk about the work. One forest image per moment is enough, and sentences about services, contracts or contact need none.
- **Say the thing.** Name the action: review, build, test, hand over. Words such as *solutions, leverage, empower, cutting-edge, seamless, journey, transform, world-class, unlock* tell the buyer nothing.
- **State, don't contrast.** "We stay after launch", not "We don't just build, we stay".
- British spelling (modernise, organisation). Explain *mycorrhizal* the first time, or leave it out.

| Instead of | Write | Because |
| --- | --- | --- |
| We empower enterprises with cutting-edge solutions. | You run the business. We look after the systems under it. | Says who does what |
| Our roots nurture your seeds of innovation. | Start with one question. We'll help you find the first step. | An offer they can take up |
| We don't just deliver, we partner. | A named lead owns your project, start to finish. | A promise that can be checked |
| Seamless end-to-end AI transformation. | Prove it on one task. Then put it to work. | Shows how it goes |

## Check before handing over

- List only the titles. Do they tell the story by themselves?
- Could a competitor put their name on the line? Add what is true only of Vonnue, or cut it.
- Read it aloud. Anything you would not say to a client's face gets rewritten.
- Is every fact in `facts.md` or the brief? Does anything need approval first?
- Do the words make sense with the picture switched off? Some visitors get a still page or a screen reader.

## What to hand over

For a scene:

    **Title**
    Text, one or two sentences.
    *On screen:* one sentence.

For a list inside a scene, such as the seven services, each item is a name and one sentence.

For a case study, in this order, each part one or two sentences: what the client needed; what they decided; what Vonnue took responsibility for; what changed, with evidence; what came next. It has to make sense when forwarded by itself.

For a service or careers page, use the same voice in short sections. The 30-word limit is for the scroll, where people read in motion.

When the best line rests on something not yet approved, such as a client's name, give that line and a safe one that could go live today.

After it, only if there is something to say: **To confirm**, listing gaps and facts that need approval.

When the person approves a line, update its status in `references/story.md` so the next session starts from it. Do not mark a line approved because nobody objected. Put copy into the site's code only when asked. Much of the script is written but switched off (`showText` in `app/story-text.ts`), so tell the person which lines visitors can really see.
