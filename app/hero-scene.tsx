"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import ForestIntro from "./forest-intro";
import Preloader from "./preloader";
import { showEnterScreen, showText } from "./story-text";

// The scene and the 3D library load apart from the page, so the preloader is up without them.
const GlowForest = dynamic(() => import("./glow-forest/scene"), { ssr: false });

// Loading, step by step. Building the scene holds the page up, so it starts only once the
// preloader has had a moment to draw the step before.
const steps = ["start", "forest", "settle", "ready"] as const;
type Step = (typeof steps)[number];
// Where the preloader's light heads for during each step, and how many seconds it takes.
const line: Record<Step, [number, number]> = {
  start: [0.08, 0.6], forest: [0.88, 4], settle: [0.96, 1.2], ready: [1, 0.35],
};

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
  const [step, setStep] = useState<Step>("start");
  const [drawn, setDrawn] = useState<Step>("start");
  const [opening, setOpening] = useState(true);
  const [entered, setEntered] = useState(false);
  const ready = step === "ready";
  // With the Enter screen the site opens when the visitor chooses to; otherwise by itself.
  const leaving = ready && (entered || !showEnterScreen);
  const reached = steps.indexOf(drawn);

  const forestReady = useCallback(() => setStep((now) => (now === "forest" ? "settle" : now)), []);
  const finishOpening = useCallback(() => setOpening(false), []);
  const enter = useCallback(() => setEntered(true), []);

  useEffect(() => {
    if (step === "start") {
      const timeout = window.setTimeout(() => setStep("forest"), 50);
      return () => window.clearTimeout(timeout);
    }
    if (step === "settle") return whenSmooth(() => setStep("ready"), 5000);
    // Let the preloader show this step before the scene that belongs to it is built.
    const timeout = window.setTimeout(() => setDrawn(step), 120);
    return () => window.clearTimeout(timeout);
  }, [step]);

  useEffect(() => {
    // Whatever goes wrong, such as a scene that never arrives, the page still opens.
    const timeout = window.setTimeout(() => setStep("ready"), 45000);
    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (!leaving) return;
    // CSS animations can be disabled or interrupted without firing animationend.
    const timeout = window.setTimeout(finishOpening, 2600);
    return () => window.clearTimeout(timeout);
  }, [leaving, finishOpening]);

  useEffect(() => {
    if (opening) return;
    // Lets the page chrome (the story progress) show once the intro is gone.
    const viewport = document.querySelector(".forest-journey__viewport");
    viewport?.setAttribute("data-opened", "");
    return () => viewport?.removeAttribute("data-opened");
  }, [opening]);

  const [progress, seconds] = line[step];
  return (
    <>
      <div aria-hidden="true" data-plain={!showText || undefined} className="forest-journey__scene pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        {reached >= 1 && <GlowForest open={leaving} onReady={forestReady} />}
      </div>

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
        <Preloader fontClassName={titleFontClassName} progress={progress} seconds={seconds} leaving={leaving} onFinish={finishOpening} />
      ))}
    </>
  );
}
