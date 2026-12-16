"use client";

import Image from "next/image";
import { useState } from "react";

export default function HeroScene() {
  const [loading, setLoading] = useState(true);

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <Image
          src="/vonnue-forest-hero.png"
          alt=""
          fill
          preload
          sizes="100vw"
          className="object-cover object-[51%_center]"
          onLoad={() => setLoading(false)}
          onError={() => setLoading(false)}
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#0b130b70,transparent_28%,#0b130b80_50%,transparent_78%,#0b130ba6)]" />
      </div>

      {loading && (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-10 flex justify-center px-4 [@media(scripting:none)]:hidden">
          <div role="status" className="w-full max-w-64 rounded-lg border border-white/20 bg-[#10190f]/90 px-4 py-3 text-left text-white backdrop-blur">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium">Air Quality Index</span>
              <span className="text-[#d9e6ae]">Wayanad</span>
            </div>
            <div aria-hidden="true" className="my-2.5 h-1.5 rounded-full bg-linear-to-r from-[#83b67a] via-[#e6c879] to-[#cc806c] motion-safe:animate-pulse" />
            <p className="text-xs text-white/75">Loading forest scene…</p>
          </div>
        </div>
      )}
    </>
  );
}
