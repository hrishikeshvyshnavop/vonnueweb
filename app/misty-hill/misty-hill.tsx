"use client";

import { useEffect, useRef, useState } from "react";
import { inSteps } from "../in-steps";
import { afterMount } from "../after-mount";
import { glideThroughLead, glideTo, goOn, leadFraction } from "../story-scroll";
import { approach } from "./approach";
import { arrival, following, lines, parting } from "./lines";
import { createHillView } from "./view";
import "./misty-hill.css";

/** Seconds the camera takes to settle as the preloader clears. */
const settling = 3.6;

/** Which line shows at a place on the way through, or -1 past the last. Between two of them, while there are no words, it is a half more than the first. */
const lineAt = (go: number) => {
  if (go >= parting) return -1;
  const index = lines.findLastIndex(({ from }) => go >= from);
  return go >= (lines[index].to ?? 1) ? index + 0.5 : index;
};

/**
 * The opening, told as on persepolis.getty.edu: a hill before sunrise, first the title, then one
 * sentence at a time, and a walk down into the forest that moves only as the page scrolls, and back
 * again. All of it is in the forest's own dots and type.
 */
type HillView = ReturnType<typeof createHillView> extends Generator<unknown, infer View> ? View : never;

export default function MistyHill({ open, onReady, onArrive }: {
  /** The preloader is going, so the picture can come in. */
  open: boolean;
  /** The hill is painted. */
  onReady: () => void;
  /** The visitor comes among the trees, or goes back out to the hill. */
  onArrive: (there: boolean) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);
  const openRef = useRef(open);
  const [line, setLine] = useState(() => lineAt(leadFraction()));

  useEffect(() => { openRef.current = open; }, [open]);

  useEffect(() => afterMount(() => inSteps(function* () {
    const [element, canvas, front] = [root.current, canvasRef.current, frontRef.current];
    const viewport = element?.closest(".forest-journey__viewport");
    if (!element || !canvas || !front || !viewport) return;
    let view: HillView | undefined;
    // Without WebGL a plain mist stands in for the picture (see the stylesheet).
    try { view = yield* createHillView(canvas, front); } catch { canvas.remove(); front.remove(); }
    let [frame, last, time, go, opened] = [0, 0, 0, leadFraction(), 0];

    const show = () => {
      setLine(lineAt(leadFraction()));
      viewport.toggleAttribute("data-following", leadFraction() > following);
      const gone = go > 0.998;
      element.toggleAttribute("data-gone", gone);
      element.toggleAttribute("data-arrived", go > arrival);
      if (!view) element.style.opacity = String(1 - go);
      approach.go = go;
      // Nothing under it can be seen yet, so the forest need not be drawn.
      viewport.toggleAttribute("data-covered", go < 0.03);
      onArrive(go > arrival);
      return gone;
    };
    const step = (now: number) => {
      const duration = last ? now - last : 16.7;
      last = now;
      const passed = Math.min(duration, 50) / 1000;
      time += passed;
      if (openRef.current) opened = Math.min(1, opened + passed / settling);
      const goal = leadFraction();
      go += (goal - go) * (1 - Math.exp(-passed * 5));
      if (Math.abs(goal - go) < 0.0004) go = goal;
      const gone = show();
      // Behind the preloader nobody sees it, and the forest is built the sooner without it.
      if (!gone && (approach.built || openRef.current)) {
        view?.pace(duration);
        view?.draw(time, go, opened);
      }
      frame = (gone && goal === go) || document.hidden ? 0 : requestAnimationFrame(step);
    };
    const wake = () => {
      if (frame || document.hidden) return;
      last = 0;
      frame = requestAnimationFrame(step);
    };
    const resize = () => {
      view?.resize();
      view?.draw(time, go, opened);
    };
    resize();
    show();
    wake();
    onReady();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    window.addEventListener("scroll", wake, { passive: true });
    document.addEventListener("visibilitychange", wake);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", wake);
      document.removeEventListener("visibilitychange", wake);
      viewport.removeAttribute("data-covered");
      viewport.removeAttribute("data-following");
      view?.dispose();
    };
  }, onReady)), [onReady, onArrive]);

  const ask = lines[line]?.ask;

  return (
    <div ref={root} className="misty-hill">
      <canvas ref={canvasRef} className="misty-hill__view" aria-hidden="true" />
      <div className="misty-hill__shade" />
      <div className="misty-hill__lines">
        {lines.map(({ from, eyebrow, title, say, text, leaves }, index) => (
          <div key={from} className={title ? "misty-hill__opening" : undefined} data-leaves={leaves} data-shown={index === line || undefined}>
            {eyebrow && <p className="misty-hill__eyebrow">{eyebrow}</p>}
            {title && <p className="misty-hill__title">{title.map((part) => <span key={part}>{part} </span>)}</p>}
            {say && <p className="misty-hill__line">{say.map((sentence) => <span key={sentence}>{sentence} </span>)}</p>}
            {text && <p className="misty-hill__text">{text}</p>}
          </div>
        ))}
      </div>
      {/* The tree, in front of the words. */}
      <canvas ref={frontRef} className="misty-hill__view misty-hill__front" aria-hidden="true" />
      <button type="button" className="misty-hill__logo" aria-label="Vonnue, back to the start" onClick={() => glideThroughLead(0)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a small inline SVG logo */}
        <img src="/vonnue-logo.svg" alt="" width={418} height={68} />
      </button>
      <button type="button" className="misty-hill__onward" data-shown={line === 0 || undefined} onClick={() => goOn(1)}>
        <span><svg viewBox="0 0 12 18" aria-hidden="true"><path d="M6 1v16M1 12l5 5 5-5" /></svg></span>
        Scroll to continue
      </button>
      {lines.map((each) => each.ask && (
        <button key={each.from} type="button" className="misty-hill__ask" data-shown={each.ask === ask || undefined} onClick={() => glideTo(1)}>
          {each.ask}
        </button>
      ))}
    </div>
  );
}
