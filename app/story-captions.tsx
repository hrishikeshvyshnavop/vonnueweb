"use client";

import { useEffect, useRef } from "react";
import { beats, contactEmail, type Beat, type Measure } from "./story-content";
import { storyTime } from "./story-timeline";

function smoothstep(edge0: number, edge1: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** A title on two staggered lines, Hashgraph style: the break falls where the halves balance. */
export function splitTitle(title: string): [string, string] {
  const words = title.replace(/[.]$/, "").split(" ");
  let best = 1;
  let gap = Infinity;
  for (let index = 1; index < words.length; index++) {
    const difference = Math.abs(words.slice(0, index).join(" ").length - words.slice(index).join(" ").length);
    if (difference < gap) { gap = difference; best = index; }
  }
  return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
}

const glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#+";

/** Decodes a title's lines out of random letters, left to right. */
function scramble(element: HTMLElement) {
  const lines = [...element.querySelectorAll<HTMLElement>("[data-text]")];
  const started = performance.now();
  const duration = 750;
  const tick = (now: number) => {
    const progress = Math.min(1, (now - started) / duration);
    lines.forEach((line) => {
      const text = line.dataset.text ?? "";
      line.textContent = [...text].map((character, index) => {
        if (character === " " || progress >= 1) return character;
        const settle = (index / text.length) * 0.75 + 0.2;
        return progress >= settle ? character : glyphs[Math.floor(Math.random() * glyphs.length)];
      }).join("");
    });
    if (progress < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/** A giant's growth rings: one ring per engagement, the first at the centre. */
function Rings({ rings }: { rings: string[] }) {
  const size = 92;
  const step = 34 / rings.length;
  return (
    <div className="story-rings">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="shrink-0">
        {rings.map((_, index) => (
          <circle
            key={index}
            cx={size / 2}
            cy={size / 2}
            r={9 + step * (index + 1)}
            fill="none"
            stroke="#cfe0f5"
            strokeOpacity={0.25 + 0.75 * ((index + 1) / rings.length)}
            strokeWidth={index === rings.length - 1 ? 1.5 : 1}
          />
        ))}
        <circle cx={size / 2} cy={size / 2} r={3} fill="#eef5ff" />
      </svg>
      <ol>
        {rings.map((ring, index) => (
          <li key={ring}>
            <span>/{String(index + 1).padStart(2, "0")}</span>
            {ring}
          </li>
        ))}
      </ol>
    </div>
  );
}

function BeatContent({ beat }: { beat: Beat }) {
  const { kind = "caption", eyebrow, title, body, items, rings } = beat;
  const [first, second] = splitTitle(title);
  return (
    <>
      {eyebrow && <p className="story-eyebrow">{eyebrow}</p>}
      <h2 className="story-title text-title" aria-label={title}>
        <span aria-hidden="true" className="story-title__line" data-text={first}>{first}</span>
        <span aria-hidden="true" className="story-title__line story-title__line--in" data-text={second}>{second}</span>
      </h2>
      <div className="story-copy">
        {body && <p className="story-body">{body}</p>}
        {rings && <Rings rings={rings} />}
        {items && (
          <ul className="story-items">
            {items.map((item) => (
              <li key={item.title}>
                <details name={title}>
                  <summary>{item.title}</summary>
                  <p>{item.body}</p>
                </details>
              </li>
            ))}
          </ul>
        )}
        {kind === "contact" && (
          <a className="story-contact__button" href={`mailto:${contactEmail}`}>
            {contactEmail}
          </a>
        )}
      </div>
      {kind === "contact" && (
        <footer className="story-footer">
          <p>© Vonnue</p>
          <p className="story-footer__links">
            <a href={`mailto:${contactEmail}`}>Email</a>
            <a href={`mailto:${contactEmail}?subject=Careers`}>Careers</a>
          </p>
          <p>Wayanad · Singapore · Luxembourg · United States</p>
        </footer>
      )}
    </>
  );
}

export default function StoryCaptions({ fontClassName }: { fontClassName: string }) {
  const container = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const viewport = container.current?.closest(".forest-journey__viewport");
    const journey = viewport?.closest(".forest-journey");
    if (!viewport || !journey) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const was: number[] = [];
    const show = (detail: Record<Measure, number>) => {
      beats.forEach(({ measure, range: [start, end], kind = "caption" }, index) => {
        const element = items.current[index];
        if (!element) return;
        const value = detail[measure];
        const fade = Math.min(0.03, (end - start) * 0.22);
        // A beat eases in as its stretch begins and out as it ends, so only one shows at a time.
        const shown = smoothstep(start, start + fade, value) * (1 - smoothstep(end - fade, end, value));
        const still = reduced.matches;
        element.style.opacity = String(shown);
        element.style.transform = still ? "" : `translate3d(0, ${(1 - shown) * 14}px, 0)`;
        element.style.filter = still || shown > 0.99 ? "" : `blur(${(1 - shown) * 6}px)`;
        element.style.visibility = shown > 0.001 ? "visible" : "hidden";
        // Each title decodes in as its beat arrives.
        if (!still && shown >= 0.5 && (was[index] ?? 0) < 0.5) scramble(element);
        was[index] = shown;
        // Cards and the contact block can be used while they show, and never while hidden.
        if (kind !== "caption") {
          const usable = shown > 0.6;
          element.style.pointerEvents = usable ? "auto" : "none";
          element.inert = !usable;
        }
      });
    };
    // Read the story position straight from the scroll: used on load, before the scene's first
    // update, and with reduced motion, where the scene holds still and sends no updates.
    const fromScroll = () => {
      const box = journey.getBoundingClientRect();
      show(storyTime(-box.top / Math.max(1, box.height - window.innerHeight)));
    };
    const onScroll = () => { if (reduced.matches) fromScroll(); };
    const onStory = (event: Event) => {
      if (!reduced.matches) show((event as CustomEvent<Record<Measure, number>>).detail);
    };
    fromScroll();
    viewport.addEventListener("forest-story", onStory);
    window.addEventListener("scroll", onScroll, { passive: true });
    reduced.addEventListener("change", fromScroll);
    return () => {
      viewport.removeEventListener("forest-story", onStory);
      window.removeEventListener("scroll", onScroll);
      reduced.removeEventListener("change", fromScroll);
    };
  }, []);

  return (
    <div ref={container} className={`${fontClassName} story-captions pointer-events-none absolute inset-0 z-10`}>
      {beats.map((beat, index) => (
        <section
          key={beat.title}
          ref={(element) => { items.current[index] = element; }}
          data-kind={beat.kind ?? "caption"}
          className="story-caption invisible absolute opacity-0"
        >
          <BeatContent beat={beat} />
        </section>
      ))}
    </div>
  );
}
