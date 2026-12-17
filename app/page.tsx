import { Poppins } from "next/font/google";
import { Suspense } from "react";
import DecryptedText from "./DecryptedText";
import ForestHeadline from "./forest-headline";
import HeroScene from "./hero-scene";
import StoryCaptions from "./story-captions";
import StoryProgress from "./story-progress";
import WeatherWidget from "./weather-widget";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const showJourneyCopy = true;

function JourneyCopy() {
  return (
    <>
      <section
        aria-labelledby="hero-title"
        className={`${poppins.className} forest-journey__copy flex flex-1 flex-col items-center justify-end px-5 pt-10 pb-20 text-center sm:pb-24`}
      >
        <ForestHeadline />
      </section>
      <div className="forest-journey__details absolute inset-x-4 bottom-4 flex items-baseline gap-3 font-mono text-xs font-medium text-white sm:inset-x-6 sm:bottom-6 sm:text-sm">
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
    </>
  );
}

export default function Home() {
  return (
    <main className="forest-journey bg-[#10190f] font-sans text-[#faf5e8]">
      <div className="forest-journey__viewport relative isolate flex min-h-svh flex-col">
        <HeroScene titleFontClassName={poppins.className} showIntroText={showJourneyCopy} />
        <p className="sr-only">
          Kerala © DataMeet · CC BY 2.5 IN<br />
          Wayanad © geoBoundaries contributors · ODbL 1.0
        </p>
        {showJourneyCopy && <JourneyCopy />}
        {showJourneyCopy && <StoryCaptions fontClassName={poppins.className} />}
        <StoryProgress fontClassName={poppins.className} />
      </div>
    </main>
  );
}
