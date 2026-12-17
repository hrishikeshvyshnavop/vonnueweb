"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import FadeContent from "./FadeContent";
import ForestIntro from "./forest-intro";
import ForestScene from "./forest-scene";

export default function HeroScene({
  titleFontClassName,
  showIntroText = true,
}: {
  titleFontClassName: string;
  showIntroText?: boolean;
}) {
  const introComplete = useRef(false);
  const [heroReady, setHeroReady] = useState(false);
  const [opening, setOpening] = useState(true);
  const [entered, setEntered] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const ready = heroReady || timedOut;
  // With the intro text, the site opens when the visitor presses Enter; without it, as soon as
  // the scene has loaded.
  const leaving = showIntroText ? entered && ready : ready;
  const finishOpening = useCallback(() => {
    introComplete.current = true;
    setOpening(false);
  }, []);
  const enter = useCallback(() => {
    // Start the scene's clock now, so the camera is already moving as the dark opens.
    introComplete.current = true;
    setEntered(true);
  }, []);

  useEffect(() => {
    if (opening) return;
    // Lets the page chrome (the story progress) show once the intro is gone.
    const viewport = document.querySelector(".forest-journey__viewport");
    viewport?.setAttribute("data-opened", "");
    return () => viewport?.removeAttribute("data-opened");
  }, [opening]);

  useEffect(() => {
    const timeout = window.setTimeout(() => setTimedOut(true), 8000);
    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (!leaving || !opening) return;
    // CSS animations can be disabled or interrupted without firing animationend.
    const timeout = window.setTimeout(finishOpening, 2600);
    return () => window.clearTimeout(timeout);
  }, [leaving, opening, finishOpening]);

  return (
    <>
      <div aria-hidden="true" className="forest-journey__scene pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <FadeContent
          effect="mist"
          trigger="mount"
          duration={1.6}
          ready={leaving}
          onComplete={() => { introComplete.current = true; }}
          className="absolute inset-0"
        >
          <ForestScene onReady={setHeroReady} introComplete={introComplete} />
        </FadeContent>
      </div>

      {opening && (
        <ForestIntro
          fontClassName={titleFontClassName}
          ready={ready}
          leaving={leaving}
          showText={showIntroText}
          onEnter={enter}
          onFinish={finishOpening}
        />
      )}
    </>
  );
}
