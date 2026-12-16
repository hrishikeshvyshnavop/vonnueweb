import { Poppins } from "next/font/google";
import { Suspense } from "react";
import HeroScene from "./hero-scene";
import WeatherWidget, { WeatherCard } from "./weather-widget";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export default function Home() {
  return (
    <main className="relative isolate flex min-h-svh flex-col bg-[#10190f] font-sans text-[#faf5e8]">
      <HeroScene />

      <section
        aria-labelledby="hero-title"
        className={`${poppins.className} flex flex-1 flex-col items-center justify-center px-5 py-32 text-center`}
      >
        <h1
          id="hero-title"
          className="max-w-[15ch] text-[clamp(2.75rem,7vw,7rem)] leading-[1.02] font-semibold tracking-[-0.055em] text-balance"
        >
          Build what comes next.
        </h1>
        <p className="mt-5 max-w-md text-base leading-relaxed text-[#f1ebdc] sm:text-lg">
          Advisory, design and engineering for startups and enterprises.
        </p>
      </section>
      <Suspense fallback={<WeatherCard />}>
        <WeatherWidget />
      </Suspense>
    </main>
  );
}
