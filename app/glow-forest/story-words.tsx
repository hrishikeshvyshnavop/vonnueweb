"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { glideTo, journeyFraction } from "../story-scroll";
import Clients from "./clients";
import Stages from "./stages";
import { flightAt } from "./flight";
import { screens } from "./journey";
import { showText } from "../story-text";
import { contactEmail, momentAt, spoken, stageAt, turnAt } from "./story";
import "./story-words.css";

const enquiry = `mailto:${contactEmail}?subject=${encodeURIComponent("A challenge to discuss")}`;

// Where the roots are in sight, so a signal can be seen.
const [firstRoots, lastRoots] = ["together", "yours"].map((id) => spoken.findIndex((moment) => moment.id === id));

/** The opening title: large and thin, each letter clearing out of a blur in turn. */
function OpeningTitle({ title, lines }: { title: string; lines: string[] }) {
  let at = 0;
  return (
    <h2 className="hero__title">
      <span className="sr-only">{title}</span>
      {lines.map((line) => (
        <span key={line} className="hero__line" aria-hidden="true">
          {[...line].map((letter, index) => (
            <span key={index} style={{ "--letter": at++ } as CSSProperties}>{letter === " " ? "\u00a0" : letter}</span>
          ))}
        </span>
      ))}
    </h2>
  );
}

/**
 * The words over the forest. Each moment flies up out of the distance as the walk reaches it, and
 * past the visitor as the walk goes on (see flight.ts). All of them are always in the page, in
 * reading order, so screen readers and search engines find them; without the scroll story they
 * simply stand one below the other.
 */
export default function StoryWords({ place }: {
  /** Where this is, and its weather: a small note at the top of the first screen. */
  place: ReactNode;
}) {
  const flights = useRef<(HTMLDivElement | null)[]>([]);
  const [current, setCurrent] = useState(0);
  const [turn, setTurn] = useState(0);
  const [stage, setStage] = useState(-1);
  const [signalled, setSignalled] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  // The hint has done its work once a signal has been sent among the roots.
  useEffect(() => {
    const viewport = root.current?.closest(".forest-journey__viewport");
    const onSignal = (event: Event) => { if ((event as CustomEvent<{ under: boolean }>).detail.under) setSignalled(true); };
    viewport?.addEventListener("forest-signal", onSignal);
    return () => viewport?.removeEventListener("forest-signal", onSignal);
  }, []);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let last = 0;
    let screen = journeyFraction() * screens;

    const setAll = () => {
      spoken.forEach((moment, index) => {
        const element = flights.current[index];
        if (!element) return;
        const flight = reduced.matches || moment.soft ? null : flightAt(moment, screen);
        if (!flight) {
          element.removeAttribute("style");
          return;
        }
        // Set by turns above and below the vanishing point, so that they part as they come closer.
        const aside = moment.items || moment.centred || moment.lines ? 0 : index % 2 ? 1 : -1;
        const { opacity, blur } = flight;
        // The opening title starts at its full size, and has less room to grow.
        const scale = moment.lines ? 1 + (flight.scale - 0.84) * 0.5 : flight.scale;
        element.style.transform = `translate(${(aside * 2 * scale).toFixed(3)}vw, calc(${(aside * scale).toFixed(4)} * var(--part))) scale(${scale.toFixed(4)})`;
        element.style.opacity = opacity.toFixed(3);
        element.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "";
      });
      const index = momentAt(screen);
      setCurrent(index);
      setStage(stageAt(screen));
      if (index >= 0 && spoken[index].inTurn) setTurn(turnAt(spoken[index], screen));
    };
    // The words trail softly behind the scroll, as the walk does.
    const step = (now: number) => {
      const goal = journeyFraction() * screens;
      const passed = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      screen += (goal - screen) * (1 - Math.exp(-passed * 9));
      if (Math.abs(goal - screen) < 0.0005) screen = goal;
      setAll();
      frame = screen === goal ? 0 : requestAnimationFrame(step);
    };
    const wake = () => {
      if (frame) return;
      last = 0;
      frame = requestAnimationFrame(step);
    };
    setAll();
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake);
    reduced.addEventListener("change", setAll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
      reduced.removeEventListener("change", setAll);
    };
  }, []);

  return (
    <div ref={root} className="story-words">
      {spoken.map(({ id, title, lines, nature, body, items, inTurn, contact, clients, ask, long, soft, over, aside: beside }, index) => title && (
        <section key={id} id={id} className={lines ? "moment hero" : "moment"} data-soft={soft} data-aside={beside} data-over={over} data-clients={clients} data-long={long} data-shown={index === current || undefined}>
          <div ref={(element) => { flights.current[index] = element; }} className="moment__flight">
            {nature && <p className="moment__nature">{nature}</p>}
            {lines
              ? <OpeningTitle title={title} lines={lines} />
              : <h2 className="moment__title">{title}</h2>}
            {body && !lines && <p className="moment__body">{body}</p>}
            {items && (
              <ul className="moment__items" data-in-turn={inTurn || undefined}>
                {items.map((item, at) => (
                  <li key={item.title} data-turn={(inTurn && at === turn) || undefined}>
                    <h3>{item.title}</h3>
                    <div><p>{item.body}</p></div>
                  </li>
                ))}
              </ul>
            )}
            {ask && <button type="button" className="moment__button moment__ask" onClick={() => glideTo(1)}>Start a conversation</button>}
            {contact && (
              // Reaching these with the keyboard brings the closing view along.
              <div className="moment__contact" onFocus={() => { if (index !== current) glideTo(1); }}>
                <a className="moment__button" href={enquiry}>Discuss your challenge</a>
              </div>
            )}
          </div>
          {clients && <Clients />}
          {lines && (
            <>
              <div className="hero__place">{place}</div>
              <div className="hero__foot">
                <svg className="hero__arc" viewBox="0 0 200 100" aria-hidden="true"><path pathLength="1" d="M0.5 100 A99.5 99.5 0 0 1 199.5 100" /></svg>
                <p className="hero__body">{body}</p>
                <button type="button" className="hero__down" onClick={() => glideTo(2.9 / screens)}>
                  Scroll down
                  <svg viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" /></svg>
                </button>
              </div>
            </>
          )}
        </section>
      ))}
      <Stages at={stage} />
      <p className="signal-hint" aria-hidden="true" data-shown={(showText && !signalled && current >= firstRoots && current <= lastRoots) || undefined}>
        <span>Click</span> the roots to send a signal
      </p>
    </div>
  );
}
