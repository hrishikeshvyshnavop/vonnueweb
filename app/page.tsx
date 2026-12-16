import { Poppins } from "next/font/google";
import { Suspense } from "react";
import BlurText from "./BlurText";
import DecryptedText from "./DecryptedText";
import HeroScene from "./hero-scene";
import WeatherWidget from "./weather-widget";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export default function Home() {
  return (
    <main className="relative isolate flex min-h-svh flex-col bg-[#10190f] font-sans text-[#faf5e8]">
      <HeroScene titleFontClassName={poppins.className} />

      <section
        aria-labelledby="hero-title"
        className={`${poppins.className} flex flex-1 flex-col items-center justify-center px-5 py-16 text-center`}
      >
        <BlurText
          as="h1"
          id="hero-title"
          text="Build what comes next."
          trigger="load"
          delay={110}
          distance={16}
          blur={8}
          className="max-w-[15ch] justify-center text-[clamp(2.75rem,7vw,7rem)] leading-[1.02] font-semibold tracking-[-0.055em]"
        />
        <p className="mt-5 max-w-md text-base leading-relaxed text-[#f1ebdc] sm:text-lg">
          Advisory, design and engineering for startups and enterprises.
        </p>
      </section>
      <div className="absolute inset-x-4 bottom-4 flex items-baseline gap-3 font-mono text-xs font-medium text-white sm:inset-x-6 sm:bottom-6 sm:text-sm">
        <Suspense fallback={null}>
          <WeatherWidget />
        </Suspense>
        <p className="ml-auto text-right">
          <DecryptedText
            text="WAYANAD, KERALA"
            animateOn="inViewHover"
            sequential
            speed={40}
            characters="ABCDEFGHIJKLMNOPQRSTUVWXYZ!@#$%&*+"
          />
        </p>
      </div>
    </main>
  );
}
