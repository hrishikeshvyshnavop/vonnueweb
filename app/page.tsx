import { Inter, Michroma } from "next/font/google";
import { Suspense } from "react";
import DecryptedText from "./DecryptedText";
import ForestHeadline from "./forest-headline";
import HeroScene from "./hero-scene";
import SiteHeader from "./site-header";
import StoryCaptions from "./story-captions";
import StoryProgress from "./story-progress";
import { showText } from "./story-text";
import WeatherWidget from "./weather-widget";

// Display type: a wide uppercase face in the spirit of Hashgraph Ventures' headlines.
const display = Michroma({
  subsets: ["latin"],
  weight: "400",
  display: "swap",
  variable: "--font-display",
});

const body = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body",
});

function JourneyCopy() {
  return (
    <>
      <section
        aria-labelledby="hero-title"
        className="forest-journey__copy flex flex-1 flex-col items-center justify-end px-[max(1.25rem,4.5vw)] pt-10 pb-[max(2rem,7svh)] text-center"
      >
        <ForestHeadline />
      </section>
      <div className="forest-journey__details absolute right-[max(1.25rem,4.5vw)] bottom-[max(2rem,7svh)] hidden text-right text-label font-bold text-[#eeeeee] uppercase sm:grid sm:gap-3">
        <p className="flex items-center justify-end gap-3 leading-tight">
          <span>Scroll down to<br />discover more</span>
          <span aria-hidden="true" className="h-7 w-px bg-[#eeeeee]/70" />
        </p>
        <p className="text-[#8fa3b8]">
          <DecryptedText
            text="WAYANAD, KERALA"
            animateOn="inViewHover"
            sequential
            speed={40}
            characters="ABCDEFGHIJKLMNOPQRSTUVWXYZ!@#$%&*+"
          />
          <span className="mx-2">·</span>
          <Suspense fallback={null}>
            <WeatherWidget />
          </Suspense>
        </p>
      </div>
    </>
  );
}

export default function Home() {
  return (
    <main className={`forest-journey ${display.variable} ${body.variable} bg-[#000209] text-[#eeeeee]`}>
      <div className="forest-journey__viewport relative isolate flex min-h-svh flex-col">
        <HeroScene titleFontClassName="" />
        <p className="sr-only">
          Kerala © DataMeet · CC BY 2.5 IN<br />
          Wayanad © geoBoundaries contributors · ODbL 1.0
        </p>
        {showText ? <JourneyCopy /> : <h1 className="sr-only">Vonnue. We build what lasts.</h1>}
        {showText && <StoryCaptions fontClassName="" />}
        <StoryProgress fontClassName="" />
        <SiteHeader />
        <div aria-hidden="true" className="film-grain" />
      </div>
    </main>
  );
}
