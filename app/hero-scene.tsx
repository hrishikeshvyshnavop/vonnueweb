"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const showLoader = false;

export default function HeroScene() {
  const [heroReady, setHeroReady] = useState(false);
  const [minimumElapsed, setMinimumElapsed] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const loading = showLoader && !timedOut && !(heroReady && minimumElapsed);

  useEffect(() => {
    if (!showLoader) return;

    const minimum = window.setTimeout(() => setMinimumElapsed(true), 1000);
    const timeout = window.setTimeout(() => setTimedOut(true), 5000);

    return () => {
      window.clearTimeout(minimum);
      window.clearTimeout(timeout);
    };
  }, []);

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <Image
          src="/vonnue-misty-forest-hero.png"
          alt=""
          fill
          preload
          sizes="100vw"
          className="object-cover object-[51%_center]"
          onLoad={showLoader ? () => setHeroReady(true) : undefined}
          onError={showLoader ? () => setHeroReady(true) : undefined}
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#0b130b70,transparent_28%,#0b130b80_50%,transparent_78%,#0b130ba6)]" />
      </div>

      {loading && (
        <div className="fixed inset-0 z-50 isolate grid place-items-center overflow-hidden bg-[#10190f] p-6 [@media(scripting:none)]:hidden">
          <div aria-hidden="true" className="absolute inset-0 -z-10">
            <Image
              src="/vonnue-loader-poster.jpg"
              alt=""
              fill
              unoptimized
              loading="eager"
              className="object-cover"
            />
            <video
              autoPlay
              muted
              playsInline
              loop
              poster="/vonnue-loader-poster.jpg"
              src="/vonnue-loader.mp4"
              className="absolute inset-0 size-full object-cover motion-reduce:hidden"
            />
            <div className="absolute inset-0 bg-[#0b130b]/60" />
          </div>
          <div role="status" className="w-full max-w-xs text-center text-white">
            <p className="text-sm font-medium text-[#d9e6ae]">Wayanad, Kerala</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight">Air Quality Index</p>
            <div aria-hidden="true" className="mx-auto my-5 h-1.5 w-44 rounded-full bg-linear-to-r from-[#83b67a] via-[#e6c879] to-[#cc806c] motion-safe:animate-pulse" />
            <p className="text-sm text-white/85">Loading scene…</p>
          </div>
        </div>
      )}
    </>
  );
}
