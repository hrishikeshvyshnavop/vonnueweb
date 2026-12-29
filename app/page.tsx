import { Suspense, type CSSProperties } from "react";
import HeroScene from "./hero-scene";
import SiteHeader from "./site-header";
import SoundButton from "./sound-button";
import { showText } from "./story-text";
import { walkWay } from "./glow-forest/story";
import StoryWords from "./glow-forest/story-words";
import WalkProgress from "./glow-forest/walk-progress";
import { lead, pace } from "./misty-hill/lines";
import WeatherWidget from "./weather-widget";

// Where this is, and the weather there now.
function PlaceNote() {
  return (
    <p>
      Wayanad, Kerala{" "}
      <Suspense fallback={null}>
        <WeatherWidget />
      </Suspense>
    </p>
  );
}

export default function Home() {
  return (
    <main
      className="forest-journey bg-black text-[#eeeeee]"
      style={{ "--lead-screens": lead * pace, "--journey-screens": walkWay.long * pace } as CSSProperties}
    >
      <div className="forest-journey__viewport relative isolate flex min-h-svh flex-col">
        <h1 id="hero-title" className="sr-only">Vonnue. We build what lasts.</h1>
        <HeroScene titleFontClassName="" />
        {/* Without the scroll story there is no misty hill to say this. */}
        {!showText && (
          <div className="still-words">
            <p className="hero__title">We build what lasts</p>
            <p className="moment__body">Turning early momentum into durable adoption, revenue, and long-term ecosystem value.</p>
          </div>
        )}
        <StoryWords place={showText ? <PlaceNote /> : null} />
        <WalkProgress />
        <SiteHeader />
        <SoundButton />
      </div>
    </main>
  );
}
