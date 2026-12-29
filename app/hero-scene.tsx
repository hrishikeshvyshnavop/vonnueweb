"use client";

import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useState, type ReactNode } from "react";
import ForestIntro from "./forest-intro";
import { approach } from "./misty-hill/state";
import Preloader from "./preloader";
import { restAtStops } from "./story-scroll";
import { showEnterScreen } from "./story-text";

// The scene and the 3D library load apart from the page, so the preloader is up without them.
const loadForest = () => import("./glow-forest/scene");
const GlowForest = dynamic(loadForest, { ssr: false });
const loadHill = () => import("./misty-hill/misty-hill");
const MistyHill = dynamic(loadHill, { ssr: false });

/** If a scene cannot be fetched or drawn, the page goes on without it. */
class Optional extends Component<{ children: ReactNode; without: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.without : this.props.children; }
}

/** Stands in for a scene that never came. */
function Without({ onReady, onArrive }: { onReady: () => void; onArrive?: (there: boolean) => void }) {
  useEffect(() => {
    approach.built = true;
    onReady();
    if (!onArrive) return;
    // There is no hill to cross, so the visitor is among the trees at once.
    approach.go = 1;
    onArrive(true);
    const viewport = document.querySelector(".forest-journey__viewport");
    viewport?.setAttribute("data-following", "");
    return () => viewport?.removeAttribute("data-following");
  }, [onReady, onArrive]);
  return null;
}

/** Calls back once the picture has run smoothly for a while, or after `limit` milliseconds. */
function whenSmooth(done: () => void, limit: number) {
  let frame = 0;
  let last = 0;
  let good = 0;
  const finish = () => {
    cancelAnimationFrame(frame);
    window.clearTimeout(timeout);
    done();
  };
  const timeout = window.setTimeout(finish, limit);
  const check = (now: number) => {
    good = last && now - last < 70 ? good + 1 : 0;
    last = now;
    if (good >= 15) finish();
    else frame = requestAnimationFrame(check);
  };
  frame = requestAnimationFrame(check);
  return () => {
    cancelAnimationFrame(frame);
    window.clearTimeout(timeout);
  };
}

export default function HeroScene({ titleFontClassName }: { titleFontClassName: string }) {
  const [building, setBuilding] = useState(false);
  const [painted, setPainted] = useState(false);
  const [forestReady, setForestReady] = useState(false);
  const built = painted && forestReady;
  const [ready, setReady] = useState(false);
  const [opening, setOpening] = useState(true);
  const [entered, setEntered] = useState(false);
  // Whether the visitor is among the trees, or still on the hill before them.
  const [arrived, setArrived] = useState(false);
  const leaving = ready && entered;

  const build = useCallback(() => setBuilding(true), []);
  const hillPainted = useCallback(() => setPainted(true), []);
  const forestBuilt = useCallback(() => setForestReady(true), []);
  const finishOpening = useCallback(() => setOpening(false), []);
  const enter = useCallback(() => setEntered(true), []);

  useEffect(() => {
    // Fetched at once, but built only when the preloader's words are clear: building holds the page up.
    loadForest().catch(() => {});
    loadHill().catch(() => {});
    const start = window.setTimeout(build, showEnterScreen ? 50 : 4000);
    // Whatever goes wrong, such as a scene that never arrives, the page still opens.
    // With reduced motion the forest is one still picture, which can come in behind the words later.
    const giveUp = window.setTimeout(() => setReady(true), window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 25000);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(giveUp);
    };
  }, [build]);

  // The preloader goes once the picture can run smoothly.
  useEffect(() => (built ? whenSmooth(() => setReady(true), 2500) : undefined), [built]);

  useEffect(() => (leaving ? restAtStops() : undefined), [leaving]);

  useEffect(() => {
    if (!leaving) return;
    // CSS animations can be disabled or interrupted without firing animationend.
    const timeout = window.setTimeout(finishOpening, 2800);
    return () => window.clearTimeout(timeout);
  }, [leaving, finishOpening]);

  useEffect(() => {
    if (opening || !arrived) return;
    // Lets the page chrome (the story progress) show once the hill is behind.
    const viewport = document.querySelector(".forest-journey__viewport");
    viewport?.setAttribute("data-opened", "");
    return () => viewport?.removeAttribute("data-opened");
  }, [opening, arrived]);

  return (
    <>
      <div aria-hidden="true" data-plain="" className="forest-journey__scene pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        {building && <Optional without={<Without onReady={forestBuilt} />}><GlowForest onReady={forestBuilt} /></Optional>}
      </div>

      {building && (
        <Optional without={<Without onReady={hillPainted} onArrive={setArrived} />}>
          <MistyHill open={leaving} onReady={hillPainted} onArrive={setArrived} />
        </Optional>
      )}

      {opening && (showEnterScreen ? (
        <ForestIntro
          fontClassName={titleFontClassName}
          ready={ready}
          leaving={leaving}
          showText
          onEnter={enter}
          onFinish={finishOpening}
        />
      ) : (
        <Preloader ready={ready} leaving={leaving} onTextShown={build} onEnter={enter} onFinish={finishOpening} />
      ))}
    </>
  );
}
